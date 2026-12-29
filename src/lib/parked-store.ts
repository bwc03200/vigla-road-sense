import { create } from "zustand";
import { persist } from "zustand/middleware";
import { haversine } from "@/lib/geo";

export interface Landmark {
  level?: string;
  zone?: string;
  note?: string;
  /** Small JPEG data URL, never leaves the phone. */
  photo?: string;
}

export type Spot = { lat: number; lng: number; at: string } & Landmark;

interface ParkedState {
  spot: Spot | null;
  park: (lat: number, lng: number) => void;
  describe: (landmark: Landmark) => void;
  clear: () => void;
}

/** Where the vehicle was left. Stored on the phone only. */
export const useParkedStore = create<ParkedState>()(
  persist(
    (set) => ({
      spot: null,
      // Parking again at the same place keeps the level, zone, note and photo.
      park: (lat, lng) =>
        set((s) => ({
          spot: {
            ...(s.spot && haversine(s.spot.lat, s.spot.lng, lat, lng) < 50 ? s.spot : {}),
            lat,
            lng,
            at: new Date().toISOString(),
          },
        })),
      describe: (landmark) => set((s) => (s.spot ? { spot: { ...s.spot, ...landmark } } : {})),
      clear: () => set({ spot: null }),
    }),
    { name: "vigla:parked" },
  ),
);
