import { raceOverpassMirrors } from "./overpass-race.server";

export interface LimitedRoad {
  limit: number;
  points: [number, number][];
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
];

/** Roads with a posted limit (OpenStreetMap `maxspeed`) around a point. */
export async function queryRoadLimits(lat: number, lng: number): Promise<LimitedRoad[]> {
  const q = `[out:json][timeout:20];way["highway"]["maxspeed"](around:1500,${lat},${lng});out tags geom qt 600;`;
  const { json } = await raceOverpassMirrors({
    endpoints: ENDPOINTS,
    query: q,
    timeoutMs: 9000,
    label: "LIMITS MIRROR",
  });
  const ways = (json.elements ?? []) as {
    tags?: { maxspeed?: string };
    geometry?: { lat: number; lon: number }[];
  }[];
  return ways.flatMap((w) => {
    // Only plain km/h numbers; "FR:urban" and the like are left out.
    const limit = Number(w.tags?.maxspeed);
    if (!Number.isInteger(limit) || limit <= 0 || !w.geometry) return [];
    return [{ limit, points: w.geometry.map((p) => [p.lat, p.lon] as [number, number]) }];
  });
}
