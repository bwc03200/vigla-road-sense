import { useEffect, useRef } from "react";
import { useVigla } from "@/lib/vigla-store";
import { fetchGasStations, loadCachedGasStations, nearBBox, type FuelBBox } from "@/lib/gas-stations";
import type { GasStation } from "@/types/vigla";
import { dlog } from "@/lib/debug";

/** Below this zoom we don't query Overpass for fuel stations. */
export const MIN_ZOOM_FOR_GAS_STATIONS = 10;
export const FUEL_MARKER_CAP = 500;
/** Stations kept in memory across visited areas, so going back is instant. */
const FUEL_MEMORY_CAP = 4000;

function inBox(g: GasStation, b: FuelBBox) {
  return g.latitude >= b.south && g.latitude <= b.north && g.longitude >= b.west && g.longitude <= b.east;
}

/**
 * Keeps `gasStations` in the store in sync with the visible map area.
 * Stations from every visited area are merged (not replaced), and whenever the
 * view moves somewhere without stations, a small box around the view centre is
 * fetched first so the nearby stations appear quickly, then the full view.
 */
export function useGasStations(bbox: FuelBBox | null, zoom: number, enabled: boolean) {
  const setGasStations = useVigla((s) => s.setGasStations);

  useEffect(() => {
    const cached = loadCachedGasStations();
    if (cached?.stations?.length) setGasStations(cached.stations);
  }, [setGasStations]);

  const latest = useRef({ bbox, zoom, enabled });
  latest.current = { bbox, zoom, enabled };

  const merge = (rows: GasStation[], focus: FuelBBox) => {
    const map = new Map<string, GasStation>();
    for (const g of useVigla.getState().gasStations) map.set(g.id, g);
    for (const g of rows) map.set(g.id, g);
    let all = [...map.values()];
    if (all.length > FUEL_MEMORY_CAP) {
      // Drop the stations farthest from the current view first.
      const lat = (focus.north + focus.south) / 2;
      const lng = (focus.east + focus.west) / 2;
      all = all
        .sort((a, b) => Math.hypot(a.latitude - lat, a.longitude - lng) - Math.hypot(b.latitude - lat, b.longitude - lng))
        .slice(0, FUEL_MEMORY_CAP);
    }
    setGasStations(all);
  };

  // No global "running" guard here: a slow request for one view must never
  // stop the next view from loading (restaurants work the same way). Requests
  // are de-duplicated per area in lib/gas-stations.
  const tick = useRef<() => Promise<void>>(async () => {});
  tick.current = async () => {
    const { bbox: b, zoom: z, enabled: on } = latest.current;
    if (!on || !b || z < MIN_ZOOM_FOR_GAS_STATIONS) {
      dlog("🟢 Fuel stations: hidden", { zoom: z, minZoom: MIN_ZOOM_FOR_GAS_STATIONS, filterActive: on });
      return;
    }
    const near = nearBBox(b);
    const hasNear = useVigla.getState().gasStations.some((g) => inBox(g, near));
    if (!hasNear) {
      // Nothing around the view centre yet: nearby stations first, full view next.
      const quick = await fetchGasStations(near, { bypassThrottle: true });
      if (quick?.length) merge(quick, b);
    }
    const rows = await fetchGasStations(b, { bypassThrottle: !hasNear });
    if (rows) {
      merge(rows.slice(0, FUEL_MARKER_CAP), b);
      dlog("🟢 Fuel stations: visible at zoom", { zoom: z, count: rows.length, bounds: b });
    }
  };

  // React to the view as restaurants do: rounded key (no jitter refetches),
  // settled 300 ms after the last move so a drag fires one search.
  const key = bbox
    ? [bbox.south, bbox.west, bbox.north, bbox.east].map((v) => v.toFixed(2)).join(",")
    : "none";
  useEffect(() => {
    const id = window.setTimeout(() => void tick.current(), 300);
    return () => window.clearTimeout(id);
  }, [key, enabled, zoom >= MIN_ZOOM_FOR_GAS_STATIONS]);

  useEffect(() => {
    const timer = window.setInterval(() => void tick.current(), 2500);
    return () => window.clearInterval(timer);
  }, []);
}
