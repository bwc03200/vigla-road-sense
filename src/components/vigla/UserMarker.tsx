import { useEffect, useRef, useState } from "react";
import { useMap } from "react-leaflet";
import L from "leaflet";
import { CursorSheet } from "@/components/vigla/CursorSheet";
import { cursorHtml, cursorRotates, cursorScale } from "@/lib/cursors";
import { loadTripSettings } from "@/lib/trip-costs";
import { useVigla } from "@/lib/vigla-store";

// Above this speed a tap on the cursor does nothing: no menu while riding.
const PICKER_MAX_SPEED_KMH = 8;

interface Props {
  lat: number;
  lng: number;
  heading: number | null;
}

// Normalize angle to (-180, 180].
function shortestDelta(from: number, to: number): number {
  let d = ((to - from) % 360 + 540) % 360 - 180;
  return d;
}

/**
 * User marker with client-side interpolation between GPS fixes.
 *
 * - Position is animated with requestAnimationFrame over the observed dt
 *   between two GPS updates (falls back to 1s for the very first move).
 * - Heading uses shortest-path rotation (handles 359° → 0° cleanly).
 * - Uses a stable Leaflet marker (never rebuilt) so CSS transforms compose
 *   correctly and the icon does not flicker on each React render.
 */
export function UserMarker({ lat, lng, heading }: Props) {
  const map = useMap();
  const markerRef = useRef<L.Marker | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  // Current animated values.
  const curLatRef = useRef(lat);
  const curLngRef = useRef(lng);
  const curHeadingRef = useRef(heading ?? 0);

  // Animation source/target/timing.
  const fromLatRef = useRef(lat);
  const fromLngRef = useRef(lng);
  const toLatRef = useRef(lat);
  const toLngRef = useRef(lng);
  const fromHeadingRef = useRef(heading ?? 0);
  const toHeadingRef = useRef(heading ?? 0);
  const startTsRef = useRef(0);
  const durationRef = useRef(1000);
  const lastFixTsRef = useRef(0);

  const mountedRef = useRef(true);
  const zoomingRef = useRef(false);
  const rotatesRef = useRef(cursorRotates(loadTripSettings().cursor));
  const [picking, setPicking] = useState(false);
  const rotate = (deg: number) => {
    if (innerRef.current) innerRef.current.style.transform = `rotate(${rotatesRef.current ? deg : 0}deg)`;
  };

  // Create the Leaflet marker once.
  useEffect(() => {
    mountedRef.current = true;
    const glyph = cursorHtml(loadTripSettings().cursor);
    const icon = L.divIcon({
      className: "vigla-user-icon",
      html: `<div class="vigla-user-inner" style="transform: rotate(0deg);">
               ${glyph}
             </div>`,
      iconSize: [56, 56],
      iconAnchor: [28, 28],
    });
    const m = L.marker([lat, lng], { icon, keyboard: false });
    m.on("click", () => {
      if (useVigla.getState().speedKmh <= PICKER_MAX_SPEED_KMH) setPicking(true);
    });
    m.addTo(map);
    markerRef.current = m;
    innerRef.current = (m.getElement()?.querySelector(
      ".vigla-user-inner",
    ) as HTMLDivElement) ?? null;

    // The map stays mounted while the profile is edited.
    const onSettings = () => {
      const c = loadTripSettings().cursor;
      rotatesRef.current = cursorRotates(c);
      if (!innerRef.current) return;
      innerRef.current.innerHTML = cursorHtml(c);
      rotate(curHeadingRef.current);
    };
    window.addEventListener("vigla:trip-settings", onSettings);

    const onZoomStart = () => {
      zoomingRef.current = true;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    const onZoomEnd = () => {
      zoomingRef.current = false;
      if (!mountedRef.current || !markerRef.current) return;
      // Snap directly to the last known GPS target (no interpolation) so the
      // marker reappears exactly where the user actually is after the zoom.
      const targetLat = toLatRef.current;
      const targetLng = toLngRef.current;
      const targetHd = toHeadingRef.current;
      curLatRef.current = targetLat;
      curLngRef.current = targetLng;
      curHeadingRef.current = targetHd;
      try {
        markerRef.current.setLatLng([targetLat, targetLng]);
      } catch {
        return;
      }
      rotate(targetHd);
      // No pending animation needed — we're already at the target.
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // CSS `scale` composes with the heading rotation held in `transform`.
    const resize = () => {
      if (innerRef.current) innerRef.current.style.scale = String(cursorScale(map.getZoom()));
    };
    resize();
    map.on("zoomend", resize);
    map.on("zoomstart", onZoomStart);
    map.on("zoomend", onZoomEnd);

    return () => {
      mountedRef.current = false;
      map.off("zoomend", resize);
      map.off("zoomstart", onZoomStart);
      map.off("zoomend", onZoomEnd);
      window.removeEventListener("vigla:trip-settings", onSettings);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      markerRef.current = null;
      innerRef.current = null;
      m.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // Kick off a new interpolation whenever GPS gives us a new fix.
  useEffect(() => {
    if (!mountedRef.current || !markerRef.current) return;
    const now = performance.now();
    const nextHeading = heading ?? curHeadingRef.current;

    fromLatRef.current = curLatRef.current;
    fromLngRef.current = curLngRef.current;
    toLatRef.current = lat;
    toLngRef.current = lng;

    fromHeadingRef.current = curHeadingRef.current;
    // Shortest path rotation.
    toHeadingRef.current =
      curHeadingRef.current + shortestDelta(curHeadingRef.current, nextHeading);

    const dt = lastFixTsRef.current === 0 ? 500 : now - lastFixTsRef.current;
    // Tighter clamps than before: nav-active GPS ticks every ~1s in
    // high-accuracy mode, and long durations feel laggy. Cap at 1.2s so
    // the marker never trails the vehicle by more than one GPS cycle.
    durationRef.current = Math.min(1200, Math.max(250, dt));
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      durationRef.current = 1; // jump directly
    }

    startTsRef.current = now;
    lastFixTsRef.current = now;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const step = (ts: number) => {
      if (!mountedRef.current || !markerRef.current || zoomingRef.current) {
        rafRef.current = null;
        return;
      }
      const t = Math.min(1, (ts - startTsRef.current) / durationRef.current);
      const latNow =
        fromLatRef.current + (toLatRef.current - fromLatRef.current) * t;
      const lngNow =
        fromLngRef.current + (toLngRef.current - fromLngRef.current) * t;
      const hdNow =
        fromHeadingRef.current +
        (toHeadingRef.current - fromHeadingRef.current) * t;

      curLatRef.current = latNow;
      curLngRef.current = lngNow;
      curHeadingRef.current = hdNow;

      markerRef.current.setLatLng([latNow, lngNow]);
      rotate(hdNow);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };
    // Don't fight Leaflet's zoom animation — it will repositions the marker
    // itself via its own transform. Resume in the zoomend handler.
    if (!zoomingRef.current) {
      rafRef.current = requestAnimationFrame(step);
    }

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [lat, lng, heading]);

  return picking ? <CursorSheet onClose={() => setPicking(false)} /> : null;
}
