import { useTranslation } from "react-i18next";
import { Home, Briefcase, Pencil } from "lucide-react";
import { usePlacesStore, type Slot } from "@/lib/places-store";
import { useVigla } from "@/lib/vigla-store";

export function Shortcuts({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  const route = useVigla((s) => s.route);
  const navigating = useVigla((s) => !!s.navigation && !s.navigation.arrived);
  const home = usePlacesStore((s) => s.home);
  const work = usePlacesStore((s) => s.work);
  const setIntent = usePlacesStore((s) => s.setIntent);
  if (route || navigating) return null;

  const items = [
    { slot: "home" as Slot, place: home, Icon: Home },
    { slot: "work" as Slot, place: work, Icon: Briefcase },
  ];
  return (
    <div className="absolute bottom-[4.5rem] left-3 right-16 z-[600] flex gap-2">
      {items.map(({ slot, place, Icon }) => (
        <div key={slot} className="flex min-w-0 flex-1 items-center rounded-full bg-white shadow-lg">
          <button
            type="button"
            onClick={() => {
              setIntent(place ? { type: "go", place } : { type: "set", slot });
              onOpen();
            }}
            className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left"
          >
            <Icon className="h-4 w-4 shrink-0 text-[#6d28d9]" />
            <span className="min-w-0">
              <span className="block text-xs font-bold text-slate-900">{t(`trip.${slot}`)}</span>
              <span className="block truncate text-[11px] text-slate-500">
                {place ? place.label : t("trip.define")}
              </span>
            </span>
          </button>
          {place && (
            <button
              type="button"
              aria-label={t("trip.define")}
              className="p-2"
              onClick={() => {
                setIntent({ type: "set", slot });
                onOpen();
              }}
            >
              <Pencil className="h-3 w-3 text-slate-400" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
