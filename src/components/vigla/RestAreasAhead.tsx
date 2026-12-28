import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Fuel, Toilet, Trees, UtensilsCrossed } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { formatDistance, polylineLength } from "@/lib/geo";
import { getRestAreas } from "@/lib/rest-areas.functions";
import { areasOnRoute, sampleRoute } from "@/lib/rest-areas";
import type { RestArea } from "@/lib/rest-areas.server";

/** The next service and rest areas on the active route, with time to reach them. */
export function RestAreasAhead({ className }: { className: string }) {
  const { t } = useTranslation();
  const coords = useVigla((s) => s.route?.coords ?? null);
  const total = useVigla((s) => s.route?.distanceM ?? 0);
  const duration = useVigla((s) => s.route?.durationS ?? 0);
  const foot = useVigla((s) => s.route?.profile === "foot");
  const remaining = useVigla((s) =>
    s.navigation ? Math.round(s.navigation.distanceRemainingM / 100) * 100 : 0,
  );
  const [areas, setAreas] = useState<RestArea[]>([]);

  useEffect(() => {
    setAreas([]);
    if (!coords || coords.length < 2 || foot) return;
    let cancelled = false;
    getRestAreas({ data: { points: sampleRoute(coords) } })
      .then((res) => !cancelled && res.ok && setAreas(res.areas))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [coords, foot]);

  const matched = useMemo(() => (coords ? areasOnRoute(coords, areas) : []), [coords, areas]);
  if (!coords || matched.length === 0 || total <= 0) return null;

  const traveled = Math.max(0, polylineLength(coords) - remaining);
  const next = matched.filter((a) => a.alongM - traveled > 100).slice(0, 3);
  if (next.length === 0) return null;

  return (
    <ul
      aria-label={t("navAhead.areas")}
      className={`pointer-events-none absolute z-[640] flex gap-2 ${className}`}
    >
      {next.map((a) => {
        const d = a.alongM - traveled;
        const Icon = a.kind === "services" ? Fuel : Trees;
        const name = t(a.kind === "services" ? "navAhead.services" : "navAhead.rest");
        return (
          <li
            key={a.id}
            aria-label={name}
            className="flex w-[68px] flex-col items-center rounded-2xl bg-slate-900/90 px-1 py-2 text-white shadow-lg"
          >
            <Icon className="h-4 w-4 text-violet-300" aria-hidden />
            <span className="mt-1 text-sm font-bold tabular-nums">{formatDistance(d)}</span>
            <span className="text-[10px] tabular-nums text-white/60">
              {Math.max(1, Math.round((d / total) * duration / 60))} {t("common.min")}
            </span>
            {(a.fuel || a.food || a.toilets) && (
              <span className="mt-1 flex gap-1 text-white/70">
                {a.fuel && <Fuel className="h-3 w-3" aria-label={t("navAhead.fuel")} />}
                {a.food && <UtensilsCrossed className="h-3 w-3" aria-label={t("navAhead.food")} />}
                {a.toilets && <Toilet className="h-3 w-3" aria-label={t("navAhead.toilets")} />}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
