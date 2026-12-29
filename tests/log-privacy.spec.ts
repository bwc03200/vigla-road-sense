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

test("prefixed keys such as userLat never reach the error log", () => {
  expect(scrubContext({ userLat: 46.1, userLng: 3.2, start_lat: 46, code: 7 })).toEqual({ code: 7 });
  expect(scrubText("userLat=46.1 userLng: 3.2 start_lat: 46.1")).not.toMatch(/46|3\.2/);
});

test("escaped, encoded and plain JSON positions in texts are hidden", () => {
  for (const text of [
    '{"latitude": 46.1, "longitude": 3.2}',
    '{\\"latitude\\": 46.1, \\"longitude\\": 3.2}',
    '{\\\\\\"lat\\\\\\":\\\\\\"46.1\\\\\\"}',
    "%22lat%22%3A46.1",
    "POINT(3.33%2046.57)",
    "/recherche?q=46.1%20rue&tab=map",
    "lat: 46.1",
  ]) {
    expect(scrubText(text)).not.toMatch(/46|3\.[23]/);
    expect(JSON.stringify(scrubContext({ body: text }))).not.toMatch(/46|3\.[23]/);
  }
  expect(scrubText('{\\"latitude\\": 46.1, \\"code\\": 5}')).toContain('\\"code\\": 5');
});

test("isolated precise numbers are hidden, in JSON too", () => {
  const out = scrubContext({
    x: 46.56512,
    list: [1, { y: -3.33341 }],
    pts: [[3.33, 46.56]],
    "46.565,3.333": 1,
    keep: 12.5,
  });
  expect(JSON.stringify(out)).not.toMatch(/46\.|3\.33/);
  expect(out).toMatchObject({ keep: 12.5 });
});

test("measurements and look-alike words are kept", () => {
  const context = {
    distanceM: 15000.12345,
    ratio: 0.125,
    list: [1, 2, 3],
    lateral: 4,
    flat: 1.5,
    platform: "web",
    ok: true,
    none: null,
  };
  expect(scrubContext(context)).toEqual(context);
  for (const text of ["latency: 120ms", "flat: 3", "version 1.2.3", "distance 15000.12345 m"]) {
    expect(scrubText(text)).toBe(text);
  }
});
