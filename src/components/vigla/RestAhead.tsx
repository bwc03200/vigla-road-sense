import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Trees } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { useFootModeStore } from "@/lib/foot-mode-store";
import { matchAlongRoute } from "@/lib/route-index";
import { getRestAreas } from "@/lib/rest-areas.functions";
import type { RestArea } from "@/lib/rest-areas.server";
import { formatDistance, haversine } from "@/lib/geo";

const LOOK_AHEAD_M = 40_000;
const SAMPLE_M = 1500;

/** Next rest or service area along the route. */
export function RestAhead() {
  const { t } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const moto = useVigla((s) => s.preferences.moto_mode);
  const foot = useFootModeStore((s) => s.isFootMode);
  const active = !!navigation && !navigation.arrived && !foot;
  const coords = navigation?.remainingCoords;
  const [areas, setAreas] = useState<RestArea[]>([]);
  const fetched = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!active || !coords?.length) return;
    const here = { lat: coords[0][0], lng: coords[0][1] };
    if (fetched.current && haversine(fetched.current.lat, fetched.current.lng, here.lat, here.lng) < 15_000) return;
    fetched.current = here;
    const line: [number, number][] = [coords[0]];
    let length = 0;
    let since = 0;
    for (let i = 1; i < coords.length && length < LOOK_AHEAD_M; i++) {
      const d = haversine(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
      length += d;
      since += d;
      if (since >= SAMPLE_M || i === coords.length - 1) {
        line.push(coords[i]);
        since = 0;
      }
    }
    void getRestAreas({ data: { line } })
      .then((r) => {
        if (r.ok) setAreas(r.areas);
      })
      .catch(() => {
        fetched.current = null;
      });
  }, [active, coords]);

  const next = useMemo(() => {
    if (!active || !coords) return null;
    return matchAlongRoute(coords, areas, 400)
      .filter((m) => m.alongM > 50 && m.alongM <= LOOK_AHEAD_M)
      .sort((a, b) => a.alongM - b.alongM)[0];
  }, [active, coords, areas]);

  if (!navigation || !next) return null;
  const pace = navigation.distanceRemainingM / Math.max(1, navigation.durationRemainingS);
  return (
    <div
      className={`vigla-collapsible pointer-events-none absolute z-[640] flex w-[84px] flex-col items-center rounded-2xl bg-[#1f1438] px-2 py-2 text-white shadow-lg ${moto ? "left-[6.5rem] top-80" : "left-3 top-[24.5rem]"}`}
      aria-label={t("trip.nextRest")}
    >
      <Trees className="h-5 w-5 text-[#b794ff]" />
      <span className="text-lg font-extrabold leading-tight tabular-nums">{formatDistance(next.alongM)}</span>
      <span className="text-[11px] text-[#cbbdf0]">{Math.max(1, Math.round(next.alongM / Math.max(1, pace) / 60))} min</span>
    </div>
  );
}
