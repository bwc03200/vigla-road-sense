import { useTranslation } from "react-i18next";
import { Bell, Bike, ChevronRight, History, Map, Navigation2, ShieldAlert, User } from "lucide-react";
import { ViglaLogo } from "@/components/vigla/ViglaLogo";
import type { SettingsPage } from "@/components/vigla/SettingsScreen";

export type ProfilePage = SettingsPage | "safety" | "trips";

const PAGES: { id: ProfilePage; icon: typeof Bell }[] = [
  { id: "vehicle", icon: Bike },
  { id: "cursor", icon: Navigation2 },
  { id: "display", icon: Map },
  { id: "alerts", icon: Bell },
  { id: "safety", icon: ShieldAlert },
  { id: "trips", icon: History },
  { id: "account", icon: User },
];

/** The single entry point to every setting: one row per subject. */
export function ProfileMenu({ email, onOpen }: { email: string; onOpen: (p: ProfilePage) => void }) {
  const { t } = useTranslation();
  return (
    <div className="p-3 pb-8">
      <div className="mb-3 flex items-center gap-3 px-1">
        <ViglaLogo />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-foreground">{email}</div>
          <div className="text-xs text-muted-foreground">{t("profile.account")}</div>
        </div>
      </div>
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {PAGES.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-label={t(`profile.menu.${id}`)}
            onClick={() => onOpen(id)}
            className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
          >
            <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900">{t(`profile.menu.${id}`)}</span>
              <span className="block text-xs text-slate-500">{t(`profile.menu.${id}Desc`)}</span>
            </span>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-slate-400" />
          </button>
        ))}
      </div>
    </div>
  );
}
