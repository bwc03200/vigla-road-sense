import type { StyleSpecification } from "maplibre-gl";

/**
 * Dark driving basemap (OpenFreeMap vector tiles, OpenMapTiles schema).
 * Roads are lighter than the ground, unlike an inverted raster map. Violet is
 * left unused so the route and markers stay readable.
 */
const name = ["coalesce", ["get", "name:latin"], ["get", "name"]] as const;

type Road = { id: string; classes: string[]; color: string; minzoom: number; width: number[] };

// width: stroke in px at zoom 8, 13 and 17. Drawn bottom to top.
const ROADS: Road[] = [
  { id: "path", classes: ["path", "track"], color: "#96a2b8", minzoom: 13, width: [0.6, 1.2, 3] },
  { id: "service", classes: ["service"], color: "#9aa6bd", minzoom: 13, width: [0.6, 1.6, 7] },
  { id: "minor", classes: ["minor"], color: "#c9d1e0", minzoom: 11, width: [0.8, 3.4, 14] },
  { id: "tertiary", classes: ["tertiary"], color: "#e3e8f2", minzoom: 9, width: [0.9, 4, 17] },
  { id: "secondary", classes: ["secondary"], color: "#ffffff", minzoom: 8, width: [1.2, 4.6, 19] },
  { id: "primary", classes: ["primary", "trunk"], color: "#ffe27a", minzoom: 5, width: [1.8, 5.6, 21] },
  { id: "motorway", classes: ["motorway"], color: "#ffa62b", minzoom: 4, width: [2.2, 6.2, 23] },
];

export const DARK_MAP_STYLE = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
  layers: [
    { id: "bg", type: "background", paint: { "background-color": "#36445a" } },
    {
      id: "wood", type: "fill", source: "omt", "source-layer": "landcover",
      filter: ["==", ["get", "class"], "wood"], paint: { "fill-color": "#35584a" },
    },
    {
      id: "water", type: "fill", source: "omt", "source-layer": "water",
      paint: { "fill-color": "#2a6aa8" },
    },
    {
      id: "waterway", type: "line", source: "omt", "source-layer": "waterway",
      paint: { "line-color": "#4a8fd0", "line-width": 1.2 },
    },
    {
      id: "building", type: "fill", source: "omt", "source-layer": "building", minzoom: 14,
      paint: { "fill-color": "#4a5a75", "fill-outline-color": "#647594" },
    },
    {
      id: "boundary", type: "line", source: "omt", "source-layer": "boundary",
      filter: ["<=", ["get", "admin_level"], 4],
      paint: { "line-color": "#8c9ab5", "line-dasharray": [3, 2] },
    },
    ...ROADS.map((r) => ({
      id: `road-${r.id}`, type: "line", source: "omt", "source-layer": "transportation",
      minzoom: r.minzoom,
      filter: ["match", ["get", "class"], r.classes, true, false],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": r.color,
        "line-width": [
          "interpolate", ["exponential", 1.4], ["zoom"],
          8, r.width[0], 13, r.width[1], 17, r.width[2],
        ],
      },
    })),
    {
      id: "road-name", type: "symbol", source: "omt", "source-layer": "transportation_name",
      minzoom: 12,
      layout: {
        "symbol-placement": "line", "text-field": name,
        "text-font": ["Noto Sans Bold"], "text-size": 14,
      },
      paint: { "text-color": "#eef0f6", "text-halo-color": "#1a2233", "text-halo-width": 2 },
    },
    {
      id: "road-ref", type: "symbol", source: "omt", "source-layer": "transportation_name",
      minzoom: 8,
      filter: ["has", "ref"],
      layout: {
        "symbol-placement": "line", "text-field": ["get", "ref"],
        "text-font": ["Noto Sans Bold"], "text-size": 13,
        "text-rotation-alignment": "viewport",
      },
      paint: { "text-color": "#ffe9a8", "text-halo-color": "#1a2233", "text-halo-width": 2 },
    },
    {
      id: "place", type: "symbol", source: "omt", "source-layer": "place",
      filter: ["match", ["get", "class"], ["city", "town", "village"], true, false],
      layout: {
        "text-field": name, "text-font": ["Noto Sans Bold"],
        "text-size": ["match", ["get", "class"], "city", 19, "town", 16, 15],
      },
      paint: { "text-color": "#ffffff", "text-halo-color": "#1a2233", "text-halo-width": 1.6 },
    },
  ],
} as unknown as StyleSpecification;
