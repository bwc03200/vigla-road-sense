import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ChevronDown, ChevronUp, Loader2, Music, Plus, Share2, Split, X } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { useFootModeStore } from "@/lib/foot-mode-store";
import { useRouteWaypoint } from "@/hooks/useRouteWaypoint";
import { fetchTripOptions, type TripOption } from "@/lib/trip-options";
import { loadTripSettings, tripCosts } from "@/lib/trip-costs";
import { startNavigationTo } from "@/lib/start-route";
import { matchAlongRoute } from "@/lib/route-index";
import { formatDistance } from "@/lib/geo";
import { mainRoad } from "@/lib/turn-style";
import { AddressField } from "@/components/vigla/AddressField";
import { ManeuverIcon } from "@/components/vigla/NavigationHUD";

const MUSIC_APPS = [
  ["Spotify", "https://open.spotify.com"],
  ["Deezer", "https://www.deezer.com"],
  ["YouTube Music", "https://music.youtube.com"],
];

type Tab = "trip" | "routes" | "steps";

function duration(s: number) {
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}

/** Stops still in front of the vehicle. */
function stopsAhead() {
  const { route, navigation } = useVigla.getState();
  const stops = (route?.waypoints ?? []).filter((w) => w.type !== "destination");
  if (!navigation || stops.length === 0) return [];
  const items = stops.map((w) => ({ ...w, latitude: w.lat, longitude: w.lon }));
  return matchAlongRoute(navigation.remainingCoords, items, 300)
    .sort((a, b) => a.alongM - b.alongM)
    .map((m) => m.item);
}

/** During guidance: destination card, other routes, upcoming turns. */
export function TripTools() {
  const { t, i18n } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const route = useVigla((s) => s.route);
  const moto = useVigla((s) => s.preferences.moto_mode);
  const foot = useFootModeStore((s) => s.isFootMode);
  const { addWaypoint } = useRouteWaypoint();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("trip");
  const [adding, setAdding] = useState(false);
  const [options, setOptions] = useState<TripOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const active = !!navigation && !!route && !navigation.arrived && !foot;
  const [compact, setCompact] = useState(false);
  const [music, setMusic] = useState(false);

  useEffect(() => {
    if (!active) setCompact(false);
    document.documentElement.classList.toggle("vigla-hud-compact", active && compact);
    return () => document.documentElement.classList.remove("vigla-hud-compact");
  }, [active, compact]);

  useEffect(() => {
    if (!open || tab !== "routes") return;
    const { position, route: current } = useVigla.getState();
    setOptions(null);
    setFailed(false);
    if (!position || !current) return setFailed(true);
    const ctrl = new AbortController();
    const via = stopsAhead().map((w): [number, number] => [w.lat, w.lon]);
    fetchTripOptions(
      [[position.lat, position.lng], ...via, [current.destination.lat, current.destination.lng]],
      { vehicle: loadTripSettings().vehicle, alternates: 2, avoidTolls: current.avoidTolls },
      ctrl.signal,
    )
      .then((o) => !ctrl.signal.aborted && setOptions(o))
      .catch(() => !ctrl.signal.aborted && setFailed(true));
    return () => ctrl.abort();
  }, [open, tab]);

  if (!active || !navigation || !route) return null;

  const left = navigation.durationRemainingS;
  const arrival = new Date(Date.now() + left * 1000).toLocaleTimeString(i18n.language, {
    hour: "2-digit",
    minute: "2-digit",
  });
  const km = `${Math.round(navigation.distanceRemainingM / 1000)} km`;
  const road = mainRoad(navigation.steps.slice(navigation.currentStepIndex));
  // Routes that differ from the one already followed.
  const others = options?.filter(
    (o) =>
      Math.abs(o.result.durationS - left) > 60 ||
      Math.abs(o.result.distanceM - navigation.distanceRemainingM) > 500,
  );

  function take(o: TripOption) {
    const previous = useVigla.getState().navigation!;
    const stops = stopsAhead();
    const destination = route!.destination;
    const waypoints = stops.length
      ? [...stops, ...route!.waypoints.filter((w) => w.type === "destination")]
      : [];
    startNavigationTo(destination, o.result, { waypoints, avoidTolls: route!.avoidTolls });
    useVigla.getState().patchNavigation({
      startedAt: previous.startedAt,
      alertsReceived: previous.alertsReceived,
    });
    setOpen(false);
  }

  async function share() {
    const { lat, lng, label } = route!.destination;
    const text = `VIGLA : ${label}\n${t("trip.arrival", { time: arrival })}, ${km}\nhttps://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;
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

  // Distance to each coming turn: the next one, then the road between turns.
  let along = navigation.distanceToNextManeuverM;
  const upcoming = navigation.steps.slice(navigation.currentStepIndex).map((step) => {
    const at = along;
    along += step.distanceMeters;
    return { step, at };
  });

  const action =
    "flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm font-semibold text-[#6d28d9]";

  const round = "flex h-11 w-11 items-center justify-center rounded-full bg-[#1f1438] text-white shadow-lg";

  return (
    <>
      {!open && (
        <div className={`absolute left-3 z-[660] flex items-end gap-2 ${moto ? "bottom-56" : "bottom-24"}`}>
          <button
            type="button"
            onClick={() => {
              setTab("trip");
              setAdding(false);
              setMusic(false);
              setOpen(true);
            }}
            className="flex h-11 items-center gap-2 rounded-full bg-[#1f1438] px-4 text-sm font-bold text-white shadow-lg"
          >
            <Split className="h-4 w-4 text-[#b794ff]" /> {t("trip.tools")}
          </button>
          <div className="relative">
            {music && (
              <div className="absolute bottom-full left-0 mb-2 w-40 overflow-hidden rounded-2xl bg-[#1f1438] text-sm font-semibold text-white shadow-lg">
                {MUSIC_APPS.map(([name, url]) => (
                  <a key={name} href={url} target="_blank" rel="noreferrer" onClick={() => setMusic(false)} className="block px-4 py-3">
                    {name}
                  </a>
                ))}
              </div>
            )}
            <button type="button" aria-label={t("trip.music")} aria-expanded={music} onClick={() => setMusic((v) => !v)} className={round}>
              <Music className="h-5 w-5 text-[#b794ff]" />
            </button>
          </div>
          <button type="button" aria-label={t(compact ? "trip.showButtons" : "trip.hideButtons")} aria-pressed={compact} onClick={() => setCompact((v) => !v)} className={round}>
            {compact ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
          </button>
        </div>
      )}
      {open && (
        <div className="absolute inset-x-0 bottom-0 z-[900] flex max-h-[70%] flex-col rounded-t-3xl bg-white p-4 shadow-2xl">
          <div className="mb-3 flex items-center gap-2">
            <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(["trip", "routes", "steps"] as Tab[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setTab(k)}
                  className={`rounded-lg py-2 text-xs font-semibold ${tab === k ? "bg-primary text-primary-foreground" : "text-slate-500"}`}
                >
                  {t(`trip.tab_${k}`)}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")}>
              <X className="h-5 w-5 text-slate-500" />
            </button>
          </div>
          <div className="min-h-0 space-y-3 overflow-y-auto">
            {tab === "trip" && (
              <>
                <div className="text-sm font-semibold text-slate-900">{route.destination.label}</div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {[
                    [t("trip.arrivalShort"), arrival],
                    [t("trip.remaining"), duration(left)],
                    [t("trip.distance"), km],
                  ].map(([name, value]) => (
                    <div key={name} className="rounded-xl bg-slate-100 p-2">
                      <div className="text-lg font-bold text-slate-900">{value}</div>
                      <div className="text-[11px] uppercase text-slate-500">{name}</div>
                    </div>
                  ))}
                </div>
                {road && (
                  <span className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">{road}</span>
                )}
                {adding ? (
                  <AddressField
                    placeholder={t("trip.stopSearch")}
                    onPick={(p) => {
                      setAdding(false);
                      setOpen(false);
                      void addWaypoint({ name: p.label, lat: p.lat, lng: p.lng, type: "waypoint" });
                    }}
                  />
                ) : (
                  <button type="button" className={action} onClick={() => setAdding(true)}>
                    <Plus className="h-4 w-4" /> {t("trip.addStop")}
                  </button>
                )}
                <button type="button" className={action} onClick={() => void share()}>
                  <Share2 className="h-4 w-4" /> {t("trip.share")}
                </button>
              </>
            )}
            {tab === "routes" && (
              <>
                <div className="rounded-xl border-2 border-[#6d28d9] bg-violet-50 p-3">
                  <div className="text-[11px] font-bold uppercase text-[#6d28d9]">{t("trip.currentRoute")}</div>
                  <div className="text-lg font-bold text-slate-900">{duration(left)}</div>
                  <div className="text-xs text-slate-500">{[t("trip.arrival", { time: arrival }), km, road].filter(Boolean).join(" · ")}</div>
                </div>
                {failed && <p className="text-sm text-slate-500">{t("route.serviceUnavailable")}</p>}
                {!failed && !others && <Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-400" />}
                {others?.length === 0 && <p className="text-sm text-slate-500">{t("trip.noOther")}</p>}
                {others?.map((o, i) => {
                  const delta = Math.round((o.result.durationS - left) / 60);
                  const toll = tripCosts(o.result.distanceM, o.tollKm, loadTripSettings()).toll;
                  return (
                    <div key={i} className="space-y-2 rounded-xl border border-slate-200 p-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-bold text-slate-900">{duration(o.result.durationS)}</span>
                        <span className={`text-xs font-bold ${delta > 0 ? "text-red-600" : "text-green-600"}`}>
                          {delta > 0 ? "+" : delta < 0 ? "−" : ""}{Math.abs(delta)} min
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {[
                          `${Math.round(o.result.distanceM / 1000)} km`,
                          mainRoad(o.result.steps),
                          o.tollKm > 0 ? t("trip.toll", { v: Math.round(toll) }) : t("trip.tollFree"),
                        ].filter(Boolean).join(" · ")}
                      </div>
                      <button type="button" onClick={() => take(o)} className="h-10 w-full rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                        {t("trip.takeRoute")}
                      </button>
                    </div>
                  );
                })}
              </>
            )}
            {tab === "steps" && (
              <ul className="divide-y divide-slate-100">
                {upcoming.map(({ step, at }, i) => (
                  <li key={i} className="flex items-center gap-3 py-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1f1438] text-white">
                      <ManeuverIcon step={step} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold tabular-nums text-slate-900">{formatDistance(at)}</span>
                      <span className="block text-xs text-slate-600">
                        {step.ref && <span className="mr-1 rounded bg-yellow-300 px-1 font-bold text-slate-900">{step.ref}</span>}
                        {step.instruction}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </>
  );
}
