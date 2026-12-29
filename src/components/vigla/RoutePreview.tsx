import { useEffect } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, useMap } from "react-leaflet";
import type { TripOption } from "@/lib/trip-options";

function Fit({ options }: { options: TripOption[] }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds(options.flatMap((o) => o.result.coords), { padding: [20, 20] });
  }, [map, options]);
  return null;
}

/** Small map of the proposed routes; tapping a line selects it. */
export function RoutePreview({
  options,
  selected,
  onSelect,
}: {
  options: TripOption[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const first = options[0].result.coords;
  // The selected line is drawn last so it sits on top.
  const order = options.map((_, i) => i).sort((a, b) => Number(a === selected) - Number(b === selected));
  return (
    <div className="isolate h-44 overflow-hidden rounded-xl">
      <MapContainer center={first[0]} zoom={8} className="h-full w-full" zoomControl={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap"
        />
        <Fit options={options} />
        {order.map((i) => (
          <Polyline
            key={`${i}-${i === selected}`}
            positions={options[i].result.coords}
            pathOptions={{
              color: i === selected ? "#6d28d9" : "#94a3b8",
              weight: i === selected ? 6 : 5,
            }}
            eventHandlers={{ click: () => onSelect(i) }}
          />
        ))}
        <CircleMarker center={first[0]} radius={6} pathOptions={{ color: "#6d28d9", fillOpacity: 1 }} />
        <CircleMarker center={first[first.length - 1]} radius={6} pathOptions={{ color: "#1f1438", fillOpacity: 1 }} />
      </MapContainer>
    </div>
  );
}
