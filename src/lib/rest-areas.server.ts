import { raceOverpassMirrors } from "./overpass-race.server";
import { haversine } from "./geo";

/** Motorway service areas (highway=services) and rest areas (highway=rest_area). */
export interface RestArea {
  id: string;
  kind: "services" | "rest";
  latitude: number;
  longitude: number;
  fuel: boolean;
  food: boolean;
  toilets: boolean;
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
];
/** An amenity this close to the centre of an area belongs to it. */
const AMENITY_M = 300;

interface Element {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export async function queryRestAreas(points: [number, number][]): Promise<RestArea[]> {
  const line = points.map(([a, b]) => `${a.toFixed(4)},${b.toFixed(4)}`).join(",");
  const query =
    `[out:json][timeout:25];nwr["highway"~"^(services|rest_area)$"](around:400,${line})->.a;` +
    `.a out center tags;` +
    `nwr(around.a:${AMENITY_M})["amenity"~"^(fuel|restaurant|fast_food|cafe|toilets)$"];out center tags;`;
  const { json } = await raceOverpassMirrors({
    endpoints: ENDPOINTS,
    query,
    timeoutMs: 20_000,
    label: "AIRES MIRROR",
  });

  const elements = (json.elements ?? []) as Element[];
  const at = (e: Element) => e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);
  const amenities = elements.filter((e) => e.tags?.amenity && !e.tags.highway);
  const areas: RestArea[] = [];
  for (const e of elements) {
    const highway = e.tags?.highway;
    const p = at(e);
    if (!p || (highway !== "services" && highway !== "rest_area")) continue;
    const near = new Set<string>();
    for (const a of amenities) {
      const q = at(a);
      if (q && haversine(p.lat, p.lon, q.lat, q.lon) <= AMENITY_M) near.add(a.tags!.amenity!);
    }
    areas.push({
      id: `area-${e.type}-${e.id}`,
      kind: highway === "services" ? "services" : "rest",
      latitude: p.lat,
      longitude: p.lon,
      fuel: near.has("fuel"),
      food: near.has("restaurant") || near.has("fast_food") || near.has("cafe"),
      toilets: near.has("toilets") || e.tags?.toilets === "yes",
    });
  }
  return areas;
}
