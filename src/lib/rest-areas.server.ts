import { raceOverpassMirrors } from "./overpass-race.server";

export interface RestArea {
  id: string;
  latitude: number;
  longitude: number;
  name: string | null;
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
];

/** Motorway rest and service areas along a line (OpenStreetMap). */
export async function queryRestAreas(line: [number, number][]): Promise<RestArea[]> {
  const coords = line.map(([a, b]) => `${a.toFixed(5)},${b.toFixed(5)}`).join(",");
  const q = `[out:json][timeout:20];nwr["highway"~"^(rest_area|services)$"](around:400,${coords});out center 40;`;
  const { json } = await raceOverpassMirrors({
    endpoints: ENDPOINTS,
    query: q,
    timeoutMs: 9000,
    label: "REST MIRROR",
  });
  const items = (json.elements ?? []) as {
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: { name?: string };
  }[];
  return items.flatMap((e) => {
    const latitude = e.lat ?? e.center?.lat;
    const longitude = e.lon ?? e.center?.lon;
    if (latitude == null || longitude == null) return [];
    return [{ id: String(e.id), latitude, longitude, name: e.tags?.name ?? null }];
  });
}
