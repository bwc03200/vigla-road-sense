/**
 * Retire la position de l'utilisateur de tout ce qui part dans le journal
 * d'erreurs (client_error_logs) : clés de localisation, coordonnées écrites
 * dans un message, paramètres d'URL.
 */
const LOCATION_KEYS =
  /^(lat|lng|lon|latitude|longitude|bbox|position|coords?|coordinates|south|north|east|west|geom|geometry|center|location)$/i;

const HIDDEN = "[position masquée]";

export function scrubText(text: string): string {
  return (
    text
      // Paramètres d'URL : ils portent souvent la zone ou l'adresse demandée.
      .replace(/(https?:\/\/[^\s?"'<>]*)\?[^\s"'<>]*/g, "$1")
      // Deux nombres décimaux qui se suivent : « 46.565,3.333 » ou « 3.33 46.57 ».
      .replace(/-?\d{1,3}\.\d+\s*[,;\s]\s*-?\d{1,3}\.\d+/g, HIDDEN)
      // Coordonnée seule, précise (4 décimales ou plus).
      .replace(/-?\d{1,3}\.\d{4,}/g, HIDDEN)
  );
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubText(value);
  if (value === null || typeof value !== "object") return value;
  if (depth >= 5) return undefined;
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !LOCATION_KEYS.test(key))
      .map(([key, v]) => [key, scrubValue(v, depth + 1)]),
  );
}

export function scrubContext(
  context: Record<string, unknown> | null | undefined,
): Record<string, unknown> | null {
  if (!context) return null;
  return scrubValue(context, 0) as Record<string, unknown>;
}
