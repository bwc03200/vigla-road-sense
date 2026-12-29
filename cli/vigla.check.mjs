// Vérification : bun cli/vigla.check.mjs
import assert from "node:assert";
import { spawnSync } from "node:child_process";
const run = (...a) => spawnSync("bun", [new URL("vigla.mjs", import.meta.url).pathname, ...a], { encoding: "utf8" });
const ok = (...a) => { const r = run(...a, "--json"); assert.strictEqual(r.status, 0, r.stderr); return JSON.parse(r.stdout); };

const d = ok("distance", "46.122,3.426", "47.996,-4.102").metres;
assert.ok(d > 590000 && d < 620000, "Vichy-Quimper : " + d);
const c = ok("cout", "100", "car", "100", "2");
assert.ok(Math.abs(c.fuel - 13) < 1e-9 && Math.abs(c.toll - 11) < 1e-9);
assert.ok(ok("traductions").fr);
for (const bad of [["cout", "abc"], ["distance", "1", "2,3"], ["nimporte"]]) assert.strictEqual(run(...bad).status, 1);
console.log("OK");
