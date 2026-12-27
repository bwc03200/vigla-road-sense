import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { fetchTripOptions, type TripOption, type Vehicle } from "@/lib/trip-options";
import {
  DEFAULT_CONSUMPTION,
  loadTripSettings,
  saveTripSettings,
  tripCosts,
  type TripSettings,
} from "@/lib/trip-costs";

interface Props {
  from: [number, number];
  to: [number, number];
  label: string;
  onPick: (option: TripOption, avoidTolls: boolean) => void;
  /** Comparison unavailable: the caller falls back to the usual single route. */
  onUnavailable: () => void;
}

function duration(s: number) {
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}

export function RouteChoice({ from, to, label, onPick, onUnavailable }: Props) {
  const { t, i18n } = useTranslation();
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [settings, setSettings] = useState<TripSettings>(loadTripSettings);
  const [options, setOptions] = useState<TripOption[] | null>(null);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setOptions(null);
    setSelected(0);
    fetchTripOptions(
      [from, to],
      { avoidTolls, vehicle: settings.vehicle, alternates: 2 },
      ctrl.signal,
    )
      .then((o) => !ctrl.signal.aborted && setOptions(o))
      .catch(() => !ctrl.signal.aborted && onUnavailable());
    return () => ctrl.abort();
    // The origin is frozen when the destination is picked; GPS jitter must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to[0], to[1], avoidTolls, settings.vehicle]);

  function update(patch: Partial<TripSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveTripSettings(next);
  }

  const pill = (active: boolean) =>
    `rounded-lg py-2 text-sm font-semibold transition ${
      active ? "bg-primary text-primary-foreground" : "text-slate-500"
    }`;
  const clock = (s: number) =>
    new Date(Date.now() + s * 1000).toLocaleTimeString(i18n.language, {
      hour: "2-digit",
      minute: "2-digit",
    });
  const best = options?.[0];

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="line-clamp-2 text-sm font-medium text-slate-900">{label}</div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["moto", "car"] as Vehicle[]).map((v) => (
          <button
            key={v}
            type="button"
            className={pill(settings.vehicle === v)}
            onClick={() => update({ vehicle: v, consumption: DEFAULT_CONSUMPTION[v] })}
          >
            {t(`trip.${v}`)}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        <button type="button" className={pill(!avoidTolls)} onClick={() => setAvoidTolls(false)}>
          {t("trip.withTolls")}
        </button>
        <button type="button" className={pill(avoidTolls)} onClick={() => setAvoidTolls(true)}>
          {t("trip.noTolls")}
        </button>
      </div>

      {!options ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : (
        <ul className="space-y-2">
          {options.map((o, i) => {
            const cost = tripCosts(o.result.distanceM, o.tollKm, settings);
            const delta = Math.round((o.result.durationS - (best?.result.durationS ?? 0)) / 60);
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-pressed={selected === i}
                  onClick={() => setSelected(i)}
                  className={`w-full rounded-xl border-2 p-3 text-left ${
                    selected === i ? "border-[#6d28d9] bg-violet-50" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold text-slate-900">
                      {duration(o.result.durationS)}
                    </span>
                    <span className="text-xs text-slate-500">
                      {t("trip.arrival", { time: clock(o.result.durationS) })}
                      {delta > 0 ? ` · +${delta} min` : ""}
                    </span>
                    <span className="text-sm font-semibold text-slate-700">
                      {Math.round(o.result.distanceM / 1000)} km
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-amber-100 px-2 py-1 text-amber-800">
                      {o.tollKm > 0
                        ? t("trip.toll", { v: Math.round(cost.toll) })
                        : t("trip.tollFree")}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                      {t("trip.fuel", { v: Math.round(cost.fuel) })}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
        <label>
          {t("trip.consumption")}
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={settings.consumption}
            onChange={(e) => update({ consumption: Number(e.target.value) })}
          />
        </label>
        <label>
          {t("trip.fuelPrice")}
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            value={settings.fuelPrice}
            onChange={(e) => update({ fuelPrice: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="text-xs text-slate-500">
        {t("trip.pauses")}
        <div className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {[0, 1.5, 2].map((h) => (
            <button
              key={h}
              type="button"
              className={pill(settings.pauseEveryH === h)}
              onClick={() => update({ pauseEveryH: h })}
            >
              {h === 0 ? t("trip.none") : h === 1.5 ? "1h30" : "2h"}
            </button>
          ))}
        </div>
        {options && settings.pauseEveryH > 0 && (
          <p className="mt-1">
            {t("trip.pauseCount", {
              n: Math.floor(options[selected].result.durationS / (settings.pauseEveryH * 3600)),
            })}
          </p>
        )}
      </div>
      <p className="text-xs text-slate-500">{t("trip.estimate")}</p>
      <button
        type="button"
        disabled={!options}
        onClick={() => options && onPick(options[selected], avoidTolls)}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-bold text-primary-foreground disabled:opacity-60"
      >
        {t("trip.go")} <ArrowRight className="h-5 w-5" />
      </button>
    </div>
  );
}
