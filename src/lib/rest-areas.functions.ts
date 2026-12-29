import { createServerFn } from "@tanstack/react-start";
import { queryRestAreas, type RestArea } from "./rest-areas.server";

export const getRestAreas = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => data as { line: [number, number][] })
  .handler(async ({ data }) => {
    const line = (data.line ?? [])
      .slice(0, 60)
      .map(([a, b]): [number, number] => [Number(a), Number(b)])
      .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
    if (line.length < 2) return { ok: false as const, areas: [] as RestArea[] };
    try {
      return { ok: true as const, areas: await queryRestAreas(line) };
    } catch {
      return { ok: false as const, areas: [] as RestArea[] };
    }
  });
