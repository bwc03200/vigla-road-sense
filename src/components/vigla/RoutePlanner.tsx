import { Clock, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Search, X, Loader2, Navigation, AlertTriangle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useVigla } from "@/lib/vigla-store";
import { formatDistance, haversine } from "@/lib/geo";
import { buildRouteState, fetchOsrmRouteVia } from "@/lib/routing";
import { startNavigationTo } from "@/lib/start-route";
import { loadTripSettings } from "@/lib/trip-costs";
import { RouteGenerator } from "@/components/vigla/RouteGenerator";
import { hazardLabel } from "@/lib/i18n-helpers";
import { RouteChoice } from "@/components/vigla/RouteChoice";
import { useFootModeStore } from "@/lib/foot-mode-store";
import type { TripOption } from "@/lib/trip-options";
import { searchAddresses, type AddressResult } from "@/lib/address-search";
import { usePlacesStore, type Place } from "@/lib/places-store";


type Mode = "search" | "generate";

export function RoutePlanner({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const position = useVigla((s) => s.position);
  const hazards = useVigla((s) => s.hazards);
  const route = useVigla((s) => s.route);
  const setRoute = useVigla((s) => s.setRoute);

  const [mode, setMode] = useState<Mode>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [noMatch, setNoMatch] = useState(false);
  const [computing, setComputing] = useState(false);
  const [pick, setPick] = useState<{
    from: [number, number];
    to: [number, number];
    label: string;
    fromLabel?: string;
    stops: Place[];
  } | null>(null);
  const favorites = usePlacesStore((s) => s.favorites);
  const recents = usePlacesStore((s) => s.recents);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Latest selectDestination, for a search that ends after a later render.
  const selectRef = useRef<(r: AddressResult) => void>(() => {});
  // Text that the displayed suggestions answer.
  const resultsForRef = useRef("");

  async function runSearch(text: string, openFirst: boolean) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSearching(true);
    try {
      // Read the position here: GPS updates must not restart the search.
      const found = await searchAddresses(text, useVigla.getState().position, ctrl.signal);
      resultsForRef.current = text;
      setResults(found);
      setNoMatch(found.length === 0);
      if (openFirst && found[0]) selectRef.current(found[0]);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        toast.error(t("route.serviceUnavailable"));
      }
    } finally {
      if (abortRef.current === ctrl) setSearching(false);
    }
  }

  useEffect(() => {
    setNoMatch(false);
    abortRef.current?.abort();
    setSearching(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(() => void runSearch(query.trim(), false), 500);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  /** The keyboard's arrow / Enter key opens the first suggestion. */
  function submitSearch() {
    const text = query.trim();
    if (text.length < 3) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (resultsForRef.current === text && results[0]) selectDestination(results[0]);
    else void runSearch(text, true);
  }

  // Opened from a home / work shortcut.
  const intent = usePlacesStore((s) => s.intent);
  useEffect(() => {
    if (intent?.type !== "go" || !position) return;
    const { lat, lng, label } = intent.place;
    usePlacesStore.getState().setIntent(null);
    selectDestination({ place_id: 0, lat: String(lat), lon: String(lng), display_name: label });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, position]);
  function selectDestination(r: AddressResult) {
    if (intent?.type === "set") {
      usePlacesStore.getState().save(intent.slot, {
        lat: parseFloat(r.lat),
        lng: parseFloat(r.lon),
        label: r.display_name,
      });
      onClose();
      return;
    }
    if (!position) return toast.error(t("hazard.report.gpsUnavailable"));
    const to: [number, number] = [parseFloat(r.lat), parseFloat(r.lon)];
    const next = { from: [position.lat, position.lng] as [number, number], to, label: r.display_name, stops: [] };
    setResults([]);
    // On foot there is nothing to compare: single route, as before.
    if (useFootModeStore.getState().isFootMode) void computeRoute(next);
    else setPick(next);
  }

  selectRef.current = selectDestination;

  async function computeRoute(
    target: NonNullable<typeof pick>,
    chosen?: TripOption,
    avoidTolls?: boolean,
  ) {
    setPick(null);
    setComputing(true);
    try {
      const stops = target.stops.map((p): [number, number] => [p.lat, p.lng]);
      const result =
        chosen?.result ?? (await fetchOsrmRouteVia([target.from, ...stops, target.to]));
      const destination = { lat: target.to[0], lng: target.to[1], label: target.label };
      // Stops are kept as waypoints so that an off-route recalculation still goes through them.
      const waypoints = stops.length
        ? [...target.stops, destination].map((p, i) => ({
            id: `trip-${Date.now()}-${i}`,
            type: i === target.stops.length ? ("destination" as const) : ("poi" as const),
            name: p.label,
            lat: p.lat,
            lon: p.lng,
          }))
        : [];
      usePlacesStore.getState().addRecent(destination);
      const state = buildRouteState(destination, result, hazards, waypoints);
      // Immediate start only makes sense from where the phone is, on wheels.
      if (loadTripSettings().startNow && !target.fromLabel && result.profile !== "foot") {
        startNavigationTo(destination, result, { waypoints, avoidTolls });
      } else {
        setRoute({ ...state, avoidTolls });
      }
      setQuery("");
      toast.success(t("route.computed"), {
        description: t("route.computedDesc", {
          km: (state.distanceM / 1000).toFixed(1),
          n: state.hazardIds.length,
        }),
      });
      onClose();
    } catch {
      toast.error(t("route.serviceUnavailable"));
    } finally {
      setComputing(false);
    }
  }

  function cancelRoute() {
    setRoute(null);
    toast(t("route.cancelled"));
  }

  const routeHazards = route
    ? hazards
        .filter((h) => route.hazardIds.includes(h.id))
        .map((h) => {
          const start = route.coords[0];
          return {
            id: h.id,
            label: hazardLabel(h.type),
            fromStart: haversine(start[0], start[1], h.latitude, h.longitude),
          };
        })
        .sort((a, b) => a.fromStart - b.fromStart)
    : [];

  return (
    <div className="absolute inset-0 z-[850] flex items-start justify-center overflow-y-auto bg-white/95 p-4 backdrop-blur">
      <div className="w-full max-w-lg space-y-4 pb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Navigation className="h-4 w-4" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{intent?.type === "set" ? t(`trip.set_${intent.slot}`) : t("route.planner")}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={t("common.close")}>
            <X className="h-5 w-5" />
          </Button>
        </div>

        {route ? (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500">{t("route.destination")}</div>
              <div className="mt-1 text-sm font-medium text-slate-900">{route.destination.label}</div>
            </div>
            <div className="flex gap-4 text-sm text-slate-700">
              <span>{(route.distanceM / 1000).toFixed(1)} km</span>
              <span>{Math.round(route.durationS / 60)} {t("common.min")}</span>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-violet-50 p-3 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#6d28d9]" />
              <div>
                <div className="font-semibold text-slate-900">
                  {t("route.hazardsOnRoute", { n: route.hazardIds.length })}
                </div>
                {routeHazards.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-slate-600">
                    {routeHazards.slice(0, 8).map((h) => (
                      <li key={h.id} className="flex justify-between gap-2">
                        <span>{h.label}</span>
                        <span className="tabular-nums text-slate-500">
                          {t("route.at", { distance: formatDistance(h.fromStart) })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <Button variant="secondary" className="w-full h-11" onClick={cancelRoute}>
              {t("route.cancelRoute")}
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setMode("search")}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition ${
                  mode === "search" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                <Search className="h-4 w-4" /> {t("route.preciseTab")}
              </button>
              <button
                onClick={() => setMode("generate")}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-medium transition ${
                  mode === "generate" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                }`}
              >
                <Sparkles className="h-4 w-4" /> {t("route.generateTab")}
              </button>
            </div>

            {pick ? (
              <RouteChoice
                {...pick}
                onStops={(stops) => setPick({ ...pick, stops })}
                onFrom={(p) => setPick({ ...pick, from: [p.lat, p.lng], fromLabel: p.label })}
                onSwap={() =>
                  setPick({
                    from: pick.to,
                    fromLabel: pick.label,
                    to: pick.from,
                    label: pick.fromLabel ?? t("trip.myPosition"),
                    stops: [...pick.stops].reverse(),
                  })
                }
                onPick={(option, avoid) => void computeRoute(pick, option, avoid)}
                onUnavailable={() => void computeRoute(pick)}
              />
            ) : mode === "search" ? (
              <>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                      e.preventDefault();
                      e.currentTarget.blur(); // closes the phone keyboard
                      submitSearch();
                    }}
                    enterKeyHint="search"
                    placeholder={t("route.searchPlaceholder")}
                    className="h-12 pl-10"
                  />
                  {(searching || computing) && (
                    <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-400" />
                  )}
                </div>
                {results.length > 0 && (
                  <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {results.map((r) => (
                      <li key={r.place_id}>
                        <button
                          onClick={() => selectDestination(r)}
                          disabled={computing}
                          className="w-full px-4 py-3 text-left text-sm text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                          {r.display_name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {query.trim().length < 3 && (favorites.length > 0 || recents.length > 0) && (
                  <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {[
                      ...favorites.map((p) => ({ p, mark: "fav" })),
                      ...recents
                        .filter((r) => !favorites.some((f) => f.label === r.label))
                        .map((p) => ({ p, mark: "recent" })),
                    ].map(({ p, mark }) => (
                      <li key={mark + p.label}>
                        <button
                          onClick={() =>
                            selectDestination({ place_id: p.label, lat: String(p.lat), lon: String(p.lng), display_name: p.label })
                          }
                          className="flex w-full gap-2 px-4 py-3 text-left text-sm text-slate-800"
                        >
                          {mark === "fav" ? <Star className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> : <Clock className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />}
                          <span className="min-w-0 flex-1 truncate">{p.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {noMatch && !searching && (
                  <p className="text-xs text-slate-500">{t("route.noAddress")}</p>
                )}
                {!position && intent?.type !== "set" && (
                  <p className="text-xs text-slate-500">{t("route.gpsRequired")}</p>
                )}
              </>
            ) : (
              <RouteGenerator onDone={onClose} />
            )}
          </>
        )}
      </div>
    </div>
  );
}
