import { useEffect, useRef } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { icon as gasIcon } from "@/components/vigla/GasStationMarkers";
import type { GasStation } from "@/types/vigla";
import { dlog } from "@/lib/debug";

/**
 * Clustered fuel-station layer, built like the restaurant layer
 * (FastfoodCluster): same clustering radius and count badges, so dense areas
 * stay readable and every station is reachable by zooming in.
 * Tapping a single pump still opens the price popup (onSelect).
 */
export function GasStationCluster({
  stations,
  onSelect,
}: {
  stations: GasStation[];
  onSelect: (s: GasStation) => void;
}) {
  const map = useMap();
  const actionRef = useRef(onSelect);
  actionRef.current = onSelect;
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());

  useEffect(() => {
    const group = (
      L as unknown as {
        markerClusterGroup: (o: L.MarkerClusterGroupOptions) => L.MarkerClusterGroup;
      }
    ).markerClusterGroup({
      chunkedLoading: true,
      maxClusterRadius: 80,
      disableClusteringAtZoom: 16,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
    });
    clusterRef.current = group;
    group.addTo(map);
    return () => {
      group.remove();
      clusterRef.current = null;
      markersRef.current.clear();
    };
  }, [map]);

  useEffect(() => {
    const group = clusterRef.current;
    if (!group) return;
    const existing = markersRef.current;
    const next = new Set(stations.map((s) => s.id));

    const toRemove: L.Marker[] = [];
    for (const [id, marker] of existing) {
      if (!next.has(id)) {
        toRemove.push(marker);
        existing.delete(id);
      }
    }
    if (toRemove.length) group.removeLayers(toRemove);

    const toAdd: L.Marker[] = [];
    for (const s of stations) {
      if (existing.has(s.id)) continue;
      const m = L.marker([s.latitude, s.longitude], { icon: gasIcon });
      m.on("click", (ev: L.LeafletMouseEvent) => {
        L.DomEvent.stopPropagation(ev);
        actionRef.current(s);
      });
      existing.set(s.id, m);
      toAdd.push(m);
    }
    if (toAdd.length) group.addLayers(toAdd);
    dlog("⛽ [CLUSTER] added:", toAdd.length, "removed:", toRemove.length, "total:", existing.size);
  }, [stations]);

  return null;
}
