import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchAddresses, type AddressResult } from "@/lib/address-search";
import type { Place } from "@/lib/places-store";
import { useVigla } from "@/lib/vigla-store";

/** Compact address search, for the departure point and stops along the way. */
export function AddressField({ placeholder, onPick }: { placeholder: string; onPick: (p: Place) => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<AddressResult[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(true);
      try {
        const near = useVigla.getState().position;
        const found = await searchAddresses(query.trim(), near, ctrl.signal);
        setResults(found);
        if (!found.length) toast(t("route.noAddress"));
      } catch {
        if (!ctrl.signal.aborted) toast.error(t("route.serviceUnavailable"));
      } finally {
        setBusy(false);
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, t]);

  return (
    <div>
      <div className="relative">
        <Input autoFocus value={query} placeholder={placeholder} onChange={(e) => setQuery(e.target.value)} />
        {busy && <Loader2 className="absolute right-3 top-2.5 h-4 w-4 animate-spin text-slate-400" />}
      </div>
      {results.map((r) => (
        <button
          key={r.place_id}
          type="button"
          className="block w-full border-b border-slate-100 px-2 py-2 text-left text-sm text-slate-800"
          onClick={() => onPick({ lat: parseFloat(r.lat), lng: parseFloat(r.lon), label: r.display_name })}
        >
          {r.display_name}
        </button>
      ))}
    </div>
  );
}
