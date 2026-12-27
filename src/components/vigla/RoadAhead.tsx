import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { CornerUpRight, TrafficCone, TriangleAlert, Camera, Flag } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { useFootModeStore } from "@/lib/foot-mode-store";
import { matchAlongRoute } from "@/lib/route-index";
import { loadTripSettings } from "@/lib/trip-costs";
import { formatDistance } from "@/lib/geo";
import { useTrafficJams } from "@/hooks/useTrafficJams";

/** Length of road shown on the strip. */
const WINDOW_M = 2000;

/** Strip of what comes next: turn, lights, reports, vigilance zones, arrival. */
export function RoadAhead() {
  const { t } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const signals = useVigla((s) => s.trafficSignals);
  const radars = useVigla((s) => s.officialRadars);
  const hazards = useVigla((s) => s.hazards);
  const moto = useVigla((s) => s.preferences.moto_mode);
  const foot = useFootModeStore((s) => s.isFootMode);
  const active = !!navigation && !navigation.arrived && !foot;

  const jams = useTrafficJams(active);

  // Break reminder, every N hours of riding.
  const reminded = useRef(0);
  const startedAt = navigation?.startedAt;
  useEffect(() => {
    reminded.current = 0;
    if (!active || !startedAt) return;
    const check = () => {
      const every = loadTripSettings().pauseEveryH;
      if (!every) return;
      const n = Math.floor((Date.now() - new Date(startedAt).getTime()) / (every * 3_600_000));
      if (n > reminded.current) {
        reminded.current = n;
        toast.info(t("trip.pauseNow"), { duration: 10_000 });
      }
    };
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [active, startedAt, t]);

  // The line refreshes with the GPS; no need to re-project on every render.
  const coords = navigation?.remainingCoords;
  const events = useMemo(() => {
    if (!active || !coords) return [];
    const list = [
      ...matchAlongRoute(coords, signals, 25).map((m) => ({ at: m.alongM, Icon: TrafficCone })),
      ...matchAlongRoute(coords, radars, 60).map((m) => ({ at: m.alongM, Icon: Camera })),
      ...matchAlongRoute(coords, hazards, 60).map((m) => ({ at: m.alongM, Icon: TriangleAlert })),
    ];
    return list.filter((e) => e.at > 0 && e.at <= WINDOW_M);
  }, [active, coords, signals, radars, hazards]);

  // First point of a jam ahead; countdown at the trip's average pace.
  const jam = useMemo(() => {
    if (!active || !coords) return null;
    return matchAlongRoute(coords, jams, 30)
      .filter((m) => m.alongM > 0)
      .sort((a, b) => a.alongM - b.alongM)[0];
  }, [active, coords, jams]);

  if (!active || !navigation) return null;
  const pace = navigation.distanceRemainingM / Math.max(1, navigation.durationRemainingS);
  const jamS = jam ? Math.round(jam.alongM / Math.max(1, pace)) : 0;
  const turn = navigation.distanceToNextManeuverM;
  const left = navigation.distanceRemainingM;
  const all = [...events];
  if (turn > 0 && turn <= WINDOW_M && left - turn > 100) all.push({ at: turn, Icon: CornerUpRight });
  if (left <= WINDOW_M) all.push({ at: left, Icon: Flag });
  const next = all.length ? Math.min(...all.map((e) => e.at)) : null;

  return (
    <div
      className={`pointer-events-none absolute left-3 right-16 z-[650] rounded-2xl bg-[#1f1438] px-3 py-2 text-white shadow-lg ${moto ? "bottom-36" : "bottom-4"}`}
      aria-label={t("trip.ahead")}
    >
      {jam && (
        <div className="mb-1 rounded-lg bg-red-600 px-2 py-1 text-center text-sm font-bold">
          {t("trip.jamIn", {
            time: jamS < 90 ? `${jamS} s` : `${Math.round(jamS / 60)} min`,
          })}
          {jam.item.delayS >= 60 ? ` · +${Math.round(jam.item.delayS / 60)} min` : ""}
        </div>
      )}
      <div className="flex justify-between text-[11px] font-semibold text-[#cbbdf0]">
        <span>{t("trip.ahead")}</span>
        <span>{next != null ? formatDistance(next) : t("trip.clear")}</span>
      </div>
      <div className="relative mt-1 h-6">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-[#4a3478]" />
        <div className="absolute left-0 top-1/2 h-3 w-3 -translate-y-1/2 rounded-full bg-[#b794ff]" />
        {all.map(({ at, Icon }, i) => (
          <span
            key={i}
            className="absolute top-0 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full bg-white text-[#6d28d9]"
            style={{ left: `${8 + (at / WINDOW_M) * 88}%` }}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
        ))}
      </div>
    </div>
  );
}
