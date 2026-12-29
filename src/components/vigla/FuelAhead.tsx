import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Fuel } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { useFootModeStore } from "@/lib/foot-mode-store";
import { matchAlongRoute } from "@/lib/route-index";
import { useGasStationPrices } from "@/hooks/useGasStationPrices";
import { loadTripSettings } from "@/lib/trip-costs";
import { getGasStations } from "@/lib/gas-stations.functions";
import { formatDistance, haversine } from "@/lib/geo";
import type { GasStation } from "@/types/vigla";

const LOOK_AHEAD_M = 10_000;
/** A station farther than this from the line is not "on the way". */
const MAX_OFF_ROUTE_M = 600;

/** Next fuel station along the route, with the rough extra distance. */
export function FuelAhead() {
  const { t } = useTranslation();
  const navigation = useVigla((s) => s.navigation);
  const known = useVigla((s) => s.gasStations);
  const moto = useVigla((s) => s.preferences.moto_mode);
  const foot = useFootModeStore((s) => s.isFootMode);
  const active = !!navigation && !navigation.arrived && !foot;
  const coords = navigation?.remainingCoords;
  const [ahead, setAhead] = useState<GasStation[]>([]);
  const fetched = useRef<{ lat: number; lng: number } | null>(null);

  // The map only holds the stations in view: also fetch those further along.
  useEffect(() => {
    if (!active || !coords?.length) return;
    const here = { lat: coords[0][0], lng: coords[0][1] };
    if (fetched.current && haversine(fetched.current.lat, fetched.current.lng, here.lat, here.lng) < 4000) return;
    fetched.current = here;
    let length = 0;
    let [south, west, north, east] = [here.lat, here.lng, here.lat, here.lng];
    for (let i = 1; i < coords.length && length < LOOK_AHEAD_M; i++) {
      const [lat, lng] = coords[i];
      length += haversine(coords[i - 1][0], coords[i - 1][1], lat, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
      west = Math.min(west, lng);
      east = Math.max(east, lng);
    }
    const bbox = { south: south - 0.006, west: west - 0.008, north: north + 0.006, east: east + 0.008 };
    void getGasStations({ data: bbox })
      .then((r) => {
        if (r.ok) setAhead(r.stations);
      })
      .catch(() => {
        fetched.current = null;
      });
  }, [active, coords]);

  const next = useMemo(() => {
    if (!active || !coords) return null;
    const all = new Map([...known, ...ahead].map((s) => [s.id, s]));
    return matchAlongRoute(coords, [...all.values()], MAX_OFF_ROUTE_M)
      .filter((m) => m.alongM > 50 && m.alongM <= LOOK_AHEAD_M)
      .sort((a, b) => a.alongM - b.alongM)[0];
  }, [active, coords, known, ahead]);

  const { findPrice } = useGasStationPrices(
    next ? { lat: next.item.latitude, lng: next.item.longitude } : null,
    !!next,
  );

  if (!navigation || !next) return null;
  const { energy } = loadTripSettings();
  const found = findPrice(next.item.latitude, next.item.longitude);
  // The price feed only carries SP95/E10 and diesel.
  const price = energy === "gazole" ? found?.gazole : energy === "sp95e10" ? found?.sp95 : null;
  const pace = navigation.distanceRemainingM / Math.max(1, navigation.durationRemainingS);
  const minutes = Math.max(1, Math.round(next.alongM / Math.max(1, pace) / 60));
  const detour = Math.round((next.offsetM * 2) / 100) * 100;

  return (
    <div
      className={`vigla-collapsible pointer-events-none absolute left-3 z-[640] flex w-[84px] flex-col items-center rounded-2xl bg-[#1f1438] px-2 py-2 text-white shadow-lg ${moto ? "top-80" : "top-72"}`}
      aria-label={t("trip.nextFuel")}
    >
      <Fuel className="h-5 w-5 text-[#b794ff]" />
      <span className="text-lg font-extrabold leading-tight tabular-nums">{formatDistance(next.alongM)}</span>
      <span className="text-[11px] text-[#cbbdf0]">{minutes} min</span>
      {price != null && <span className="text-xs font-bold text-amber-300">{price.toFixed(3)} €</span>}
      {detour > 0 && <span className="text-[11px] text-[#cbbdf0]">≈ +{formatDistance(detour)}</span>}
    </div>
  );
}
