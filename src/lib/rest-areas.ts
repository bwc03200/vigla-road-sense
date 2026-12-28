import { cumulativeDistances } from "./geo";
import { matchAlongRoute } from "./route-index";
import type { RestArea } from "./rest-areas.server";

export type AreaOnRoute = RestArea & { alongM: number };

/** Points spaced along the route, as few as possible, for the corridor query. */
export function sampleRoute(coords: [number, number][], max = 800): [number, number][] {
  const cum = cumulativeDistances(coords);
  const step = Math.max(250, (cum[cum.length - 1] ?? 0) / (max - 1));
  const out: [number, number][] = [coords[0]];
  let last = 0;
  for (let i = 1; i < coords.length - 1; i++) {
    if (cum[i] - last >= step && out.length < max - 1) {
      out.push(coords[i]);
      last = cum[i];
    }
  }
  out.push(coords[coords.length - 1]);
  return out;
}

/**
 * Areas along the route that can be entered from our carriageway: traffic
 * keeps to the right, so an area on the left of the direction of travel serves
 * the opposite one.
 */
export function areasOnRoute(coords: [number, number][], areas: RestArea[]): AreaOnRoute[] {
  const cum = cumulativeDistances(coords);
  return matchAlongRoute(coords, areas, 400)
    .filter(({ item, alongM, offsetM }) => {
      if (offsetM < 15) return true;
      let i = cum.findIndex((d) => d > alongM) - 1;
      if (i < 0) i = coords.length - 2;
      const [aLat, aLng] = coords[i];
      const [bLat, bLng] = coords[i + 1];
      const k = Math.cos((aLat * Math.PI) / 180);
      const cross =
        (bLng - aLng) * k * (item.latitude - aLat) - (bLat - aLat) * (item.longitude - aLng) * k;
      return cross < 0;
    })
    .map((m) => ({ ...m.item, alongM: m.alongM }));
}
