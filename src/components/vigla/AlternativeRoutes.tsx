import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { Loader2, Split, X } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { fetchTripOptions, type TripOption } from "@/lib/trip-options";
import { loadTripSettings } from "@/lib/trip-costs";
import { buildRouteState } from "@/lib/routing";
import { matchAlongRoute } from "@/lib/route-index";
import { formatDistance } from "@/lib/geo";

/** True when the option follows (almost entirely) the road we are already on. */
function sameRoad(option: [number, number][], current: [number, number][]) {
  const every = Math.max(1, Math.floor(option.length / 60));
  const points = option
    .filter((_, i) => i % every === 0)
    .map(([latitude, longitude]) => ({ latitude, longitude }));
  return matchAlongRoute(current, points, 120).length >= points.length * 0.9;
}

const span = (s: number) => {
  const min = Math.round(s / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
};

/** Button opening the other itineraries to the destination, while driving. */
export function AlternativeRoutes({ className }: { className: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const foot = useVigla((s) => s.route?.profile === "foot");
  if (foot) return null;
  return (
    <>
      <button type="button" className={className} title={t("navAhead.others")} aria-label={t("navAhead.others")} onClick={() => setOpen(true)}>
        <Split className="h-5 w-5" aria-hidden />
      </button>
      {open && createPortal(<Sheet onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function Sheet({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const route = useVigla((s) => s.route);
  const [found, setFound] = useState<{ options: TripOption[]; baseS: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const hasStops = Boolean(route?.waypoints.some((w) => w.type !== "destination"));

  useEffect(() => {
    const { position, route: rt, navigation: nav } = useVigla.getState();
    if (hasStops) return;
    if (!position || !rt || !nav) {
      setFailed(true);
      return;
    }
    const ctrl = new AbortController();
    fetchTripOptions(
      [
        [position.lat, position.lng],
        [rt.destination.lat, rt.destination.lng],
      ],
      {
        avoidTolls: rt.avoidTolls,
        vehicle: loadTripSettings().vehicle,
        alternates: 2,
        // Without it the engine may start with a U-turn on a motorway.
        heading: position.heading,
      },
      ctrl.signal,
    )
      .then((all) => {
        const same = all.find((o) => sameRoad(o.result.coords, nav.remainingCoords));
        setFound({
          options: all.filter((o) => !sameRoad(o.result.coords, nav.remainingCoords)),
          baseS: same?.result.durationS ?? nav.durationRemainingS,
        });
      })
      .catch(() => !ctrl.signal.aborted && setFailed(true));
    return () => ctrl.abort();
  }, [hasStops]);

  if (!navigation || !route) return null;

  const clock = (s: number) =>
    new Date(Date.now() + s * 1000).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" });

  function take(option: TripOption) {
    const s = useVigla.getState();
    if (!s.route || !s.navigation) return;
    const next = buildRouteState(s.route.destination, option.result, s.hazards, s.route.waypoints);
    next.avoidTolls = s.route.avoidTolls;
    s.setRoute(next);
    s.setNavigation({
      ...s.navigation,
      routeCoords: next.coords,
      remainingCoords: next.coords,
      consumedCoords: [],
      steps: next.steps,
      currentStepIndex: 0,
      distanceRemainingM: next.distanceM,
      durationRemainingS: next.durationS,
      distanceToNextManeuverM: next.steps[0]?.distanceMeters ?? 0,
      offRouteM: 0,
      offRouteSince: null,
      recalculating: false,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div role="dialog" aria-label={t("navAhead.others")} className="max-h-[75vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl bg-slate-900 p-4 text-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">{t("navAhead.others")}</h2>
          <button type="button" aria-label={t("common.close")} className="rounded-full bg-white/10 p-2" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="rounded-2xl border border-violet-400 bg-violet-500/20 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wide text-violet-300">{t("navAhead.current")}</div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-bold">{span(navigation.durationRemainingS)}</span>
            <span className="text-sm">{t("trip.arrival", { time: clock(navigation.durationRemainingS) })}</span>
            <span className="text-sm font-semibold">{formatDistance(navigation.distanceRemainingM)}</span>
          </div>
        </div>
        {hasStops ? (
          <p className="text-sm text-white/70">{t("navAhead.stops")}</p>
        ) : failed ? (
          <p className="text-sm text-white/70">{t("navAhead.failed")}</p>
        ) : !found ? (
          <div className="flex items-center gap-2 py-2 text-sm text-white/70">
            <Loader2 className="h-4 w-4 animate-spin" /> {t("navAhead.searching")}
          </div>
        ) : found.options.length === 0 ? (
          <p className="text-sm text-white/70">{t("navAhead.none")}</p>
        ) : (
          found.options.map((o, i) => {
            const delta = Math.round((o.result.durationS - found.baseS) / 60);
            const km = Math.round((o.result.distanceM - navigation.distanceRemainingM) / 1000);
            return (
              <div key={i} className="rounded-2xl bg-white/5 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xl font-bold">{span(o.result.durationS)}</span>
                  <span className={`text-sm font-semibold ${delta > 0 ? "text-red-300" : "text-emerald-300"}`}>
                    {delta > 0 ? "+" : ""}{delta} min
                  </span>
                  <span className="text-sm">{clock(o.result.durationS)}</span>
                </div>
                <div className="text-xs text-white/60">
                  {Math.round(o.result.distanceM / 1000)} km · {km >= 0 ? "+" : ""}{km} km · {t(o.tollKm > 0 ? "navAhead.toll" : "trip.tollFree")}
                </div>
                <button type="button" className="mt-2 h-11 w-full rounded-xl bg-[#6d28d9] text-sm font-bold" onClick={() => take(o)}>
                  {t("navAhead.take")}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
