import type { Vehicle } from "@/lib/trip-options";

/** Rough French motorway rates and consumption. Always shown with "≈". */
export const TOLL_EUR_PER_KM: Record<Vehicle, number> = { moto: 0.07, car: 0.11 };
export const DEFAULT_CONSUMPTION: Record<Vehicle, number> = { moto: 5.5, car: 6.5 };
export const DEFAULT_FUEL_PRICE = 1.8;

export interface TripSettings {
  vehicle: Vehicle;
  consumption: number; // L/100 km
  fuelPrice: number; // €/L
  pauseEveryH: number; // 0 = no break reminder
}

const KEY = "vigla:trip-settings";

export function loadTripSettings(): TripSettings {
  const base: TripSettings = {
    vehicle: "moto",
    consumption: DEFAULT_CONSUMPTION.moto,
    fuelPrice: DEFAULT_FUEL_PRICE,
    pauseEveryH: 0,
  };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return base;
  }
}

export function saveTripSettings(s: TripSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* private mode */
  }
}

export function tripCosts(distanceM: number, tollKm: number, s: TripSettings) {
  return {
    toll: tollKm * TOLL_EUR_PER_KM[s.vehicle],
    fuel: (distanceM / 1000) * (s.consumption / 100) * s.fuelPrice,
  };
}
