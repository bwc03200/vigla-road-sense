/** Colour and progress of the turn banner as the manoeuvre gets close. */
export function turnTone(distanceM: number): string {
  if (distanceM <= 60) return "#ff4d5a";
  if (distanceM <= 200) return "#ffa23a";
  return "#b794ff";
}

/** 0-100: how much of the last 500 m is left. */
export function turnProgress(distanceM: number): number {
  return Math.round(Math.max(0, Math.min(1, distanceM / 500)) * 100);
}

/** Road number (A71, D1075…) out of a routing engine's road references. */
export function roadRef(refs: string | string[] | undefined): string | undefined {
  const list = Array.isArray(refs) ? refs : (refs ?? "").split(";");
  return list.map((r) => r.trim()).find((r) => /^[ADNMCE] ?\d+[a-z]?$/i.test(r));
}
