import assert from "node:assert/strict";
import { encode, decode, synchronize } from "../src/sync.js";
const data = {
  clients: [],
  budgets: [],
  orders: [],
  stock: [],
  settings: {},
  usedCodes: [],
  models: [{ photo: "a".repeat(520000), name: "Vaso 🧉" }],
};
const parts = encode(data);
assert.equal(parts.size, 9);
assert.deepEqual(
  decode(new Map([...parts].map(([k, content]) => [k, { content }]))),
  data,
);
let db = new Map(),
  listeners = new Set();
const remote = {
  listen(next) {
    listeners.add(next);
    next(db);
    return () => listeners.delete(next);
  },
  async commit(expected, id, changes) {
    if ((db.get("revision")?.id || "") !== expected) throw Error("conflict");
    db = new Map(db);
    for (const [k, v] of changes)
      if (v === null) db.delete(k);
      else db.set(k, { content: v });
    db.set("revision", { id });
    for (const notify of listeners) notify(db);
  },
};
global.window = new EventTarget();
function device() {
  const state = {
    dirty: false,
    base: "",
    data: structuredClone(data),
    version: 1,
  };
  const local = {
    async readSync() {
      return { ...state };
    },
    async accept(d, id) {
      state.base = id;
      state.data = d;
      state.version++;
    },
    async ack(id, v) {
      state.base = id;
      state.dirty = state.version !== v;
    },
  };
  state.start = () =>
    (state.stop = synchronize(
      local,
      (s) => (state.status = s),
      () => {},
      remote,
    ));
  state.edit = (name) => {
    state.data.clients.push(name);
    state.version++;
    state.dirty = true;
    window.dispatchEvent(new Event("ideas-saved"));
  };
  state.start();
  return state;
}
const flush = () => new Promise((r) => setTimeout(r, 10));
const a = device(),
  b = device();
await flush();
assert.equal(a.status, "empty");
a.edit("Uno");
await flush();
assert.equal(b.data.clients[0], "Uno");
b.stop();
b.edit("Pendiente");
a.edit("Otro");
await flush();
b.start();
await flush();
assert.equal(b.status, "conflict");
assert.deepEqual(decode(db).clients, ["Uno", "Otro"]);
assert.deepEqual(b.data.clients, ["Uno", "Pendiente"]);
b.stop();
window.dispatchEvent(new Event("offline"));
a.edit("Sin red");
await flush();
assert.equal(decode(db).clients.length, 2);
window.dispatchEvent(new Event("online"));
await flush();
assert.equal(decode(db).clients.length, 3);
a.stop();
console.log("Transferencia, partición de fotos, desconexión y conflictos OK");
const blocked = device();
blocked.stop();
const states = [];
const stop = synchronize(
  {},
  (s) => states.push(s),
  () => {},
  {
    listen(next, fail) {
      fail({ code: "permission-denied" });
      return () => {};
    },
  },
);
window.dispatchEvent(new Event("offline"));
window.dispatchEvent(new Event("online"));
window.dispatchEvent(new Event("ideas-saved"));
assert.equal(states.at(-1), "denied");
stop();
