import { createServerFn } from "@tanstack/react-start";
import { queryRestAreas } from "./rest-areas.server";

export const getRestAreas = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => data as { points: [number, number][] })
  .handler(async ({ data }) => {
    try {
      const points = (data.points ?? [])
        .slice(0, 800)
        .map(([a, b]) => [Number(a), Number(b)] as [number, number])
        .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
      if (points.length < 2) return { ok: true as const, areas: [] };
      return { ok: true as const, areas: await queryRestAreas(points) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
    }
  });
