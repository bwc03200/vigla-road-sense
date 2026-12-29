import { test, expect } from "@playwright/test";
import { scrubContext, scrubText } from "../src/lib/log-privacy";

test("location keys never reach the error log", () => {
  expect(
    scrubContext({
      bbox: { south: 46.55, north: 46.57, west: 3.29, east: 3.36 },
      nested: { lat: 46.565, lng: 3.333, code: 2 },
      count: 3,
    }),
  ).toEqual({ nested: { code: 2 }, count: 3 });
  expect(scrubContext(undefined)).toBeNull();
});

test("coordinates written in messages and URLs are hidden", () => {
  for (const text of [
    "osrm failed: https://router.project-osrm.org/route/v1/driving/3.333,46.565;3.489,46.643?steps=true",
    "GET https://nominatim.openstreetmap.org/reverse?lat=46.565&lon=3.333 failed",
    "within_distance(POINT(3.33 46.57))",
    "position 46.56512",
  ]) {
    expect(scrubText(text)).not.toMatch(/46\.|3\.3|3\.4/);
  }
});

test("useful diagnostics are preserved", () => {
  const stack = "TypeError: Failed to fetch\n    at load (https://vigla.app/assets/index-BlV2.js:12:3456)";
  expect(scrubText(stack)).toBe(stack);
  expect(scrubContext({ source: "nav.recalc", distanceM: 15000.5, code: 3 })).toEqual({
    source: "nav.recalc",
    distanceM: 15000.5,
    code: 3,
  });
});
