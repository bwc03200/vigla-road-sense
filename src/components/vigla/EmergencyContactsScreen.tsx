import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2, Phone, Mail, ShieldAlert, Vibrate } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DestructiveConfirmDialog } from "@/components/ui/destructive-confirm-dialog";
import { useVigla } from "@/lib/vigla-store";
import { useEmergencyContacts } from "@/hooks/useEmergencyContacts";
import type { EmergencyContact } from "@/types/vigla";

export function NicknameField() {
  const { t } = useTranslation();
  const displayName = useVigla((s) => s.displayName);
  const setDisplayName = useVigla((s) => s.setDisplayName);
  return (
      <div>
        <label className="mb-1 block text-xs uppercase tracking-widest text-slate-500">
          {t("contacts.displayNameLabel")}
        </label>
        <Input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder={t("convoy.nicknamePlaceholder")}
          className="h-11"
        />
      </div>
  );
}

export function HapticsCard() {
  const { t } = useTranslation();
  const vibrationEnabled = useVigla((s) => s.vibrationEnabled);
  const setVibrationEnabled = useVigla((s) => s.setVibrationEnabled);
  return (
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <Vibrate className="mt-0.5 h-5 w-5 shrink-0 text-slate-700" />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-slate-900">{t("contacts.vibrations")}</div>
            <p className="mt-1 text-xs text-slate-600">{t("contacts.vibrationsDesc")}</p>
          </div>
          <button
            onClick={() => setVibrationEnabled(!vibrationEnabled)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${
              vibrationEnabled ? "bg-[#6d28d9]" : "bg-slate-300"
            }`}
            aria-label={t("contacts.toggleVibration")}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                vibrationEnabled ? "left-5" : "left-0.5"
              }`}
            />
          </button>
        </div>
      </div>
  );
}

export function EmergencyContactsScreen({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const contacts = useVigla((s) => s.emergencyContacts);
  const crashEnabled = useVigla((s) => s.crashDetectionEnabled);
  const setCrashEnabled = useVigla((s) => s.setCrashDetectionEnabled);
  const { add, remove } = useEmergencyContacts(userId);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [contactToDelete, setContactToDelete] = useState<EmergencyContact | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function submit() {
    if (!name.trim()) return;
    await add({ name: name.trim(), phone: phone.trim(), email: email.trim() });
    setName(""); setPhone(""); setEmail("");
  }

  async function confirmDelete() {
    if (!contactToDelete) return;
    setDeleting(true);
    try {
      await remove(contactToDelete.id);
      toast.success(t("contacts.deleted"));
      setContactToDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 p-4 pb-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#6d28d9]" />
          <div className="flex-1 text-sm">
            <div className="font-semibold text-slate-900">{t("contacts.crashDetection")}</div>
            <p className="mt-1 text-xs text-slate-600">{t("contacts.crashDetectionDesc")}</p>
          </div>
          <button
            onClick={() => setCrashEnabled(!crashEnabled)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${
              crashEnabled ? "bg-[#6d28d9]" : "bg-slate-300"
            }`}
            aria-label={t("contacts.toggleCrash")}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
                crashEnabled ? "left-5" : "left-0.5"
              }`}
            />
          </button>
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-900">{t("contacts.emergencyContacts")}</div>
          <div className="text-xs text-slate-500">{contacts.length}/3</div>
        </div>
        <div className="space-y-2">
          {contacts.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-[#6d28d9]">
                {c.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-slate-900">{c.name}</div>
                <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
                  {c.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {c.phone}
                    </span>
                  )}
                  {c.email && (
                    <span className="flex items-center gap-1 truncate">
                      <Mail className="h-3 w-3" /> {c.email}
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setContactToDelete(c)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-500"
                aria-label={t("common.delete")}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <DestructiveConfirmDialog
        open={contactToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setContactToDelete(null);
        }}
        title={contactToDelete ? t("contacts.deleteTitle", { name: contactToDelete.name }) : ""}
        description={t("contacts.deleteDesc")}
        confirmLabel={t("contacts.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        disabled={deleting}
        onConfirm={confirmDelete}
      />

      {contacts.length < 3 && (
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-sm font-semibold text-slate-900">{t("contacts.add")}</div>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("contacts.namePlaceholder")} className="h-11" />
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("contacts.phonePlaceholder")}
            className="h-11"
            type="tel"
          />
          <Input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t("contacts.emailPlaceholder")}
            className="h-11"
            type="email"
          />
          <Button onClick={submit} className="h-11 w-full" disabled={!name.trim() || (!phone.trim() && !email.trim())}>
            <Plus className="mr-2 h-4 w-4" />
            {t("contacts.addBtn")}
          </Button>
        </div>
      )}
    </div>
  );
}
