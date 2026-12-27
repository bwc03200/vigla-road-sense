/** Current traffic jams from TomTom. The key stays on the server. */
export interface Jam {
  id: string;
  latitude: number;
  longitude: number;
  delayS: number;
}

export async function queryJams(bbox: [number, number, number, number]): Promise<Jam[] | null> {
  const key = process.env.TOMTOM_API_KEY;
  if (!key) return null; // feature off until the key is set
  const url = new URL("https://api.tomtom.com/traffic/services/5/incidentDetails");
  url.searchParams.set("key", key);
  url.searchParams.set("bbox", bbox.join(",")); // minLon,minLat,maxLon,maxLat
  url.searchParams.set(
    "fields",
    "{incidents{geometry{type,coordinates},properties{id,iconCategory,delay}}}",
  );
  url.searchParams.set("timeValidityFilter", "present");
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`tomtom ${res.status}`);
  const data = (await res.json()) as {
    incidents?: Array<{
      geometry: { type: string; coordinates: unknown };
      properties: { id: string; iconCategory: number; delay?: number | null };
    }>;
  };
  return (data.incidents ?? [])
    .filter((i) => i.properties.iconCategory === 6 && i.geometry.type === "LineString")
    .flatMap((i) =>
      // Every point of the jam, so the first one met along the route is found.
      (i.geometry.coordinates as [number, number][]).map(([longitude, latitude]) => ({
        id: i.properties.id,
        latitude,
        longitude,
        delayS: i.properties.delay ?? 0,
      })),
    );
}
