import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Camera, Siren, Construction, TriangleAlert, Turtle, Radar, CircleDot, Droplet, PawPrint, AlertOctagon, Ban, HardHat, CloudRain, MapPinOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { insertHazard } from "@/lib/submit-hazard";
import { saveGuestHazard } from "@/lib/guest-hazards";
import { useVigla } from "@/lib/vigla-store";
import { hazardLabel } from "@/lib/i18n-helpers";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { enqueueHazard } from "@/lib/offline-hazard-queue";
import { MOTO_HAZARD_TYPES, type HazardType, type ReportDirection } from "@/types/vigla";

const BASE_OPTIONS: {
  type: HazardType;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}[] = [
  { type: "radar_fixe", icon: Camera, color: "bg-danger" },
  { type: "radar_mobile", icon: Radar, color: "bg-violet-500" },
  { type: "accident", icon: Siren, color: "bg-red-500" },
  { type: "travaux", icon: Construction, color: "bg-amber-500" },
  { type: "obstacle", icon: TriangleAlert, color: "bg-yellow-500" },
  { type: "ralentissement", icon: Turtle, color: "bg-info" },
  { type: "route_fermee", icon: Ban, color: "bg-red-800" },
  { type: "patrouilleur", icon: HardHat, color: "bg-yellow-600" },
  { type: "meteo", icon: CloudRain, color: "bg-sky-700" },
  { type: "erreur_carte", icon: MapPinOff, color: "bg-slate-500" },
];

const MOTO_OPTIONS: {
  type: HazardType;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}[] = [
  { type: "gravillons", icon: CircleDot, color: "bg-yellow-700" },
  { type: "chute_huile", icon: Droplet, color: "bg-indigo-600" },
  { type: "animal_sauvage", icon: PawPrint, color: "bg-green-600" },
  { type: "chaussee_deformee", icon: AlertOctagon, color: "bg-red-700" },
];

export function ReportGrid({ onReported }: { onReported?: () => void }) {
  const { t } = useTranslation();
  const position = useVigla((s) => s.position);
  const online = useVigla((s) => s.online);
  const motoMode = useVigla((s) => s.preferences.moto_mode);
  const [pending, setPending] = useState<HazardType | null>(null);
  const [selected, setSelected] = useState<HazardType | null>(null);
  const [direction, setDirection] = useState<ReportDirection>("same");
  const options = motoMode ? [...BASE_OPTIONS, ...MOTO_OPTIONS] : BASE_OPTIONS;
  void MOTO_HAZARD_TYPES;

  async function report(type: HazardType) {
    if (!position) {
      toast.error(t("hazard.report.gpsUnavailable"));
      return;
    }
    setPending(type);
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) {
      try {
        saveGuestHazard(type, position.lat, position.lng, direction);
        toast.success("Signalement enregistré sur cet appareil", { description: hazardLabel(type) });
        onReported?.();
      } catch {
        toast.error("Impossible d’enregistrer le signalement sur cet appareil.");
      }
      setPending(null);
      return;
    }

    const input = {
      type,
      latitude: position.lat,
      longitude: position.lng,
      reported_by: uid,
      direction,
      heading: position.heading,
    };
    const queue = () => {
      enqueueHazard(input);
      setPending(null);
      toast.success(t("hazard.report.queued"), { description: hazardLabel(type) });
      onReported?.();
    };

    // Offline: queue for later sync + optimistic local render.
    if (!online || (typeof navigator !== "undefined" && !navigator.onLine)) return queue();

    const { error, unknownType } = await insertHazard(input);
    if (unknownType) {
      setPending(null);
      toast.error(t("hazard.report.notYet"));
      return;
    }
    // Network failed unexpectedly — fall back to queue instead of losing the report.
    if (error) return queue();
    setPending(null);
    toast.success(t("hazard.report.sent"), {
      description: hazardLabel(type),
    });
    onReported?.();
  }

  return (
    <div className="grid grid-cols-2 gap-3 p-4">
      <div className="col-span-2 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["same", "opposite"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            onClick={() => setDirection(d)}
            className={`h-11 rounded-lg text-sm font-semibold ${direction === d ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {t(`hazard.report.direction_${d}`)}
          </button>
        ))}
      </div>
      {options.map(({ type, icon: Icon, color }) => (
        <button
          key={type}
          onClick={() => setSelected(type)}
          disabled={pending !== null}
          className="group flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl bg-card p-4 ring-1 ring-border transition active:scale-95 disabled:opacity-50"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-full ${color} text-white shadow-lg ${
              pending === type ? "animate-pulse" : ""
            }`}
          >
            <Icon className="h-6 w-6" />
          </span>
          <span className="text-sm font-medium text-foreground">{hazardLabel(type)}</span>
        </button>
      ))}
      <AlertDialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <AlertDialogContent className="z-[1300]">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {selected && t("hazard.report.confirmTitle", { type: hazardLabel(selected) })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("hazard.report.confirmText")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-14 text-base">{t("hazard.report.cancel")}</AlertDialogCancel>
            <AlertDialogAction className="h-14 text-base" onClick={() => selected && report(selected)}>
              {t("hazard.report.send")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
