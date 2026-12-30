import { useMemo } from "react";
import { Marker, Popup } from "react-leaflet";
import L from "leaflet";
import { BRAND_COLORS, type FastfoodPOI } from "@/types/fastfoods";
import { useRouteWaypoint } from "@/hooks/useRouteWaypoint";
import { BRAND_LUCIDE, iconSvg } from "./icons";


/**
 * Brand pastille icon. Variable size by zoom (40px wide view / 36px close-up),
 * thicker ring + brand glow in Moto Mode so it stays readable on dark tiles.
 */
export function fastfoodIcon(
  poi: FastfoodPOI,
  zoom: number,
  isDarkMode: boolean,
): L.DivIcon {
  const size = zoom < 15 ? 40 : 36;
  const ringWidth = isDarkMode ? 2.5 : 2;
  const brandColor = BRAND_COLORS[poi.brand] ?? "#64748B";
  const background = isDarkMode ? "#1F2937" : "#FFFFFF";
  const glow = isDarkMode ? `, 0 0 3px ${brandColor}` : "";
  const html = `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${background};display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(15,23,42,.28), 0 0 0 ${ringWidth}px ${brandColor}${glow};">${iconSvg(BRAND_LUCIDE[poi.brand] ?? BRAND_LUCIDE.other, zoom < 15 ? 22 : 20, isDarkMode ? "#F8FAFC" : "#0F172A")}</div>`;
  return L.divIcon({
    html,
    className: "fastfood-marker",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

const escapeHtml = (v: unknown) =>
  String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Popup markup shared by the React marker and the clustered leaflet markers. */
export function fastfoodPopupHtml(poi: FastfoodPOI, isDarkMode: boolean): string {
  const fg = isDarkMode ? "#F8FAFC" : "#0F172A";
  const sub = isDarkMode ? "#94A3B8" : "#64748B";
  return `<div style="min-width:150px"><div style="font-weight:600;font-size:13px;color:${fg}">${escapeHtml(poi.name)}</div><div style="font-size:11px;color:${sub};text-transform:capitalize">${escapeHtml(poi.brand ?? "Fast-food")}</div><button type="button" data-fastfood-route="${escapeHtml(poi.id)}" style="margin-top:8px;width:100%;border:0;border-radius:9999px;background:#6d28d9;color:#fff;font-size:11px;font-weight:700;padding:7px 10px;cursor:pointer">Ajouter à l'itinéraire</button></div>`;
}


interface FastfoodMarkerProps {
  poi: FastfoodPOI;
  zoom: number;
  isDarkMode: boolean;
}

export function FastfoodMarker({ poi, zoom, isDarkMode }: FastfoodMarkerProps) {
  const icon = useMemo(
    () => fastfoodIcon(poi, zoom, isDarkMode),
    [poi, zoom, isDarkMode],
  );
  const { addWaypoint } = useRouteWaypoint();

  return (
    <Marker position={[poi.latitude, poi.longitude]} icon={icon}>
      <Popup closeButton={false} minWidth={150}>
        <div className="p-0.5">
          <div className="text-sm font-semibold text-foreground">{poi.name}</div>
          <div className="text-xs capitalize text-muted-foreground">
            {poi.brand ?? "Fast-food"}
          </div>
          <button
            type="button"
            onClick={() =>
              addWaypoint({
                name: poi.name,
                lat: poi.latitude,
                lng: poi.longitude,
                type: "restaurant",
                brand: poi.brand,
              })
            }
            className="mt-2 w-full rounded-full bg-[#6d28d9] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            Ajouter à l'itinéraire
          </button>
        </div>
      </Popup>
    </Marker>
  );
}

