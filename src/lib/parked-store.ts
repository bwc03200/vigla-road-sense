import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ParkedState {
  spot: { lat: number; lng: number; at: string } | null;
  park: (lat: number, lng: number) => void;
  clear: () => void;
}

/** Where the vehicle was left. Stored on the phone only. */
export const useParkedStore = create<ParkedState>()(
  persist(
    (set) => ({
      spot: null,
      park: (lat, lng) => set({ spot: { lat, lng, at: new Date().toISOString() } }),
      clear: () => set({ spot: null }),
    }),
    { name: "vigla:parked" },
  ),
);
