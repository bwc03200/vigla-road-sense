import { useEffect, useMemo, useRef, useState } from "react";
import { useVigla } from "@/lib/vigla-store";
import { haversine } from "@/lib/geo";
import { getRoadLimits } from "@/lib/road-limits.functions";
import { matchRoadLimit } from "@/lib/road-limit-match";
import type { LimitedRoad } from "@/lib/road-limits.server";

// Shared by every speed display, so one request serves them all.
let cache: { lat: number; lng: number; at: number; roads: LimitedRoad[] } | null = null;
let pending: Promise<void> | null = null;

function load(lat: number, lng: number): Promise<void> | null {
  if (pending) return pending;
  if (cache && haversine(cache.lat, cache.lng, lat, lng) < 1000) return null;
  if (cache && Date.now() - cache.at < 15_000) return null;
  pending = getRoadLimits({ data: { lat, lng } })
    .then((r) => {
      // A failed request keeps the previous roads and is retried after 15 s.
      cache = r.ok
        ? { lat, lng, at: Date.now(), roads: r.roads }
        : { lat: cache?.lat ?? 0, lng: cache?.lng ?? 0, at: Date.now(), roads: cache?.roads ?? [] };
    })
    .catch(() => {})
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** Posted limit of the current road, when OpenStreetMap knows it. */
export function useRoadLimit(): number | null {
  const position = useVigla((s) => s.position);
  const speed = useVigla((s) => s.speedKmh);
  const [version, setVersion] = useState(0);
  const last = useRef<{ lat: number; lng: number } | null>(null);
  const heading = useRef<number | null>(null);

  useEffect(() => {
    if (!position || speed < 10) return;
    void load(position.lat, position.lng)?.then(() => setVersion((v) => v + 1));
  }, [position, speed]);

  return useMemo(() => {
    if (!position || !cache) return null;
    const prev = last.current;
    if (prev && haversine(prev.lat, prev.lng, position.lat, position.lng) > 8) {
      const kx = Math.cos((position.lat * Math.PI) / 180);
      heading.current =
        (Math.atan2((position.lng - prev.lng) * kx, position.lat - prev.lat) * 180) / Math.PI;
      last.current = position;
    }
    if (!prev) last.current = position;
    return matchRoadLimit(cache.roads, position.lat, position.lng, heading.current);
  }, [position, version]);
}
