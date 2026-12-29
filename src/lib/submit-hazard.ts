import { supabase } from "@/integrations/supabase/client";
import type { HazardType, ReportDirection } from "@/types/vigla";

export interface HazardInput {
  type: HazardType;
  latitude: number;
  longitude: number;
  reported_by: string;
  direction?: ReportDirection;
  heading?: number | null;
}

/** Insert a report. Also works on a database that has no direction columns yet. */
export async function insertHazard({ direction, heading, ...base }: HazardInput) {
  const row = { ...base, confidence_score: 1 };
  const extra = direction
    ? { direction, ...(Number.isFinite(heading) ? { heading } : {}) }
    : null;
  let { error } = await supabase.from("hazard_reports").insert({ ...row, ...extra });
  if (extra && (error?.code === "PGRST204" || error?.code === "42703")) {
    ({ error } = await supabase.from("hazard_reports").insert(row));
  }
  // 22P02: the database does not know this hazard type yet.
  return { error, unknownType: error?.code === "22P02" };
}
