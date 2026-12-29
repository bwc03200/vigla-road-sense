import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import {
  loadTripSettings,
  saveTripSettings,
  switchEnergy,
  switchVehicle,
  type Cursor,
  type Energy,
  type TripSettings,
} from "@/lib/trip-costs";
import type { Vehicle } from "@/lib/trip-options";

const ENERGIES: Energy[] = ["sp95e10", "sp98", "gazole", "e85", "electric"];
const CURSORS: Cursor[] = ["arrow", "moto", "car"];

/** Vehicle, energy and cursor: entered once, reused for every trip. */
export function DrivingProfile() {
  const { t } = useTranslation();
  const [s, setS] = useState<TripSettings>(loadTripSettings);
  const save = (next: TripSettings) => {
    setS(next);
    saveTripSettings(next);
  };
  const chip = (active: boolean) =>
    `rounded-lg px-3 py-2 text-xs font-semibold ${
      active ? "bg-primary text-primary-foreground" : "bg-slate-100 text-slate-600"
    }`;
  const electric = s.energy === "electric";

  return (
    <div className="space-y-3 px-4 py-3 text-sm">
      <div>
        <div className="mb-1 font-semibold text-slate-900">{t("trip.vehicleType")}</div>
        <div className="flex gap-2">
          {(["moto", "car"] as Vehicle[]).map((v) => (
            <button key={v} type="button" className={chip(s.vehicle === v)} onClick={() => save(switchVehicle(s, v))}>
              {t(`trip.${v}`)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-1 font-semibold text-slate-900">{t("trip.energy")}</div>
        <div className="flex flex-wrap gap-2">
          {ENERGIES.map((e) => (
            <button key={e} type="button" className={chip(s.energy === e)} onClick={() => save(switchEnergy(s, e))}>
              {t(`trip.energy_${e}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
        <label>
          {t(electric ? "trip.consumptionElec" : "trip.consumption")}
          <Input type="number" inputMode="decimal" step="0.1" value={s.consumption}
            onChange={(e) => save({ ...s, consumption: Number(e.target.value) })} />
        </label>
        <label>
          {t(electric ? "trip.kwhPrice" : "trip.fuelPrice")}
          <Input type="number" inputMode="decimal" step="0.01" value={s.fuelPrice}
            onChange={(e) => save({ ...s, fuelPrice: Number(e.target.value) })} />
        </label>
      </div>
      <div>
        <div className="mb-1 font-semibold text-slate-900">{t("trip.cursor")}</div>
        <div className="flex gap-2">
          {CURSORS.map((c) => (
            <button key={c} type="button" className={chip(s.cursor === c)} onClick={() => save({ ...s, cursor: c })}>
              {t(`trip.cursor_${c}`)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
