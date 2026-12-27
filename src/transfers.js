import { orderBalance } from "./payments.js";
export const titles = {
  clients: "Clientes",
  models: "Catálogo",
  budgets: "Presupuestos",
  stock: "Inventario",
  orders: "Producción",
  settings: "Configuración",
};
const format = "tus-ideas-3d/seccion";
const validId = (x) =>
  typeof x === "string" &&
  !Object.hasOwn(Object.prototype, x) &&
  /^[a-zA-Z0-9_-]+$/.test(x);
const named = (x) => typeof x === "string" && x.trim();
const amount = (x) => Number.isFinite(x) && x >= 0;
function check(
  ok,
  message = "El archivo contiene registros incompletos o inválidos.",
) {
  if (!ok) throw Error(message);
}
function safe(value) {
  if (typeof value === "number") check(Number.isFinite(value));
  if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      check(!["__proto__", "prototype", "constructor"].includes(k));
      safe(v);
    }
}
function materials(row) {
  check(named(row.name) && Array.isArray(row.materials));
  for (const m of row.materials)
    check(
      named(m.name) &&
        ["g", "u", "kwh"].includes(m.unit) &&
        amount(m.per) &&
        (m.rate == null || amount(m.rate)),
    );
}
function validate(k, row) {
  check(row && typeof row === "object" && !Array.isArray(row));
  if (k !== "models") check(validId(row.id));
  if (k === "clients")
    check(
      named(row.Client) &&
        Object.values(row).every((v) => v == null || typeof v === "string"),
    );
  if (k === "stock")
    check(
      named(row.name) &&
        named(row.type) &&
        ["g", "u"].includes(row.unit) &&
        amount(row.qty) &&
        amount(row.min ?? 0),
    );
  if (k === "models") {
    materials(row);
    check(row.photo == null || typeof row.photo === "string");
    check(
      amount(row.price) &&
        (!row.photo ||
          /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(row.photo)),
    );
  }
  if (k === "orders" || k === "budgets") {
    check(
      ["string", "number"].includes(typeof row.number) &&
        validId(String(row.number ?? "")) &&
        row.lines?.length &&
        Array.isArray(row.lines) &&
        typeof row.client === "string",
    );
    for (const l of row.lines) {
      materials(l);
      check(validId(l.id) && amount(l.qty) && l.qty > 0 && amount(l.price));
      for (const key of [
        "done",
        "rings",
        "front",
        "back",
        "stage0",
        "stage1",
        "stage2",
        "depositCents",
      ])
        check(l[key] == null || amount(l[key]));
    }
    if (k === "orders") {
      orderBalance(row);
      check(
        validId(row.budgetId) &&
          Array.isArray(row.needs) &&
          ["Terminado", "En producción"].includes(row.status),
      );
      for (const n of row.needs) {
        check(validId(n.stockId) && amount(n.qty));
        if (n.deducted != null) check(amount(n.deducted) && n.deducted <= n.qty);
      }
    } else
      check(
        amount(row.total) &&
          ["Presupuesto", "Pedido confirmado"].includes(row.status),
      );
  }
}
export function pack(data, k) {
  const packet = { format, version: 1, section: k, records: data[k] };
  if (k === "budgets") packet.usedCodes = data.usedCodes;
  if (k === "orders") {
    const ids = new Set(
      data.orders.flatMap((o) => o.needs.map((n) => n.stockId)),
    );
    packet.materials = data.stock
      .filter((s) => ids.has(s.id))
      .map(({ id, name, unit, type }) => ({ id, name, unit, type }));
  }
  return packet;
}
function reservations(data) {
  const stock = new Map(data.stock.map((s) => [s.id, s]));
  for (const s of data.stock) s.reserved = 0;
  for (const o of data.orders)
    if (o.status !== "Terminado")
      for (const need of o.needs) {
        const s = stock.get(need.stockId);
        check(
          s,
          "Faltan materiales de un pedido activo. Importá primero el inventario.",
        );
        s.reserved = +(s.reserved + need.qty).toFixed(6);
      }
}
export function prepare(data, k, file, modelKey) {
  check(
    file?.format === format && file.version === 1,
    "Elegí una exportación por sección. Para una copia completa usá Configuración.",
  );
  check(file.section === k, "El archivo no corresponde a " + titles[k] + ".");
  safe(file);
  const next = structuredClone(data),
    rows = file.records;
  if (k === "settings") {
    check(
      rows &&
        ["machine", "watts", "error", "kwh", "kg"].every((key) =>
          amount(rows[key]),
        ) &&
        Object.values(rows).every((v) => typeof v === "string" || amount(v)),
    );
    next.settings = rows;
    return {
      next,
      message:
        "Se reemplazarán los datos del emprendimiento y los costos configurados.",
    };
  }
  check(
    Array.isArray(rows) && rows.length,
    "La copia no contiene registros para importar.",
  );
  const target = next[k],
    seen = new Set();
  let added = 0,
    updated = 0,
    extra = 0;
  const key = k === "models" ? modelKey : (r) => r.id;
  const stockName = (s) => s.name.trim().toLowerCase();
  const refs = new Map();
  if (k === "orders") {
    check(Array.isArray(file.materials));
    for (const ref of file.materials) {
      check(
        validId(ref.id) &&
          named(ref.name) &&
          named(ref.type) &&
          ["g", "u"].includes(ref.unit),
      );
      let local =
        next.stock.find((s) => s.id === ref.id) ||
        next.stock.find((s) => stockName(s) === stockName(ref));
      if (!local) {
        local = {
          id: ref.id,
          name: ref.name,
          type: ref.type,
          unit: ref.unit,
          qty: 0,
          min: 0,
          reserved: 0,
        };
        next.stock.push(local);
        extra++;
      }
      check(
        local.unit === ref.unit,
        "Hay un material con otra unidad de medida.",
      );
      refs.set(ref.id, local.id);
    }
  }
  for (const item of rows) {
    validate(k, item);
    const id = key(item);
    check(!seen.has(id), "La copia tiene registros duplicados.");
    seen.add(id);
    let index = target.findIndex((x) => key(x) === id);
    if (k === "stock") {
      check(
        !seen.has("name:" + stockName(item)),
        "La copia contiene materiales repetidos.",
      );
      seen.add("name:" + stockName(item));
      const byName = target.findIndex((x) => stockName(x) === stockName(item));
      if (index < 0 && byName >= 0) {
        index = byName;
        item.id = target[index].id;
      }
      check(
        byName < 0 || index === byName,
        "Hay dos materiales con el mismo nombre.",
      );
      if (index >= 0)
        check(
          target[index].unit === item.unit,
          "Conflicto de unidades en " + item.name,
        );
    }
    if (k === "orders") {
      for (const n of item.needs) n.stockId = refs.get(n.stockId) || n.stockId;
      check(
        !target.some((x) => x.budgetId === item.budgetId && x.id !== item.id),
        "Hay otro pedido para esa cotización.",
      );
    }
    if (k === "budgets" || k === "orders")
      check(
        !target.some((x) => x.id !== item.id && x.number === item.number),
        "El código ya corresponde a otro registro.",
      );
    if (index < 0) {
      target.push(item);
      added++;
    } else {
      target[index] = item;
      updated++;
    }
  }
  let note = "";
  if (k === "orders" || k === "stock") {
    reservations(next);
    note = " Se recalcularán las reservas de pedidos activos.";
    if (k === "orders")
      note +=
        " El stock físico no cambia. " +
        extra +
        " materiales nuevos con stock cero. Para trasladar existencias, importá Inventario.";
  }
  if (k === "orders" || k === "budgets") {
    const linked = new Set(next.orders.map((o) => o.budgetId));
    for (const b of next.budgets)
      if (linked.has(b.id)) b.status = "Pedido confirmado";
    const codes = k === "budgets" ? (file.usedCodes ?? []) : [];
    check(Array.isArray(codes) && codes.every((c) => validId(String(c))));
    next.usedCodes = [
      ...new Set([...next.usedCodes, ...codes, ...rows.map((x) => x.number)]),
    ];
  }
  return {
    next,
    message:
      added +
      " nuevos · " +
      updated +
      " coincidentes se actualizarán. Se conservan los demás registros." +
      note,
  };
}
