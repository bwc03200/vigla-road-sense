#!/usr/bin/env bun
// Commandes VIGLA. Lecture seule : réutilise le code de src/ sans le modifier.
import { readFileSync, readdirSync } from "node:fs";
import { haversine, formatDistance } from "../src/lib/geo.ts";
import { tripCosts, DEFAULT_CONSUMPTION, DEFAULT_FUEL_PRICE, TOLL_EUR_PER_KM } from "../src/lib/trip-costs.ts";

const AIDE = `Usage : bun cli/vigla.mjs <commande> [--json]
  distance <lat,lon> <lat,lon>            distance à vol d'oiseau
  cout <km> [moto|car] [kmAutoroute] [€/L] carburant et péage estimés
  traductions                             clés manquantes dans fr, en, nl`;

const nombre = (x, nom) => {
  const n = Number(x);
  if (x === undefined || x === "" || !Number.isFinite(n)) throw new Error(`${nom} invalide : ${x}`);
  return n;
};
const point = (x) => {
  const p = String(x).split(",");
  const lat = nombre(p[0], "latitude"), lon = nombre(p[1], "longitude");
  if (p.length !== 2 || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error(`Point invalide : ${x}`);
  return [lat, lon];
};
const cles = (o, p = "") => Object.entries(o).flatMap(([k, v]) =>
  v && typeof v === "object" ? cles(v, `${p}${k}.`) : [p + k]);

const args = process.argv.slice(2);
const json = args.includes("--json");
const [cmd, ...r] = args.filter((a) => a !== "--json");
const sortir = (o, texte) => console.log(json ? JSON.stringify(o) : texte);

try {
  if (!cmd || cmd === "aide") console.log(AIDE);
  else if (cmd === "distance") {
    const metres = haversine(...point(r[0]), ...point(r[1]));
    sortir({ metres: Math.round(metres) }, formatDistance(metres));
  } else if (cmd === "cout") {
    const km = nombre(r[0], "km"), vehicle = r[1] ?? "moto";
    if (!(vehicle in TOLL_EUR_PER_KM)) throw new Error("Véhicule : moto ou car");
    const autoroute = nombre(r[2] ?? 0, "km d'autoroute");
    const fuelPrice = nombre(r[3] ?? DEFAULT_FUEL_PRICE, "prix");
    const c = tripCosts(km * 1000, autoroute, { vehicle, consumption: DEFAULT_CONSUMPTION[vehicle], fuelPrice });
    sortir(c, `Carburant ≈ ${c.fuel.toFixed(2)} €, péage ≈ ${c.toll.toFixed(2)} €`);
  } else if (cmd === "traductions") {
    const dossier = new URL("../src/i18n/locales/", import.meta.url);
    const langues = Object.fromEntries(readdirSync(dossier).filter((f) => f.endsWith(".json"))
      .map((f) => [f.slice(0, -5), new Set(cles(JSON.parse(readFileSync(new URL(f, dossier)))))]));
    const toutes = new Set(Object.values(langues).flatMap((s) => [...s]));
    const manquantes = Object.fromEntries(Object.entries(langues)
      .map(([l, s]) => [l, [...toutes].filter((k) => !s.has(k))]));
    sortir(manquantes, Object.entries(manquantes)
      .map(([l, m]) => `${l} : ${m.length} manquante(s)${m.length ? "\n  " + m.join("\n  ") : ""}`).join("\n"));
  } else throw new Error(`Commande inconnue : ${cmd}\n${AIDE}`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
