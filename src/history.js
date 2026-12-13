import { decode } from "./sync.js";
export const limit = 30;
const labels = {
  clients: "Clientes",
  models: "Catálogo",
  orders: "Producción",
  stock: "Inventario",
  budgets: "Presupuestos",
  settings: "Configuración",
  usedCodes: "Códigos",
};
export function describe(before, after) {
  const lines = [];
  for (const [key, label] of Object.entries(labels)) {
    const a = before?.[key] ?? (key === "settings" ? {} : []),
      b = after[key];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (key === "settings" || key === "usedCodes") {
      lines.push(label + " · actualización");
      continue;
    }
    const index = (rows) => new Map(rows.map((r, i) => [r.id ?? i, r]));
    const old = index(a),
      now = index(b);
    let count = 0;
    for (const id of new Set([...old.keys(), ...now.keys()])) {
      const x = old.get(id),
        y = now.get(id);
      if (JSON.stringify(x) === JSON.stringify(y)) continue;
      if (++count > 5) continue;
      const row = y ?? x;
      const name = row.number
        ? "#" + row.number
        : row.name || row.Client || row.client || id;
      lines.push(
        label +
          " · " +
          (!y ? "Baja" : !x ? "Alta" : "Edición") +
          " · " +
          String(name).slice(0, 90),
      );
    }
    if (count > 5) lines.push(label + " · " + (count - 5) + " cambios más");
    if (!count) lines.push(label + " · nuevo orden");
  }
  return lines;
}
async function hash(text) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(bytes), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function backup(snapshot) {
  const parts = {},
    blobs = new Map();
  if (snapshot.get("revision")?.id) {
    decode(snapshot);
    for (const [key, { content }] of snapshot) {
      if (key === "revision") continue;
      const digest = await hash(content);
      parts[key] = digest;
      blobs.set(digest, content);
    }
  }
  return { parts, blobs };
}
// Count a shared block only once per version, even for several empty lists.
export function rotate(counts, expired, parts) {
  const refs = { ...counts },
    add = [],
    drop = [];
  const unique = (obj) => new Set(Object.values(obj));
  for (const h of unique(parts)) {
    if (!refs[h]) add.push(h);
    refs[h] = (refs[h] || 0) + 1;
  }
  for (const h of unique(expired)) {
    if (!refs[h]) throw Error("index");
    if (--refs[h] === 0) {
      delete refs[h];
      drop.push(h);
    }
  }
  return { refs, add, drop };
}
export async function unpack(parts, read) {
  const blocks = new Map();
  await Promise.all(
    [...new Set(Object.values(parts))].map(async (h) => {
      const content = await read(h);
      if (typeof content !== "string" || (await hash(content)) !== h)
        throw Error("invalid");
      blocks.set(h, content);
    }),
  );
  return decode(
    new Map(
      Object.entries(parts).map(([key, h]) => [
        key,
        { content: blocks.get(h) },
      ]),
    ),
  );
}
