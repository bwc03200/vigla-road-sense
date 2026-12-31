import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { CursorPicker } from "@/components/vigla/CursorPicker";
import { loadTripSettings, saveTripSettings } from "@/lib/trip-costs";
import type { Cursor } from "@/lib/cursors";

/** Quick change from the map: pick a cursor and the panel closes. */
export function CursorSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const choose = (cursor: Cursor) => {
    saveTripSettings({ ...loadTripSettings(), cursor });
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[3000] flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("trip.cursor")}
        className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="font-semibold text-slate-900">{t("trip.cursor")}</div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600">
            {t("trip.cursorClose")}
          </button>
        </div>
        <CursorPicker value={loadTripSettings().cursor} onChange={choose} />
      </div>
    </div>,
    document.body,
  );
}
