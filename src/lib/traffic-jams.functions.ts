import { createServerFn } from "@tanstack/react-start";
import { queryJams } from "./traffic-jams.server";

export const getJams = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => data as { bbox: [number, number, number, number] })
  .handler(async ({ data }) => {
    try {
      return { jams: await queryJams(data.bbox.map(Number) as [number, number, number, number]) };
    } catch (err) {
      console.error("[traffic-jams]", err instanceof Error ? err.message : err);
      return { jams: null };
    }
  });
