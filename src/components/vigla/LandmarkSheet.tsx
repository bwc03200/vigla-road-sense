import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { X, Camera, Images, BellRing } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useParkedStore } from "@/lib/parked-store";
import { shrinkPhoto } from "@/lib/shrink-photo";

/** Calendar entry: the phone then reminds even if VIGLA is closed. */
function calendarUrl(hours: number, title: string) {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const start = Date.now() + hours * 3_600_000;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${stamp(start)}/${stamp(start + 900_000)}`;
}

/** Level, zone, note and photo of the parking place. */
export function LandmarkSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const spot = useParkedStore((s) => s.spot);
  const [level, setLevel] = useState(spot?.level ?? "");
  const [zone, setZone] = useState(spot?.zone ?? "");
  const [note, setNote] = useState(spot?.note ?? "");
  const [photo, setPhoto] = useState(spot?.photo);

  async function pickPhoto(file?: File) {
    if (!file) return;
    try {
      setPhoto(await shrinkPhoto(file));
    } catch {
      toast.error(t("trip.photoFailed"));
    }
  }

  function save() {
    try {
      useParkedStore.getState().describe({ level, zone, note, photo });
      toast.success(t("trip.landmarkSaved"));
      onClose();
    } catch {
      toast.error(t("trip.photoFailed"));
    }
  }

  const photoButton =
    "flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-semibold text-[#6d28d9]";

  return (
    <div className="absolute inset-x-0 bottom-0 z-[900] max-h-[85%] space-y-3 overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-slate-900">{t("trip.landmark")}</h2>
        <button type="button" onClick={onClose} aria-label={t("common.close")}>
          <X className="h-5 w-5 text-slate-500" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 text-xs text-slate-500">
        <label>
          {t("trip.level")}
          <Input value={level} placeholder="-2" onChange={(e) => setLevel(e.target.value)} />
        </label>
        <label>
          {t("trip.zone")}
          <Input value={zone} placeholder="C14" onChange={(e) => setZone(e.target.value)} />
        </label>
      </div>
      <label className="block text-xs text-slate-500">
        {t("trip.note")}
        <Input value={note} placeholder={t("trip.noteHint")} onChange={(e) => setNote(e.target.value)} />
      </label>
      {photo && <img src={photo} alt={t("trip.photo")} className="max-h-48 w-full rounded-xl object-cover" />}
      <div className="flex gap-2">
        <label className={photoButton}>
          <Camera className="h-4 w-4" /> {t("trip.photo")}
          <input type="file" accept="image/*" capture="environment" className="sr-only"
            onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        </label>
        <label className={photoButton}>
          <Images className="h-4 w-4" /> {t("trip.gallery")}
          <input type="file" accept="image/*" className="sr-only"
            onChange={(e) => void pickPhoto(e.target.files?.[0])} />
        </label>
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-700">
        <BellRing className="h-4 w-4 text-[#6d28d9]" />
        <span className="flex-1">{t("trip.remindMe")}</span>
        {[1, 2, 4].map((h) => (
          <a key={h} href={calendarUrl(h, t("trip.remindTitle"))} target="_blank" rel="noopener noreferrer"
            className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold">
            {h} h
          </a>
        ))}
      </div>
      <button type="button" onClick={save}
        className="h-12 w-full rounded-xl bg-primary text-base font-bold text-primary-foreground">
        {t("trip.saveLandmark")}
      </button>
    </div>
  );
}
