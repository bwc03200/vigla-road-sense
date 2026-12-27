import { useEffect, useState } from "react";
import { useVigla } from "@/lib/vigla-store";
import { getJams } from "@/lib/traffic-jams.functions";
import type { Jam } from "@/lib/traffic-jams.server";
import { haversine } from "@/lib/geo";

const REFRESH_MS = 3 * 60_000;
const LOOKAHEAD_M = 20_000;

/** Jams on the next 20 km of the active route. Empty without a TomTom key. */
export function useTrafficJams(active: boolean): Jam[] {
  const [jams, setJams] = useState<Jam[]>([]);
  const routeId = useVigla((s) => s.route?.destination.label);

  useEffect(() => {
    setJams([]);
    if (!active) return;
    let cancelled = false;
    async function load() {
      const coords = useVigla.getState().navigation?.remainingCoords;
      if (!coords || coords.length < 2) return;
      let done = 0;
      let [minLat, minLng] = coords[0];
      let [maxLat, maxLng] = coords[0];
      for (let i = 1; i < coords.length && done < LOOKAHEAD_M; i++) {
        const [lat, lng] = coords[i];
        done += haversine(coords[i - 1][0], coords[i - 1][1], lat, lng);
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
      }
      try {
        const res = await getJams({
          data: { bbox: [minLng - 0.005, minLat - 0.005, maxLng + 0.005, maxLat + 0.005] },
        });
        if (!cancelled && res.jams) setJams(res.jams);
      } catch {
        /* offline: keep the last list */
      }
    }
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [active, routeId]);

  return jams;
}
