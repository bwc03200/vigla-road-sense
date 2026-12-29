import { roadRef } from "@/lib/turn-style";
import i18n from "@/i18n/i18n";
import type { RouteStep } from "@/types/vigla";
import { fetchOsrmRouteVia, type OsrmRouteResult } from "@/lib/routing";

/**
 * Trip comparison (with / without tolls) on the public Valhalla server, which
 * reports tolled sections. OSRM (lib/routing) stays the default everywhere else
 * and is the fallback whenever Valhalla is unreachable.
 */

const URL_BASE = "https://valhalla1.openstreetmap.de/route";

export type Vehicle = "moto" | "car";

export interface TripOption {
  result: OsrmRouteResult;
  tollKm: number;
}

interface Maneuver {
  type: number;
  instruction: string;
  length: number; // km
  time: number; // s
  begin_shape_index: number;
  toll?: boolean;
  roundabout_exit_count?: number;
  street_names?: string[];
}
interface Trip {
  legs: Array<{ shape: string; maneuvers: Maneuver[]; summary: { length: number; time: number } }>;
  summary: { length: number; time: number };
}

/** Valhalla maneuver type → [OSRM type, OSRM modifier] used by the HUD arrows. */
const MANEUVER: Record<number, [string, string?]> = {
  1: ["depart"], 2: ["depart"], 3: ["depart"],
  4: ["arrive"], 5: ["arrive", "right"], 6: ["arrive", "left"],
  7: ["new name", "straight"], 8: ["continue", "straight"],
  9: ["turn", "slight right"], 10: ["turn", "right"], 11: ["turn", "sharp right"],
  12: ["turn", "uturn"], 13: ["turn", "uturn"],
  14: ["turn", "sharp left"], 15: ["turn", "left"], 16: ["turn", "slight left"],
  17: ["on ramp", "straight"], 18: ["on ramp", "right"], 19: ["on ramp", "left"],
  20: ["off ramp", "right"], 21: ["off ramp", "left"],
  22: ["fork", "straight"], 23: ["fork", "slight right"], 24: ["fork", "slight left"],
  25: ["merge"], 26: ["roundabout"], 27: ["exit roundabout"],
  37: ["merge", "slight right"], 38: ["merge", "slight left"],
};

/** Encoded polyline, precision 6. */
export function decodePolyline6(str: string): [number, number][] {
  const out: [number, number][] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const next = () => {
    let shift = 0;
    let value = 0;
    let byte = 0;
    do {
      byte = str.charCodeAt(i++) - 63;
      value |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return value & 1 ? ~(value >> 1) : value >> 1;
  };
  while (i < str.length) {
    lat += next();
    lng += next();
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}

export function toTripOption(trip: Trip, profile: "car" | "foot"): TripOption {
  const coords: [number, number][] = [];
  const steps: RouteStep[] = [];
  let tollKm = 0;
  for (const [legIndex, leg] of trip.legs.entries()) {
    const shape = decodePolyline6(leg.shape);
    for (const m of leg.maneuvers) {
      let [type, modifier] = MANEUVER[m.type] ?? ["continue"];
      // A stop along the way must not look like the end (or a new start) of the trip.
      const viaArrive = type === "arrive" && legIndex < trip.legs.length - 1;
      if (viaArrive || (type === "depart" && legIndex > 0)) [type, modifier] = ["continue", "straight"];
      const step: RouteStep = {
        instruction: viaArrive
          ? i18n.t("trip.stopReached")
          : type === "arrive"
            ? i18n.t("navigation.instructions.arriveAhead", {
                defaultValue: i18n.t("navigation.instructions.arrive"),
              })
            : m.instruction,
        distanceMeters: m.length * 1000,
        durationSeconds: m.time,
        maneuverType: type,
        location: shape[m.begin_shape_index] ?? shape[0],
      };
      if (modifier) step.modifier = modifier;
      if (m.roundabout_exit_count) step.exit = m.roundabout_exit_count;
      const ref = roadRef(m.street_names);
      if (ref) step.ref = ref;
      steps.push(step);
      if (m.toll) tollKm += m.length;
    }
    coords.push(...shape);
  }
  if (coords.length < 2) throw new Error("no-route");
  return {
    tollKm,
    result: {
      coords,
      steps,
      distanceM: trip.summary.length * 1000,
      durationS: trip.summary.time,
      legs: trip.legs.map((l) => ({ distance: l.summary.length * 1000, duration: l.summary.time })),
      profile,
    },
  };
}

export async function fetchTripOptions(
  points: [number, number][],
  opts: { avoidTolls?: boolean; vehicle?: Vehicle; foot?: boolean; alternates?: number },
  signal?: AbortSignal,
): Promise<TripOption[]> {
  const costing = opts.foot ? "pedestrian" : opts.vehicle === "car" ? "auto" : "motorcycle";
  const lang = (i18n.language || "fr").slice(0, 2);
  const body = {
    locations: points.map(([lat, lon]) => ({ lat, lon })),
    costing,
    costing_options: opts.foot ? undefined : { [costing]: { use_tolls: opts.avoidTolls ? 0 : 1 } },
    alternates: opts.alternates ?? 0,
    language: lang === "nl" ? "nl-NL" : lang === "en" ? "en-US" : "fr-FR",
  };
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 9000);
  const abort = () => timeout.abort();
  signal?.addEventListener("abort", abort);
  try {
    const res = await fetch(`${URL_BASE}?json=${encodeURIComponent(JSON.stringify(body))}`, {
      signal: timeout.signal,
    });
    if (!res.ok) throw new Error("valhalla");
    const data = (await res.json()) as { trip?: Trip; alternates?: Array<{ trip: Trip }> };
    if (!data.trip) throw new Error("no-route");
    const profile = opts.foot ? "foot" : "car";
    return [data.trip, ...(data.alternates ?? []).map((a) => a.trip)].map((t) =>
      toTripOption(t, profile),
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

/** Off-route recalculation: keeps the "no toll" choice, OSRM otherwise. */
export async function fetchRerouteVia(
  points: [number, number][],
  avoidTolls: boolean | undefined,
  signal?: AbortSignal,
): Promise<OsrmRouteResult> {
  if (avoidTolls) {
    try {
      const [best] = await fetchTripOptions(points, { avoidTolls: true }, signal);
      return best.result;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
  }
  return fetchOsrmRouteVia(points, signal);
}
