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

/** Main road of a route ("A 10"): the numbered road driven the longest. */
export function mainRoad(steps: { ref?: string; distanceMeters: number }[]): string | null {
  const byRef = new Map<string, number>();
  let total = 0;
  for (const s of steps) {
    total += s.distanceMeters;
    if (s.ref) byRef.set(s.ref, (byRef.get(s.ref) ?? 0) + s.distanceMeters);
  }
  const [ref, m] = [...byRef].sort((a, b) => b[1] - a[1])[0] ?? [];
  return ref && m !== undefined && m >= total * 0.15 ? ref : null;
}
