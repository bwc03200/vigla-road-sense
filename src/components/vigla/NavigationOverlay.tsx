import { Footprints } from "lucide-react";
import { turnProgress, turnTone } from "@/lib/turn-style";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigation, X, Flag, Loader2, SignalLow, Fuel, UtensilsCrossed, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TopBar } from "@/components/vigla/TopBar";
import {
  TripSummaryScreen,
  type TripSummaryData,
} from "@/components/vigla/TripSummaryScreen";
import { supabase } from "@/integrations/supabase/client";
import { TrafficSignalAhead } from "@/components/vigla/TrafficSignalAhead";
import { RouteBar } from "@/components/vigla/RouteBar";
import { HazardAlertBanner } from "@/components/vigla/HazardAlertBanner";
import { MotoNavigationOverlay } from "@/components/vigla/MotoNavigationOverlay";
import { ManeuverIcon } from "@/components/vigla/NavigationHUD";
import { savePreferences } from "@/hooks/usePreferences";
import { useVigla } from "@/lib/vigla-store";
import { useNavigationEngine } from "@/hooks/useNavigationEngine";
import { useRouteStops } from "@/hooks/useRouteStops";
import { useRouteWaypoint } from "@/hooks/useRouteWaypoint";
import { formatDistance } from "@/lib/geo";
import { useHudInset } from "@/lib/hud-insets";
import type { ActiveNavigation } from "@/types/vigla";

async function persistTripSummary(data: TripSummaryData) {
  try {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) return;
    await supabase.from("trip_summaries").insert({
      user_id: userId,
      distance_km: +data.distanceKm.toFixed(3),
      duration_seconds: data.durationSeconds,
      avg_speed: +data.avgSpeed.toFixed(1),
      hazards_count: data.hazardsCount,
    });
  } catch {
    // Non-blocking: a failed summary write must never break navigation teardown.
  }
}


function formatDuration(s: number, minLabel: string): string {
  const m = Math.max(0, Math.round(s / 60));
  if (m < 60) return `${m} ${minLabel}`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}

export function StartTripBar() {
  const { t } = useTranslation();
  const route = useVigla((s) => s.route);
  const navigation = useVigla((s) => s.navigation);
  const setRoute = useVigla((s) => s.setRoute);
  const setNavigation = useVigla((s) => s.setNavigation);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const visible = !!route && !navigation;
  useHudInset(cardRef, "bottom", visible);
  const { stops, loading: stopsLoading, progress: stopsProgress } = useRouteStops(visible);
  const { addWaypoint } = useRouteWaypoint();

  if (!route || navigation) return null;

  function start() {
    if (!route) return;
    const coords = Array.isArray(route.coords) ? route.coords : [];
    const steps = Array.isArray(route.steps) ? route.steps : [];
    if (coords.length < 2) return;
    const nav: ActiveNavigation = {
      routeCoords: coords,
      remainingCoords: coords,
      consumedCoords: [],
      steps,
      currentStepIndex: 0,
      distanceRemainingM: route.distanceM ?? 0,
      durationRemainingS: route.durationS ?? 0,
      distanceToNextManeuverM: steps[0]?.distanceMeters ?? 0,
      offRouteM: 0,
      offRouteSince: null,
      recalculating: false,
      arrived: false,
      startedAt: new Date().toISOString(),
      alertsReceived: 0,
    };
    setNavigation(nav);
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[700] flex justify-center px-4">
      <div ref={cardRef} className="pointer-events-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_16px_40px_rgba(15,23,42,0.18)]">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-900">
              {route.destination.label}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {route.profile === "foot" ? (
                <span className="mr-1 font-semibold text-blue-600">
                  <Footprints className="mr-1 inline h-4 w-4 align-[-3px]" aria-hidden="true" />{t("route.onFoot")} ·
                </span>
              ) : null}
              {t("route.distance")} {(route.distanceM / 1000).toFixed(1)}{" "}
              {t("common.km")} · {t("route.duration")}{" "}
              {formatDuration(route.durationS, t("common.min"))}
              {route.hazardIds.length > 0 &&
                t("route.hazardsSuffix", { n: route.hazardIds.length })}
            </div>
          </div>
        </div>
        <div className="mb-3">
          <div className="mb-1.5 text-xs font-semibold text-slate-700">
            {t("route.stops.title")}
            {stopsLoading && (
              <span className="ml-2 font-normal text-slate-500">
                {t("route.stops.searching", { pct: Math.round(stopsProgress * 100) })}
              </span>
            )}
          </div>
          {stops.length === 0 ? (
            !stopsLoading && (
              <div className="text-xs text-slate-500">{t("route.stops.none")}</div>
            )
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {stops.map((stop) => {
                const Icon = stop.kind === "fuel" ? Fuel : UtensilsCrossed;
                return (
                  <div
                    key={stop.id}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-2.5 pr-1.5 text-xs text-slate-800"
                  >
                    <Icon className="h-3.5 w-3.5 text-orange-600" aria-hidden />
                    <span className="max-w-[9rem] truncate font-medium">{stop.name}</span>
                    <span className="tabular-nums text-slate-500">
                      {(stop.alongM / 1000).toFixed(1)} {t("common.km")}
                    </span>
                    <button
                      type="button"
                      aria-label={t("route.stops.add")}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 text-white"
                      onClick={() =>
                        void addWaypoint({
                          name: stop.name,
                          lat: stop.lat,
                          lng: stop.lng,
                          type: stop.kind === "fuel" ? "waypoint" : "restaurant",
                        })
                      }
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" className="h-12 flex-1" onClick={() => setRoute(null)}>
            {t("common.cancel")}
          </Button>
          <Button
            className="h-12 flex-[2] bg-primary text-primary-foreground"
            onClick={start}
          >
            <Navigation className="mr-2 h-4 w-4" />
            {t("route.startTrip")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function NavigationOverlay({ onReport, onHistory }: { onReport?: () => void; onHistory?: () => void } = {}) {
  useNavigationEngine();
  const { t } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const route = useVigla((s) => s.route);
  const position = useVigla((s) => s.position);
  const setNavigation = useVigla((s) => s.setNavigation);
  const setRoute = useVigla((s) => s.setRoute);
  const motoMode = useVigla((s) => s.preferences.moto_mode);
  const [summary, setSummary] = useState<TripSummaryData | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);
  const carHudVisible = !!navigation && !!route && !navigation.arrived && !motoMode && !summary;
  useHudInset(topRef, "top", carHudVisible);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!navigation) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [navigation]);

  const endTrip = useCallback(() => {
    const { navigation: nav, route: rt } = useVigla.getState();
    if (nav && rt) {
      const traveledM = Math.max(
        0,
        (rt.distanceM ?? 0) - (nav.arrived ? 0 : nav.distanceRemainingM),
      );
      const durationSeconds = Math.max(
        0,
        Math.round((Date.now() - new Date(nav.startedAt).getTime()) / 1000),
      );
      if (traveledM >= 500 && durationSeconds >= 120) {
        const distanceKm = traveledM / 1000;
        const avgSpeed = durationSeconds > 0 ? (distanceKm / durationSeconds) * 3600 : 0;
        const data: TripSummaryData = {
          distanceKm,
          durationSeconds,
          avgSpeed,
          hazardsCount: nav.alertsReceived ?? 0,
        };
        setSummary(data);
        void persistTripSummary(data);
      }
    }
    setNavigation(null);
    setRoute(null);
  }, [setNavigation, setRoute]);

  if (summary) {
    return <TripSummaryScreen summary={summary} onClose={() => setSummary(null)} />;
  }

  if (!navigation || !route) return null;

  function stopMoto() {
    endTrip();
  }

  if (navigation.arrived) {
    return <ArrivalScreen onClose={endTrip} />;
  }

  // In Moto Mode the dedicated MotoNavigationOverlay renders the HUD/chips/
  // instruction panel. We still needed to run useNavigationEngine above and
  // handle arrival — but skip the standard dark instruction card + TopBar.
  if (motoMode) return <MotoNavigationOverlay onReport={onReport} onHistory={onHistory} onStop={endTrip} onVoice={() => {
    const next = !useVigla.getState().preferences.voice_alerts;
    useVigla.getState().setPreferences({ ...useVigla.getState().preferences, voice_alerts: next });
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) void savePreferences(data.user.id, { voice_alerts: next });
    });
  }} />;


  const startedAtMs = navigation.startedAt
    ? new Date(navigation.startedAt).getTime()
    : now;
  const navAgeMs = now - startedAtMs;
  const gpsWeak =
    navAgeMs > 10000 && (position ? now - position.timestamp > 10000 : true);

  const step = navigation.steps[navigation.currentStepIndex];

  return (
    <>
      <RouteBar />
    <div ref={topRef} className="pointer-events-none absolute inset-x-0 top-0 z-[700] flex flex-col gap-2 p-3 pb-0">
      <div className="pointer-events-auto rounded-2xl bg-slate-900 text-white shadow-[0_12px_32px_rgba(15,23,42,0.35)]">
        <div className="flex items-start gap-3 p-4">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#6d28d9] text-white">
            <ManeuverIcon step={step} className="h-7 w-7" />
            {step?.exit ? (
              <b className="absolute -bottom-1.5 -right-1.5 min-w-5 rounded-full bg-white px-1 text-center text-sm text-[#6d28d9]">{step.exit}</b>
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <div
              className="text-lg font-bold leading-none tabular-nums"
              style={{ color: turnTone(navigation.distanceToNextManeuverM) }}
            >
              {formatDistance(navigation.distanceToNextManeuverM)}
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded bg-white/15">
              <div
                className="h-full"
                style={{
                  width: `${turnProgress(navigation.distanceToNextManeuverM)}%`,
                  background: turnTone(navigation.distanceToNextManeuverM),
                }}
              />
            </div>
            <div className="mt-1 line-clamp-2 text-2xl font-bold leading-tight tracking-tight">
              {step?.ref && (
                <span className="mr-2 rounded bg-yellow-400 px-1.5 text-base text-slate-900">
                  {step.ref}
                </span>
              )}
              {step?.instruction ?? t("navigation.followRoad")}
            </div>
          </div>
          <button
            onClick={stopMoto}
            aria-label={t("navigation.stop")}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-xs">
          <div className="tabular-nums text-white/70">
            <span className="font-medium text-white/85">
              {(navigation.distanceRemainingM / 1000).toFixed(1)} km
            </span>
            <span className="mx-1 text-white/30">·</span>
            <span>
              {formatDuration(navigation.durationRemainingS, t("common.min"))}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <TrafficSignalAhead />
            {navigation.recalculating && (
              <span className="flex items-center gap-1 text-white/70">
                <Loader2 className="h-3 w-3 animate-spin" />
                {t("navigation.recalculating")}
              </span>
            )}
            {gpsWeak && (
              <span className="flex items-center gap-1 text-amber-300">
                <SignalLow className="h-3 w-3" />
                {t("navigation.gpsWeak")}
              </span>
            )}
          </div>
        </div>
      </div>
      <TopBar embedded />
      <HazardAlertBanner inline />
    </div>
    </>
  );
}

function ArrivalScreen({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigation = useVigla((s) => s.navigation)!;
  const route = useVigla((s) => s.route);

  useEffect(() => {
    const id = window.setTimeout(onClose, 8000);
    return () => window.clearTimeout(id);
  }, [onClose]);

  const durationMs = Date.now() - new Date(navigation.startedAt).getTime();
  const durationMin = Math.max(1, Math.round(durationMs / 60000));
  const distanceKm = ((route?.distanceM ?? 0) / 1000).toFixed(1);

  return (
    <div className="absolute inset-0 z-[900] flex items-center justify-center bg-white/95 p-6 backdrop-blur">
      <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Flag className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">{t("navigation.arrivedTitle")}</h2>
        <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-500">
              {t("navigation.duration")}
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              {durationMin} {t("common.min")}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-500">
              {t("navigation.distance")}
            </div>
            <div className="mt-1 font-semibold text-slate-900">{distanceKm} km</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-slate-500">
              {t("navigation.alerts")}
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              {navigation.alertsReceived}
            </div>
          </div>
        </div>
        <Button className="mt-6 h-12 w-full" onClick={onClose}>
          {t("common.close")}
        </Button>
      </div>
    </div>
  );
}
