import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader2, SquareParking, X, Footprints, Bike, NotebookPen } from "lucide-react";
import { useVigla } from "@/lib/vigla-store";
import { useFootModeStore } from "@/lib/foot-mode-store";
import { useParkedStore } from "@/lib/parked-store";
import { LandmarkSheet } from "@/components/vigla/LandmarkSheet";
import { getParking } from "@/lib/parking.functions";
import type { ParkingSpot } from "@/lib/parking.server";
import { fetchOsrmRoute } from "@/lib/routing";
import { fetchTripOptions } from "@/lib/trip-options";
import { startNavigationTo } from "@/lib/start-route";
import { formatDistance, haversine } from "@/lib/geo";

/** Distance left at which parking suggestions are offered. */
const APPROACH_M = 1500;

/**
 * Parking near the destination, then the way back to the vehicle.
 * Purely additive: it only reads navigation and starts routes on a tap.
 */
export function ArrivalParking() {
  const { t } = useTranslation();
  const position = useVigla((s) => s.position);
  const route = useVigla((s) => s.route);
  const navigation = useVigla((s) => s.navigation);
  const isFootMode = useFootModeStore((s) => s.isFootMode);
  const spot = useParkedStore((s) => s.spot);
  const park = useParkedStore((s) => s.park);
  const clear = useParkedStore((s) => s.clear);
  const [open, setOpen] = useState(false);
  const [spots, setSpots] = useState<ParkingSpot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const walkingBack = useRef(false);
  const [describing, setDescribing] = useState(false);

  const active = !!navigation && !navigation.arrived;
  const approaching = active && !isFootMode && navigation.distanceRemainingM < APPROACH_M;

  // Remember the vehicle on arrival (never when the arrival was on foot).
  const arrived = !!navigation?.arrived;
  useEffect(() => {
    const p = useVigla.getState().position;
    if (arrived && p && !useFootModeStore.getState().isFootMode) park(p.lat, p.lng);
  }, [arrived, park]);

  // Walk back finished or cancelled: return to the riding mode.
  useEffect(() => {
    if (walkingBack.current && !active) {
      walkingBack.current = false;
      // Arrived on foot (not just cancelled): the vehicle is found.
      if (useVigla.getState().navigation?.arrived) {
        toast.success(t("trip.found"));
        clear();
      }
      useFootModeStore.getState().setFootMode(false);
    }
  }, [active, clear, t]);

  function saveSpot() {
    if (!position) return void toast.error(t("hazard.report.gpsUnavailable"));
    park(position.lat, position.lng);
    toast.success(t("trip.spotSaved"));
    setDescribing(true);
  }

  async function openSheet() {
    if (!route) return;
    setOpen(true);
    setSpots(null);
    const { lat, lng } = route.destination;
    try {
      const res = await getParking({ data: { lat, lng } });
      if (!res.ok) throw new Error(res.error);
      setSpots(
        res.spots
          .sort(
            (a, b) =>
              haversine(lat, lng, a.latitude, a.longitude) -
              haversine(lat, lng, b.latitude, b.longitude),
          )
          .slice(0, 5),
      );
    } catch {
      setSpots([]);
      toast.error(t("trip.parkingUnavailable"));
    }
  }

  async function goToParking(p: ParkingSpot) {
    if (!position) return;
    setBusy(true);
    try {
      const result = await fetchOsrmRoute(position.lat, position.lng, p.latitude, p.longitude);
      startNavigationTo(
        { lat: p.latitude, lng: p.longitude, label: p.name ?? t("trip.parking") },
        result,
      );
      setOpen(false);
    } catch {
      toast.error(t("route.serviceUnavailable"));
    } finally {
      setBusy(false);
    }
  }

  async function walkBack() {
    if (!position || !spot) return;
    setBusy(true);
    try {
      const from: [number, number] = [position.lat, position.lng];
      const to: [number, number] = [spot.lat, spot.lng];
      const result = await fetchTripOptions([from, to], { foot: true })
        .then((o) => o[0].result)
        .catch(() => fetchOsrmRoute(...from, ...to, undefined, { profile: "foot" }));
      useFootModeStore.getState().setFootMode(true);
      startNavigationTo({ ...spot, label: t("trip.myVehicle") }, result);
      walkingBack.current = true;
    } catch {
      toast.error(t("route.serviceUnavailable"));
    } finally {
      setBusy(false);
    }
  }

  const away =
    spot && position ? haversine(position.lat, position.lng, spot.lat, spot.lng) : 0;

  return (
    <>
      {approaching && !open && (
        <button
          type="button"
          onClick={openSheet}
          className="absolute left-3 top-1/2 z-[800] flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-lg"
        >
          <SquareParking className="h-5 w-5" /> {t("trip.whereToPark")}
        </button>
      )}

      {!active && !route && !spot && position && (
        <button
          type="button"
          onClick={saveSpot}
          className="absolute bottom-36 left-3 z-[600] flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-bold text-slate-900 shadow-lg"
        >
          <SquareParking className="h-5 w-5 text-[#6d28d9]" /> {t("trip.saveSpot")}
        </button>
      )}

      {describing && spot && <LandmarkSheet onClose={() => setDescribing(false)} />}

      {!active && !route && spot && (
        <div className="absolute left-3 right-16 bottom-36 z-[600] flex flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-2xl bg-white p-3 shadow-lg">
          <Bike className="h-5 w-5 shrink-0 text-[#6d28d9]" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-slate-900">{t("trip.myVehicle")}</div>
            <div className="text-xs text-slate-500">
              {[
                position && formatDistance(away),
                position && away > 30 && t("trip.walkTime", { n: Math.max(1, Math.round(away / 80)) }),
                spot.level && `${t("trip.level")} ${spot.level}`,
                spot.zone && `${t("trip.zone")} ${spot.zone}`,
                spot.note,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
          <button type="button" onClick={clear} aria-label={t("common.close")} className={spot.photo || away > 30 ? "self-start" : "order-last"}>
            <X className="h-4 w-4 text-slate-400" />
          </button>
          {(spot.photo || away > 30) && <div className="basis-full" />}
          {spot.photo && (
            <button type="button" onClick={() => setDescribing(true)} aria-label={t("trip.photo")}>
              <img src={spot.photo} alt="" className="h-9 w-9 rounded-lg object-cover" />
            </button>
          )}
          <button type="button" className="p-1" onClick={() => setDescribing(true)} aria-label={t("trip.landmark")}>
            <NotebookPen className="h-5 w-5 text-slate-500" />
          </button>
          {away > 30 && <button
            type="button"
            onClick={walkBack}
            disabled={busy || !position}
            className="flex items-center gap-1 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Footprints className="h-4 w-4" />}
            {t("trip.goThere")}
          </button>}
        </div>
      )}

      {open && active && (
        <div className="absolute inset-x-0 bottom-0 z-[900] max-h-[60%] overflow-y-auto rounded-t-3xl bg-white p-4 shadow-2xl">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">{t("trip.whereToPark")}</h2>
            <button type="button" onClick={() => setOpen(false)} aria-label={t("common.close")}>
              <X className="h-5 w-5 text-slate-500" />
            </button>
          </div>
          {!spots ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
            </div>
          ) : spots.length === 0 ? (
            <p className="text-sm text-slate-500">{t("trip.noParking")}</p>
          ) : (
            <ul className="space-y-2">
              {spots.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => goToParking(p)}
                    className="flex w-full items-center gap-3 rounded-xl border border-slate-200 p-3 text-left disabled:opacity-60"
                  >
                    <SquareParking className="h-6 w-6 shrink-0 text-[#6d28d9]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {p.name ?? t(p.moto ? "trip.motoParking" : "trip.parking")}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {[
                          route &&
                            formatDistance(
                              haversine(
                                route.destination.lat,
                                route.destination.lng,
                                p.latitude,
                                p.longitude,
                              ),
                            ),
                          p.moto && t("trip.motoParking"),
                          p.fee && t(p.fee === "yes" ? "trip.paid" : "trip.free"),
                          p.capacity && t("trip.places", { n: p.capacity }),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
