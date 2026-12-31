export function orderBalance(order) {
  let total = 0,
    legacy = 0;
  for (const line of order.lines) {
    const cents =
      Math.max(0, Math.round((line.qty * line.price + Number.EPSILON) * 100)) ||
      0;
    total += cents;
    legacy += line.paid
      ? cents
      : Math.min(cents, Math.max(0, Math.round(line.depositCents || 0)));
  }
  const { cash, transfer, unknown } = order.payment ?? {
    cash: 0,
    transfer: 0,
    unknown: legacy,
  };
  const received = cash + transfer + unknown;
  if (
    ![cash, transfer, unknown, total, received].every(
      (v) => Number.isSafeInteger(v) && v >= 0,
    ) ||
    received > total
  )
    throw Error("Revisá los importes del pedido.");
  return { cash, transfer, unknown, total, received, due: total - received };
}

// El ahorro se cubre antes de asignar ganancia, incluso en pedidos mixtos.
export function splitSale(sale, expenses) {
  const total = Math.round(sale * 100);
  const cost = Math.round(expenses * 100);
  const available = Math.max(0, total - cost);
  const savings = Math.min(cost, available);
  return [cost / 100, savings / 100, (available - savings) / 100];
}
