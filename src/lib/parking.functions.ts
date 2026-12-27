import { createServerFn } from "@tanstack/react-start";
import { queryParking } from "./parking.server";

export const getParking = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => data as { lat: number; lng: number })
  .handler(async ({ data }) => {
    try {
      return { ok: true as const, spots: await queryParking(Number(data.lat), Number(data.lng)) };
    } catch (err) {
      return { ok: false as const, error: err instanceof Error ? err.message : String(err) };
    }
  });
