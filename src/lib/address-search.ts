export interface AddressResult {
  place_id: number | string;
  display_name: string;
  lat: string;
  lon: string;
}

type Near = { lat: number; lng: number } | null;

/** French national address base: suggests while the address is still being typed. */
async function searchBan(q: string, near: Near, signal: AbortSignal): Promise<AddressResult[]> {
  const url = new URL("https://data.geopf.fr/geocodage/search");
  url.searchParams.set("q", q);
  url.searchParams.set("autocomplete", "1");
  url.searchParams.set("limit", "5");
  if (near) {
    url.searchParams.set("lat", String(near.lat));
    url.searchParams.set("lon", String(near.lng));
  }
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error("ban");
  const data = (await res.json()) as {
    features?: {
      geometry: { coordinates: [number, number] };
      properties: { id: string; label: string };
    }[];
  };
  return (data.features ?? []).map((f) => ({
    place_id: f.properties.id,
    display_name: f.properties.label,
    lat: String(f.geometry.coordinates[1]),
    lon: String(f.geometry.coordinates[0]),
  }));
}

/** OpenStreetMap search: places, shops and Belgium. */
async function searchNominatim(q: string, signal: AbortSignal): Promise<AddressResult[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "4");
  url.searchParams.set("countrycodes", "fr,be");
  url.searchParams.set("accept-language", "fr,nl");
  const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("nominatim");
  return (await res.json()) as AddressResult[];
}

/** Both sources together; fails only when neither answers. */
export async function searchAddresses(
  q: string,
  near: Near,
  signal: AbortSignal,
): Promise<AddressResult[]> {
  const answers = await Promise.allSettled([
    searchBan(q, near, signal),
    searchNominatim(q, signal),
  ]);
  if (signal.aborted) throw new DOMException("aborted", "AbortError");
  if (answers.every((a) => a.status === "rejected")) throw new Error("address search");
  return answers.flatMap((a) => (a.status === "fulfilled" ? a.value : []));
}
