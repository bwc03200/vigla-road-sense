import { trackPoiFetch } from "@/lib/poi-timing";
import { logError, logEvent } from "@/lib/logger";
import { getGasStations } from "@/lib/gas-stations.functions";
import type { GasStation } from "@/types/vigla";

const CACHE_KEY = "vigla:gas-stations-cache";
const MIN_INTERVAL_MS = 1500;

export interface FuelBBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

interface CacheShape {
  bbox: FuelBBox;
  fetchedAt: number;
  stations: GasStation[];
}

let lastRequestAt = 0;
let lastBBox: FuelBBox | null = null;
/**
 * Requests in progress, keyed by area. One global flag used to block EVERY
 * other area while a slow request was pending (the server can take 10-20 s
 * with its fallbacks), so the nearby stations never loaded. Per-area keys let
 * the quick nearby fetch and the full view run side by side, like restaurants.
 */
const inFlight = new Set<string>();

function areaKey(b: FuelBBox): string {
  return [b.south, b.west, b.north, b.east].map((n) => n.toFixed(3)).join(",");
}

function area(b: FuelBBox): number {
  return (b.north - b.south) * (b.east - b.west);
}

export function loadCachedGasStations(): CacheShape | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CacheShape;
  } catch {
    return null;
  }
}

function covers(outer: FuelBBox | null, inner: FuelBBox): boolean {
  if (!outer) return false;
  return (
    outer.south <= inner.south &&
    outer.north >= inner.north &&
    outer.west <= inner.west &&
    outer.east >= inner.east
  );
}

/**
 * Small box (~3 km) around the centre of `bbox`: a much lighter Overpass query,
 * so the stations next to the driver can appear first, before the full view.
 */
export function nearBBox(bbox: FuelBBox, half = 0.03): FuelBBox {
  const lat = (bbox.north + bbox.south) / 2;
  const lng = (bbox.east + bbox.west) / 2;
  return {
    south: Math.max(bbox.south, lat - half),
    north: Math.min(bbox.north, lat + half),
    west: Math.max(bbox.west, lng - half),
    east: Math.min(bbox.east, lng + half),
  };
}

/** Throttled Overpass fetch for amenity=fuel POIs inside `bbox`. */
export async function fetchGasStations(
  bbox: FuelBBox,
  opts: { bypassThrottle?: boolean } = {},
): Promise<GasStation[] | null> {
  const key = areaKey(bbox);
  if (inFlight.has(key)) return null;
  if (covers(lastBBox, bbox)) return loadCachedGasStations()?.stations ?? [];
  const now = Date.now();
  if (!opts.bypassThrottle && now - lastRequestAt < MIN_INTERVAL_MS) return null;

  lastRequestAt = now;
  inFlight.add(key);
  try {
    const res = await trackPoiFetch("ESSENCE", () => getGasStations({ data: bbox }));
    if (!res.ok) throw new Error(res.error);
    const stations: GasStation[] = res.stations;
    logEvent("gas-stations: fetched", "info", { count: stations.length }, "fuel-ok");
    // Requests now overlap: only a box at least as large as the one already
    // recorded may become the reference, otherwise the big view would be
    // re-queried on every tick.
    if (!lastBBox || area(bbox) >= area(lastBBox)) {
      lastBBox = bbox;
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ bbox, fetchedAt: Date.now(), stations } satisfies CacheShape),
        );
      } catch {
        /* quota */
      }
    }
    return stations;
  } catch (err) {
    lastRequestAt = 0;
    logError(err, { scope: "overpass-gas-stations" }, "fuel-fail");
    return null;
  } finally {
    inFlight.delete(key);
  }
}
