import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { User } from "@supabase/supabase-js";
import { toast, Toaster } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { GUEST_USER_ID, SHOW_AUTH_SCREEN, isGuestUser } from "@/lib/access-mode";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useHazards } from "@/hooks/useHazards";
import { useOfficialRadars } from "@/hooks/useOfficialRadars";
import { useAlerts } from "@/hooks/useAlerts";
import { useTripTracker } from "@/hooks/useTripTracker";
import { useTripRecorder } from "@/hooks/useTripRecorder";
import { useCrashDetection } from "@/hooks/useCrashDetection";
import { useEmergencyContacts } from "@/hooks/useEmergencyContacts";
import { useConvoy } from "@/hooks/useConvoy";
import { useRoadbooks } from "@/hooks/useRoadbooks";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { useOfflineHazardSync } from "@/hooks/useOfflineHazardSync";
import { useServiceWorker } from "@/hooks/useServiceWorker";
import { usePersistActiveNavigation, useResumePrompt } from "@/hooks/useNavigationResume";
import { useVigla } from "@/lib/vigla-store";
import { useBelgiumDetection } from "@/hooks/useBelgiumDetection";
import { initRouteStoreBridge } from "@/hooks/useRouteStore";

import { installGlobalErrorLogging, setLoggerUser } from "@/lib/logger";
import { MapView } from "@/components/vigla/MapView";
import { HazardFilters } from "@/components/vigla/HazardFilters";

import { TopBar } from "@/components/vigla/TopBar";
import { ReportGrid } from "@/components/vigla/ReportGrid";
import { OfflineBadge } from "@/components/vigla/OfflineBadge";
import { InstallBanner } from "@/components/vigla/InstallPWA";
import { DemoAlertModal } from "@/components/vigla/DemoAlertModal";

import { BottomTabs, type Tab } from "@/components/vigla/BottomTabs";
import { RoutePlanner } from "@/components/vigla/RoutePlanner";
import { usePlacesStore } from "@/lib/places-store";
import { Shortcuts } from "@/components/vigla/Shortcuts";
import { FuelAhead } from "@/components/vigla/FuelAhead";
import { RoadAhead } from "@/components/vigla/RoadAhead";
import { RestAhead } from "@/components/vigla/RestAhead";
import { TripTools } from "@/components/vigla/TripTools";
import { ArrivalParking } from "@/components/vigla/ArrivalParking";
import { NavigationOverlay, StartTripBar } from "@/components/vigla/NavigationOverlay";
import { NavigationErrorBoundary } from "@/components/vigla/NavigationErrorBoundary";
import { CrashAlertOverlay } from "@/components/vigla/CrashAlertOverlay";
import { AutoProtectBanner, ProtectionBadge } from "@/components/vigla/AutoProtectBanner";
import { ConvoyPanel } from "@/components/vigla/ConvoyPanel";
import { ConvoyReactionBar, ConvoyMessageBubbles } from "@/components/vigla/ConvoyReactionBar";
import { EmergencyContactsScreen } from "@/components/vigla/EmergencyContactsScreen";
import { RoadbookList } from "@/components/vigla/RoadbookList";
import { HistoryList } from "@/components/vigla/HistoryList";
import { TripHistoryList } from "@/components/vigla/TripHistoryList";
import { SettingsScreen } from "@/components/vigla/SettingsScreen";
import { PageNavigation } from "@/components/vigla/PageNavigation";
import { usePreferences } from "@/hooks/usePreferences";
import { Button } from "@/components/ui/button";
import { AlertTriangle, LogOut, Navigation, Settings as SettingsIcon, X } from "lucide-react";
import { ViglaLogo, ViglaSplash } from "@/components/vigla/ViglaLogo";
import { formatDistance } from "@/lib/geo";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "VIGLA — Alertes routières temps réel" },
      {
        name: "description",
        content:
          "VIGLA — application communautaire d'alerte de zones de danger routières  ( compatible Moto): radars, accidents, travaux. Temps réel, mobile et tableau de bord.",
      },
      { property: "og:title", content: "VIGLA — Alertes routières temps réel" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      {
        property: "og:description",
        content: "VIGLA — application communautaire d'alerte de zones de danger routières  ( compatible Moto): radars, accidents, travaux. Temps réel, mobile et tableau de bord.",
      },
    ],
  }),
  component: Index,
});

const TOAST_TOP_OFFSET = "calc(var(--vigla-inset-top, 4.75rem) + 0.5rem)";

function Index() {
  const { t } = useTranslation();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (mounted) setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (SHOW_AUTH_SCREEN && user === null) navigate({ to: "/auth" });
  }, [user, navigate]);

  if (SHOW_AUTH_SCREEN && user === undefined) {
    return <ViglaSplash />;
  }
  if (SHOW_AUTH_SCREEN && !user) return null;

  return <ViglaApp userId={user?.id ?? GUEST_USER_ID} email={user?.email ?? ""} />;
}

function ViglaApp({ userId, email }: { userId: string; email: string }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("map");
  const [showRoute, setShowRoute] = useState(false);
  const [dismissedGeoError, setDismissedGeoError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  function selectTab(next: Tab) {
    setShowSettings(false);
    setShowRoute(false);
    setTab(next);
  }
  const pageTitle = showSettings ? t("settings.title") : tab === "report" ? t("hazard.report.title")
    : tab === "roadbooks" ? t("roadbooks.title") : tab === "history" ? t("tripHistory.title")
    : tab === "convoy" ? t("convoy.title") : t("tabs.profile");
  useEffect(() => {
    installGlobalErrorLogging();
    setLoggerUser(isGuestUser(userId) ? null : userId);
    return () => setLoggerUser(null);
  }, [userId]);
  useEffect(() => {
    initRouteStoreBridge();
  }, []);

  useGeolocation();
  useBelgiumDetection();
  useServiceWorker();
  useOnlineStatus();
  useOfflineHazardSync();
  useHazards();
  useOfficialRadars();
  useEmergencyContacts(userId);
  usePreferences(userId);
  useRoadbooks(userId);
  useConvoy(userId);
  const tracker = useTripTracker(userId);
  useTripRecorder(userId);

  const patchNavigation = useVigla((s) => s.patchNavigation);
  useAlerts((label, distance) => {
    tracker.incrementAlerts();
    const nav = useVigla.getState().navigation;
    if (nav) patchNavigation({ alertsReceived: nav.alertsReceived + 1 });
    toast(`⚠️ ${label}`, { description: t("map.in", { distance: formatDistance(distance) }), duration: 5000 });
  });
  const geoError = useVigla((s) => s.geoError);
  const route = useVigla((s) => s.route);
  const navigation = useVigla((s) => s.navigation);
  const convoy = useVigla((s) => s.convoy);
  const navActive = !!navigation && !navigation.arrived;

  useCrashDetection(navActive);
  useWakeLock(navActive);
  usePersistActiveNavigation();
  const resumePrompt = useResumePrompt();
  // L'itinéraire est restauré au démarrage : on propose quand même la reprise
  // tant qu'il mène à la même destination que le trajet interrompu.
  const resumeDest = resumePrompt.candidate?.route.destination;
  const showResume =
    !!resumeDest &&
    !navActive &&
    (!route || (route.destination.lat === resumeDest.lat && route.destination.lng === resumeDest.lng));

  return (
    <div className="relative min-h-[100dvh] bg-background">
      <DemoAlertModal />
      {/* Toasts open BELOW the top bar / instruction card, never on top of it. */}
      <Toaster
        position="top-center"
        theme="light"
        richColors
        closeButton
        offset={{ top: TOAST_TOP_OFFSET }}
        mobileOffset={{ top: TOAST_TOP_OFFSET }}
      />
      <CrashAlertOverlay />
      <main className="fixed inset-x-0 top-0 bottom-16" style={{ height: "calc(100dvh - 4rem)" }}>
        <h1 className="sr-only">VIGLA</h1>

        <div hidden={tab !== "map" || showSettings} className={tab === "map" && !showSettings ? "h-full vigla-map-return" : "h-full"}>
          <MapTabContainer>
            <MapView />
            <TopBar />
            <HazardFilters />

            <ProtectionBadge />
            <OfflineBadge />
            <InstallBanner />

            <AutoProtectBanner />
            <ConvoyMessageBubbles />
            {!route && !navActive && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 z-[600] flex justify-center px-4">
                <button
                  onClick={() => setShowRoute(true)}
                  className="pointer-events-auto flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_8px_24px_rgba(255,107,53,0.35)]"
                >
                  <Navigation className="h-4 w-4" />
                  {t("route.cta")}
                </button>
              </div>
            )}
            <NavigationErrorBoundary
              onReset={() => {
                useVigla.setState({ navigation: null, route: null });
              }}
            >
              {!showResume && <StartTripBar />}
              <NavigationOverlay onReport={() => selectTab("report")} onHistory={() => selectTab("history")} />
            </NavigationErrorBoundary>
            <ArrivalParking />
            <Shortcuts onOpen={() => setShowRoute(true)} />
            <RoadAhead />
            <FuelAhead />
            <RestAhead />
            <TripTools />
            {navActive && convoy && <ConvoyReactionBar userId={userId} />}
            {showRoute && <RoutePlanner onClose={() => {
              setShowRoute(false);
              usePlacesStore.getState().setIntent(null);
            }} />}
            {geoError && geoError !== dismissedGeoError && (
              <GeoErrorBanner code={geoError} onDismiss={() => setDismissedGeoError(geoError)} />
            )}
            {showResume && resumePrompt.candidate && (
              <ResumeBanner
                label={resumePrompt.candidate.route.destination.label}
                onResume={resumePrompt.resume}
                onDismiss={resumePrompt.dismiss}
              />
            )}
          </MapTabContainer>

        </div>

        {(tab !== "map" || showSettings) && (
          <PageNavigation key={showSettings ? "settings" : tab} title={pageTitle} onBack={() => selectTab("map")}>
          {showSettings ? (
            <SettingsScreen userId={userId} email={email} onBack={() => selectTab("map")} embedded />
          ) : <>
        {tab === "report" && (
          <div className="pt-6">
            <p className="px-4 text-sm text-muted-foreground">{t("hazard.report.subtitle")}</p>
            <ReportGrid onReported={() => selectTab("map")} />
          </div>
        )}
        {tab === "roadbooks" && (
          <div className="pt-6">
            <RoadbookList userId={userId} />
          </div>
        )}
        {tab === "history" && (
          <div className="pt-6">
            <TripHistoryList userId={userId} onReplayed={() => selectTab("map")} />
          </div>
        )}
        {tab === "convoy" && (
          <div className="pt-6">
            <ConvoyPanel userId={userId} />
          </div>
        )}
        {tab === "profile" && (
          <div>
            <div className="p-6 pb-2">
              <div className="mb-4 flex items-center gap-3">
                <ViglaLogo />
                <div>
                  <div className="text-sm font-semibold text-foreground">{email}</div>
                  <div className="text-xs text-muted-foreground">{t("profile.account")}</div>
                  <div className="text-xs text-muted-foreground">{t("brand.tagline")}</div>
                </div>
              </div>
              <Button
                variant="outline"
                className="mb-2 w-full h-11"
                onClick={() => setShowSettings(true)}
              >
                <SettingsIcon className="mr-2 h-4 w-4" />
                {t("profile.viewSettings")}
              </Button>
              <Button
                variant="secondary"
                className="w-full h-11"
                onClick={async () => { await supabase.auth.signOut(); }}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {t("profile.signOut")}
              </Button>
            </div>
            <EmergencyContactsScreen userId={userId} />
            <div>
              <div className="px-4 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("profile.tripHistory")}
              </div>
              <HistoryList />
            </div>
          </div>
        )}
          </>}
          </PageNavigation>
        )}
      </main>
      <BottomTabs value={tab} onChange={selectTab} />
    </div>
  );
}

function MapTabContainer({ children }: { children: React.ReactNode }) {
  const motoMode = useVigla((s) => s.preferences.moto_mode);
  const sillaxeActive = useVigla(s => s.preferences.moto_mode && !s.isFootMode && !!s.navigation && !s.navigation.arrived);
  const navActive = useVigla((s) => !!s.navigation && !s.navigation.arrived);
  return (
    <div className={`relative h-full w-full vigla-map-root${motoMode ? " vigla-moto-mode" : ""}${sillaxeActive ? " vigla-sillaxe-active" : ""}${navActive ? " vigla-nav-active" : ""}`}>
      {children}
    </div>
  );
}



function ResumeBanner({
  label, onResume, onDismiss,
}: { label: string; onResume: () => void; onDismiss: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-20 z-[700] flex justify-center px-4">
      <div className="pointer-events-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-4 shadow-[0_16px_40px_rgba(15,23,42,0.18)]">
        <div className="mb-3">
          <div className="text-xs uppercase tracking-widest text-slate-500">
            {t("navigation.resumeCaption")}
          </div>
          <div className="mt-1 truncate text-sm font-semibold text-slate-900">
            {t("navigation.resumeQuestion", { label })}
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" className="h-11 flex-1" onClick={onDismiss}>
            {t("navigation.resumeNo")}
          </Button>
          <Button className="h-11 flex-[2] bg-primary text-primary-foreground" onClick={onResume}>
            <Navigation className="mr-2 h-4 w-4" />
            {t("navigation.resumeYes")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function GeoErrorBanner({ code, onDismiss }: { code: string; onDismiss: () => void }) {
  const { t } = useTranslation();
  const setGeoError = useVigla((s) => s.setGeoError);
  const msg =
    code === "denied" ? t("geoError.denied")
    : code === "unsupported" ? t("geoError.unsupported")
    : t("geoError.unavailable");

  function retry() {
    setGeoError(null);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        () => window.location.reload(),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) setGeoError("denied");
          else setGeoError("unavailable");
        },
        { enableHighAccuracy: true },
      );
    }
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-20 z-[800] flex justify-center px-4">
      <div
        role="alert"
        className="pointer-events-auto w-full max-w-md rounded-2xl border border-border bg-card p-3 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("geoError.title")}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{msg}</p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={t("geoError.close")}
            className="-m-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <Button onClick={retry} className="mt-2 h-11 w-full">
          {t("common.retry")}
        </Button>
      </div>
    </div>
  );
}
