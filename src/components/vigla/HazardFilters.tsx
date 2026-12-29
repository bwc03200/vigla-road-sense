import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Filter, X, Camera, Radar, Siren, Construction, TriangleAlert, Turtle, Eye, EyeOff, CircleDot, Droplet, PawPrint, AlertOctagon, TrafficCone, Ban, HardHat, CloudRain, MapPinOff } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { HAZARD_FILTER_KEYS, type HazardFilterKey } from "@/types/vigla";

const ICONS: Record<HazardFilterKey, React.ComponentType<{ className?: string }>> = {
  radar_fixe: Camera,
  radar_mobile: Radar,
  accident: Siren,
  travaux: Construction,
  obstacle: TriangleAlert,
  ralentissement: Turtle,
  gravillons: CircleDot,
  chute_huile: Droplet,
  animal_sauvage: PawPrint,
  chaussee_deformee: AlertOctagon,
  route_fermee: Ban,
  patrouilleur: HardHat,
  meteo: CloudRain,
  erreur_carte: MapPinOff,
};

export function HazardFilters() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const filters = useVigla((s) => s.hazardFilters);
  const toggle = useVigla((s) => s.toggleHazardFilter);
  const setAll = useVigla((s) => s.setAllHazardFilters);
  const showSignals = useVigla((s) => s.showTrafficSignals);
  const toggleSignals = useVigla((s) => s.toggleTrafficSignals);

  const activeCount = HAZARD_FILTER_KEYS.filter((k) => filters[k]).length;
  const allOn = activeCount === HAZARD_FILTER_KEYS.length;
  const hasFilter = activeCount < HAZARD_FILTER_KEYS.length;

  return (
    <div className={`vigla-collapsible vigla-under-top pointer-events-none absolute left-3 top-20 ${open ? "z-[750]" : "z-[600]"} flex flex-col items-start gap-2`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={t("filters.button")}
        aria-expanded={open}
        aria-controls="vigla-hazard-filters-panel"
        className="vigla-map-btn pointer-events-auto relative flex h-11 w-11 items-center justify-center rounded-full shadow-[0_4px_12px_rgba(15,23,42,0.18)] transition active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d28d9] focus-visible:ring-offset-2"
      >
        <Filter className="h-5 w-5" aria-hidden="true" />
        {hasFilter && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#6d28d9] ring-2 ring-white"
          />
        )}
      </button>

      {open && (
        <div
          id="vigla-hazard-filters-panel"
          role="group"
          aria-label={t("filters.groupLabel")}
          className="pointer-events-auto max-h-[calc(100dvh-16rem)] max-w-[calc(100vw-96px)] overflow-y-auto overscroll-contain rounded-2xl bg-white p-2 shadow-[0_8px_24px_rgba(15,23,42,0.15)] ring-1 ring-slate-200"
        >
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
              {t("filters.title")}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("common.close")}
              className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d28d9]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="mb-2 px-1">
            <button
              type="button"
              onClick={() => setAll(!allOn)}
              aria-pressed={allOn}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d28d9]"
            >
              {allOn ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("filters.hideAll")}
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("filters.showAll")}
                </>
              )}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HAZARD_FILTER_KEYS.map((k) => {
              const Icon = ICONS[k];
              return (
                <FilterChip
                  key={k}
                  label={t(`filters.keys.${k}`)}
                  icon={<Icon className="h-3.5 w-3.5" />}
                  active={filters[k]}
                  onClick={() => toggle(k)}
                />
              );
            })}
            <FilterChip
              label={t("trafficSignals.filter")}
              icon={<TrafficCone className="h-3.5 w-3.5" />}
              active={showSignals}
              onClick={toggleSignals}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d28d9] focus-visible:ring-offset-1 ${
        active
          ? "border-[#6d28d9] bg-[#6d28d9] text-white shadow-sm"
          : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
      }`}
    >
      <span aria-hidden="true" className="flex items-center">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}
