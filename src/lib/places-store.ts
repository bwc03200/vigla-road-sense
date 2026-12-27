import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Slot = "home" | "work";
export interface Place {
  lat: number;
  lng: number;
  label: string;
}
/** What the route planner should do when it next opens. */
export type Intent = { type: "go"; place: Place } | { type: "set"; slot: Slot } | null;

interface PlacesState {
  home: Place | null;
  work: Place | null;
  intent: Intent;
  save: (slot: Slot, place: Place) => void;
  setIntent: (intent: Intent) => void;
}

/** Home / work shortcuts, stored on the phone only. */
export const usePlacesStore = create<PlacesState>()(
  persist(
    (set) => ({
      home: null,
      work: null,
      intent: null,
      save: (slot, place) => set(slot === "home" ? { home: place } : { work: place }),
      setIntent: (intent) => set({ intent }),
    }),
    { name: "vigla:places", partialize: (s) => ({ home: s.home, work: s.work }) },
  ),
);
