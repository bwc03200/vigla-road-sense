import type { LimitedRoad } from "./road-limits.server";

const M_PER_DEG = 111_320;

/**
 * Limit of the road under the driver: the closest segment within 25 m whose
 * direction matches the heading (so a crossing road or a bridge is ignored).
 */
export function matchRoadLimit(
  roads: LimitedRoad[],
  lat: number,
  lng: number,
  heading: number | null,
): number | null {
  const kx = M_PER_DEG * Math.cos((lat * Math.PI) / 180);
  let best: { d: number; limit: number } | null = null;
  for (const road of roads) {
    for (let i = 1; i < road.points.length; i++) {
      const [aLat, aLng] = road.points[i - 1];
      const [bLat, bLng] = road.points[i];
      const ax = (aLng - lng) * kx;
      const ay = (aLat - lat) * M_PER_DEG;
      const dx = (bLng - aLng) * kx;
      const dy = (bLat - aLat) * M_PER_DEG;
      const len2 = dx * dx + dy * dy;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
      const d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d > 25 || (best && d >= best.d)) continue;
      if (heading != null) {
        const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
        const diff = (bearing - heading + 540) % 180;
        if (Math.min(diff, 180 - diff) > 35) continue;
      }
      best = { d, limit: road.limit };
    }
  }
  return best?.limit ?? null;
}
