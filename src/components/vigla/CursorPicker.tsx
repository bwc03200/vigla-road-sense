import { useTranslation } from "react-i18next";
import { CURSORS, cursorHtml, type Cursor } from "@/lib/cursors";

interface Props {
  value: Cursor;
  onChange: (c: Cursor) => void;
}

/** Visual grid of every position cursor. */
export function CursorPicker({ value, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 gap-2">
      {CURSORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={`flex flex-col items-center gap-1 rounded-xl border-2 px-1 py-2 text-xs font-semibold ${
            value === c ? "border-primary bg-primary/10 text-primary" : "border-transparent bg-slate-100 text-slate-600"
          }`}
        >
          <span
            aria-hidden="true"
            className="flex h-11 w-11 items-center justify-center"
            dangerouslySetInnerHTML={{ __html: cursorHtml(c) }}
          />
          {t(`trip.cursor_${c}`)}
        </button>
      ))}
    </div>
  );
}
