import { createServerFn } from "@tanstack/react-start";
import { queryRoadLimits } from "./road-limits.server";

export const getRoadLimits = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => data as { lat: number; lng: number })
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, roads: await queryRoadLimits(Number(data.lat), Number(data.lng)) };
    } catch {
      return { ok: false as const, roads: [] };
    }
  });
