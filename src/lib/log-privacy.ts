/**
 * Retire la position de l'utilisateur de tout ce qui part dans le journal
 * d'erreurs (client_error_logs) : clés de localisation, coordonnées écrites
 * dans un message (même en JSON échappé), paramètres d'URL.
 *
 * Pas de lookbehind ici : les Safari d'avant 16.4 refuseraient tout le fichier.
 */
const LOCATION_KEYS =
  /^(lat|lng|lon|latitude|longitude|bbox|position|coords?|coordinates|south|north|east|west|geom|geometry|center|location)$/i;

/** userLat, userLng, start_lat... mais pas « flat » ni « lateral ». */
const PREFIXED_KEYS = /([a-z0-9](Lat|Lng|Lon|Latitude|Longitude)|_(lat|lng|lon|latitude|longitude))$/;

const HIDDEN = "[position masquée]";

// Ce qui sépare une clé de sa valeur : « : », « = », guillemets échappés ou encodés.
const QUOTES = String.raw`(?:%22|%27|[\\"'\s]){0,12}`;
const VALUE = String.raw`${QUOTES}(?::|=|%3[Aa]|%3[Dd]|\s)${QUOTES}-?\d+(?:\.\d+)?`;

const KEY_IN_TEXT = new RegExp(
  String.raw`(?:\b|%22)(?:lat|lng|lon|latitude|longitude|south|north|east|west)${VALUE}`,
  "gi",
);
const PREFIXED_KEY_IN_TEXT = new RegExp(
  String.raw`\b\w*(?:[a-z0-9](?:Lat|Lng|Lon|Latitude|Longitude)|_(?:lat|lng|lon|latitude|longitude))${VALUE}`,
  "g",
);
const PAIR = /-?\d{1,3}\.\d+(?:\s|,|;|%20|%2C|%3B)+-?\d{1,3}\.\d+/i;
const PAIRS = new RegExp(PAIR.source, "gi");

export function scrubText(text: string): string {
  return (
    text
      // Paramètres d'URL : ils portent souvent la zone ou l'adresse demandée.
      .replace(/(https?:\/\/[^\s?"'<>]*)\?[^\s"'<>]*/g, "$1")
      .replace(/([?&])(?:lat|lng|lon|latitude|longitude|q|bbox|viewbox)=[^&\s"'<>\\]*/gi, `$1${HIDDEN}`)
      // « latitude: 46.1 », « \"lat\": 46.1 », « userLat=46.1 ».
      .replace(KEY_IN_TEXT, HIDDEN)
      .replace(PREFIXED_KEY_IN_TEXT, HIDDEN)
      // Deux nombres décimaux qui se suivent : « 46.565,3.333 » ou « 3.33 46.57 ».
      .replace(PAIRS, HIDDEN)
      // Coordonnée seule, précise (4 décimales ou plus).
      .replace(/(^|\D)-?\d{1,3}\.\d{4,}/g, `$1${HIDDEN}`)
  );
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubText(value);
  if (typeof value === "number") {
    return /^-?\d{1,3}\.\d{4,}$/.test(String(value)) ? HIDDEN : value;
  }
  if (value === null || typeof value !== "object") return value;
  if (depth >= 5) return undefined;
  if (Array.isArray(value)) {
    if (value.every((v) => typeof v === "number") && PAIR.test(value.join(","))) return HIDDEN;
    return value.map((v) => scrubValue(v, depth + 1));
  }
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !LOCATION_KEYS.test(key) && !PREFIXED_KEYS.test(key))
      .map(([key, v]) => [scrubText(key), scrubValue(v, depth + 1)]),
  );
}

export function scrubContext(
  context: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!context) return null;
  return scrubValue(context, 0) as Record<string, unknown>;
}
