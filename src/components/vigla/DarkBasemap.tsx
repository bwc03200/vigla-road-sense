import { useEffect } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";

/**
 * Vector dark basemap, loaded only when the dark map is selected. The raster
 * layer stays underneath until `onReady(true)`, and comes back if the vector
 * map cannot be used (no WebGL, offline, tile server down).
 */
export function DarkBasemap({ onReady }: { onReady: (ready: boolean) => void }) {
  const map = useMap();

  useEffect(() => {
    let cancelled = false;
    let layer: L.Layer | null = null;

    const remove = () => {
      onReady(false);
      if (layer) map.removeLayer(layer);
      layer = null;
    };

    const add = async () => {
      if (layer || !navigator.onLine) return;
      try {
        const [{ maplibreGL }, { DARK_MAP_STYLE }] = await Promise.all([
          import("@maplibre/maplibre-gl-leaflet"),
          import("@/lib/dark-map-style"),
          import("maplibre-gl/dist/maplibre-gl.css"),
        ]);
        if (cancelled || layer) return;
        // Added to the default tile pane so heading lock rotates it too.
        // `padding` (extra canvas around the screen) is missing from the plugin types.
        const options = { style: DARK_MAP_STYLE, interactive: false, padding: 0.2 };
        const gl = maplibreGL(options);
        layer = gl;
        gl.addTo(map);
        const glMap = gl.getMaplibreMap();
        let loaded = false;
        glMap.once("load", () => {
          loaded = true;
          if (!cancelled && layer === gl) onReady(true);
        });
        // Errors before the first load mean the style or tiles are unreachable.
        glMap.on("error", () => {
          if (!loaded && layer === gl) remove();
        });
      } catch {
        remove();
      }
    };

    void add();
    window.addEventListener("online", add);
    window.addEventListener("offline", remove);
    return () => {
      cancelled = true;
      window.removeEventListener("online", add);
      window.removeEventListener("offline", remove);
      remove();
    };
  }, [map, onReady]);

  return null;
}
