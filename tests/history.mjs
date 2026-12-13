import assert from "node:assert/strict";
import { encode } from "../src/sync.js";
import { backup, rotate, describe, unpack, limit } from "../src/history.js";
const data = {
  settings: {},
  clients: [],
  budgets: [],
  models: [{ name: "Vaso", id: 1, photo: "x".repeat(520000) }],
  orders: [],
  stock: [],
  usedCodes: [],
};
let counts = {},
  slots = [],
  store = new Map();
for (let i = 0; i < 65; i++) {
  const slot = i % limit;
  const snapshot = new Map(
    [...encode(data)].map(([k, content]) => [k, { content }]),
  );
  snapshot.set("revision", { id: String(i) });
  const { parts, blobs } = await backup(snapshot);
  const { refs, add, drop } = rotate(counts, slots[slot]?.parts || {}, parts);
  if (i > 0) assert.equal(add.length, 1);
  for (const h of add) store.set(h, blobs.get(h));
  for (const h of drop) store.delete(h);
  counts = refs;
  slots[slot] = { parts, saved: structuredClone(data) };
  data.clients = [{ id: 1, name: "Persona " + i }];
}
for (const { parts, saved } of slots)
  assert.deepEqual(await unpack(parts, (h) => store.get(h)), saved);
assert.equal(
  store.size,
  new Set(slots.flatMap((s) => Object.values(s.parts))).size,
);
await assert.rejects(unpack(slots[0].parts, () => "mal"));
assert.match(describe(data, { ...data, clients: [] })[0], /Baja/);
assert.match(describe(slots[0].saved, data)[0], /Edición/);
console.log(
  "65 versiones, rotación, fotos compartidas, integridad y movimientos OK",
);
