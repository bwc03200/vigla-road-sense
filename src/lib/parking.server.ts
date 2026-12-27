import { raceOverpassMirrors } from "./overpass-race.server";

/** Car parks and motorcycle parking around a destination (OpenStreetMap). */
export interface ParkingSpot {
  id: string;
  latitude: number;
  longitude: number;
  name: string | null;
  moto: boolean;
  fee: "yes" | "no" | null;
  capacity: number | null;
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.osm.ch/api/interpreter",
];

export async function queryParking(lat: number, lng: number): Promise<ParkingSpot[]> {
  const around = `(around:600,${lat},${lng})`;
  const q = `[out:json][timeout:20];(nwr["amenity"="parking"]["access"!~"private|no|customers"]${around};nwr["amenity"="motorcycle_parking"]["access"!~"private|no"]${around};);out center tags 60;`;
  const { json } = await raceOverpassMirrors({
    endpoints: ENDPOINTS,
    query: q,
    timeoutMs: 9000,
    label: "PARKING MIRROR",
  });
  const elements = (json.elements ?? []) as Array<{
    id: number;
    type: string;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }>;
  return elements.flatMap((e) => {
    const latitude = e.lat ?? e.center?.lat;
    const longitude = e.lon ?? e.center?.lon;
    if (latitude == null || longitude == null) return [];
    const tags = e.tags ?? {};
    const capacity = Number(tags.capacity);
    return [
      {
        id: `${e.type}-${e.id}`,
        latitude,
        longitude,
        name: tags.name ?? null,
        moto: tags.amenity === "motorcycle_parking",
        fee: tags.fee === "yes" || tags.fee === "no" ? tags.fee : null,
        capacity: Number.isFinite(capacity) && capacity > 0 ? capacity : null,
      },
    ];
  });
}
