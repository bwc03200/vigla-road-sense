import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, ArrowRight, ArrowUpDown, Plus, Share2, Star, X } from "lucide-react";
import { toast } from "sonner";
import { AddressField } from "@/components/vigla/AddressField";
import { RoutePreview } from "@/components/vigla/RoutePreview";
import { usePlacesStore, type Place } from "@/lib/places-store";
import { mainRoad } from "@/lib/turn-style";
import { Input } from "@/components/ui/input";
import { fetchTripOptions, type TripOption, type Vehicle } from "@/lib/trip-options";
import {
  loadTripSettings,
  saveTripSettings,
  switchVehicle,
  tripCosts,
  type TripSettings,
} from "@/lib/trip-costs";

interface Props {
  from: [number, number];
  to: [number, number];
  label: string;
  /** Departure chosen by hand; undefined means the GPS position. */
  fromLabel?: string;
  stops: Place[];
  onStops: (stops: Place[]) => void;
  onFrom: (from: Place) => void;
  onSwap: () => void;
  onPick: (option: TripOption, avoidTolls: boolean) => void;
  /** Comparison unavailable: the caller falls back to the usual single route. */
  onUnavailable: () => void;
}

function duration(s: number) {
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}

export function RouteChoice({ from, to, label, fromLabel, stops, onStops, onFrom, onSwap, onPick, onUnavailable }: Props) {
  const { t, i18n } = useTranslation();
  const [avoidTolls, setAvoidTolls] = useState(false);
  const [settings, setSettings] = useState<TripSettings>(loadTripSettings);
  const [options, setOptions] = useState<TripOption[] | null>(null);
  const [selected, setSelected] = useState(0);

  const [editing, setEditing] = useState<"from" | "stop" | null>(null);
  const favorite = usePlacesStore((s) => s.favorites.some((f) => f.label === label));
  const points: [number, number][] = [from, ...stops.map((p): [number, number] => [p.lat, p.lng]), to];
  const key = JSON.stringify(stops.length ? points : [to, fromLabel ?? ""]);

  async function share(o: TripOption) {
    const text = `VIGLA — ${label}\n${duration(o.result.durationS)}, ${Math.round(o.result.distanceM / 1000)} km\nhttps://www.openstreetmap.org/?mlat=${to[0]}&mlon=${to[1]}#map=14/${to[0]}/${to[1]}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success(t("trip.copied"));
      }
    } catch {
      /* share sheet dismissed */
    }
  }

  useEffect(() => {
    const ctrl = new AbortController();
    setOptions(null);
    setSelected(0);
    fetchTripOptions(
      points,
      { avoidTolls, vehicle: settings.vehicle, alternates: 2 },
      ctrl.signal,
    )
      .then((o) => !ctrl.signal.aborted && setOptions(o))
      .catch(() => !ctrl.signal.aborted && onUnavailable());
    return () => ctrl.abort();
    // The origin is frozen when the destination is picked; GPS jitter must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, avoidTolls, settings.vehicle]);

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

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-1">
          <button type="button" className="block w-full truncate text-left text-xs text-slate-500" onClick={() => setEditing(editing === "from" ? null : "from")}>
            {t("trip.from")} <span className="font-semibold text-[#6d28d9]">{fromLabel ?? t("trip.myPosition")}</span>
          </button>
          {stops.map((p, i) => (
            <div key={i} className="flex items-center gap-1 text-xs text-slate-700">
              <span className="min-w-0 flex-1 truncate">• {p.label}</span>
              <button type="button" aria-label={t("common.close")} onClick={() => onStops(stops.filter((_, j) => j !== i))}>
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="line-clamp-2 text-sm font-medium text-slate-900">{label}</div>
        </div>
        <button type="button" aria-label={t("trip.swap")} className="p-1" onClick={onSwap}>
          <ArrowUpDown className="h-4 w-4 text-slate-500" />
        </button>
        <button
          type="button"
          aria-label={t("trip.favorite")}
          aria-pressed={favorite}
          className="p-1"
          onClick={() => usePlacesStore.getState().toggleFavorite({ lat: to[0], lng: to[1], label })}
        >
          <Star className={`h-4 w-4 ${favorite ? "fill-amber-400 text-amber-500" : "text-slate-500"}`} />
        </button>
        <button type="button" aria-label={t("trip.share")} className="p-1" disabled={!options} onClick={() => options && void share(options[selected])}>
          <Share2 className="h-4 w-4 text-slate-500" />
        </button>
      </div>
      {editing && (
        <AddressField
          placeholder={t(editing === "from" ? "trip.fromSearch" : "trip.stopSearch")}
          onPick={(p) => {
            if (editing === "from") onFrom(p);
            else onStops([...stops, p]);
            setEditing(null);
          }}
        />
      )}
      {options && <RoutePreview options={options} selected={selected} onSelect={setSelected} />}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["moto", "car"] as Vehicle[]).map((v) => (
          <button
            key={v}
            type="button"
            className={pill(settings.vehicle === v)}
            onClick={() => update(switchVehicle(settings, v))}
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
            const delta = Math.round((o.result.durationS - options[selected].result.durationS) / 60);
            const road = mainRoad(o.result.steps);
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
                      {delta !== 0 ? ` · ${delta > 0 ? "+" : "−"}${Math.abs(delta)} min` : ""}
                    </span>
                    <span className="text-sm font-semibold text-slate-700">
                      {Math.round(o.result.distanceM / 1000)} km
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                    {road && <span className="rounded-full bg-blue-100 px-2 py-1 text-blue-800">{road}</span>}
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
          {t(settings.energy === "electric" ? "trip.consumptionElec" : "trip.consumption")}
          <Input
            type="number"
            inputMode="decimal"
            step="0.1"
            value={settings.consumption}
            onChange={(e) => update({ consumption: Number(e.target.value) })}
          />
        </label>
        <label>
          {t(settings.energy === "electric" ? "trip.kwhPrice" : "trip.fuelPrice")}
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
      {!fromLabel && (
        <label className="flex items-center justify-between gap-2 text-sm text-slate-700">
          {t("trip.startNow")}
          <input type="checkbox" className="h-5 w-5 accent-[#6d28d9]" checked={settings.startNow}
            onChange={(e) => update({ startNow: e.target.checked })} />
        </label>
      )}
      <button
        type="button"
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-[#6d28d9]"
        onClick={() => setEditing(editing === "stop" ? null : "stop")}
      >
        <Plus className="h-4 w-4" /> {t("trip.addStop")}
      </button>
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
