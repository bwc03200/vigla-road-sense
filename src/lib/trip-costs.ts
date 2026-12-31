import type { Cursor } from "@/lib/cursors";
import type { Vehicle } from "@/lib/trip-options";

/** Rough French motorway rates and consumption. Always shown with "≈". */
export const TOLL_EUR_PER_KM: Record<Vehicle, number> = { moto: 0.07, car: 0.11 };
export const DEFAULT_CONSUMPTION: Record<Vehicle, number> = { moto: 5.5, car: 6.5 };
export const DEFAULT_FUEL_PRICE = 1.8;

export type Energy = "sp95e10" | "sp98" | "gazole" | "e85" | "electric";
/** Editable starting prices: €/L, or €/kWh for electric. */
export const ENERGY_PRICE: Record<Energy, number> = {
  sp95e10: DEFAULT_FUEL_PRICE, sp98: 1.9, gazole: 1.7, e85: 0.9, electric: 0.25,
};
export type { Cursor };

type VehicleProfile = Pick<TripSettings, "energy" | "consumption" | "fuelPrice">;

export interface TripSettings {
  vehicle: Vehicle;
  consumption: number; // L/100 km, kWh/100 km for electric
  fuelPrice: number; // €/L, €/kWh for electric
  energy: Energy;
  cursor: Cursor;
  startNow: boolean; // start guidance as soon as a route is chosen
  profiles?: Partial<Record<Vehicle, VehicleProfile>>;
  pauseEveryH: number; // 0 = no break reminder
}

const KEY = "vigla:trip-settings";

export function loadTripSettings(): TripSettings {
  const base: TripSettings = {
    vehicle: "moto",
    consumption: DEFAULT_CONSUMPTION.moto,
    fuelPrice: DEFAULT_FUEL_PRICE,
    pauseEveryH: 0,
    energy: "sp95e10",
    cursor: "arrow",
    startNow: false,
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
    window.dispatchEvent(new Event("vigla:trip-settings"));
  } catch {
    /* private mode */
  }
}

const defaultConsumption = (v: Vehicle, e: Energy) =>
  e === "electric" ? (v === "car" ? 18 : 8) : DEFAULT_CONSUMPTION[v];

/** Each vehicle keeps its own energy, consumption and price. */
export function switchVehicle(s: TripSettings, vehicle: Vehicle): TripSettings {
  if (vehicle === s.vehicle) return s;
  const { energy, consumption, fuelPrice } = s;
  const profiles = { ...s.profiles, [s.vehicle]: { energy, consumption, fuelPrice } };
  const next = profiles[vehicle] ?? {
    energy: "sp95e10" as const,
    consumption: DEFAULT_CONSUMPTION[vehicle],
    fuelPrice: DEFAULT_FUEL_PRICE,
  };
  return { ...s, ...next, vehicle, profiles };
}

export function switchEnergy(s: TripSettings, energy: Energy): TripSettings {
  return {
    ...s,
    energy,
    fuelPrice: ENERGY_PRICE[energy],
    consumption: defaultConsumption(s.vehicle, energy),
  };
}

export function tripCosts(distanceM: number, tollKm: number, s: TripSettings) {
  return {
    toll: tollKm * TOLL_EUR_PER_KM[s.vehicle],
    fuel: (distanceM / 1000) * (s.consumption / 100) * s.fuelPrice,
  };
}
