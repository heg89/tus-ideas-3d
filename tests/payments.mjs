import assert from "node:assert/strict";
import { orderBalance } from "../src/payments.js";

const lines = [
  { qty: 2, price: 500, paid: true, depositCents: 10000 },
  { qty: 1, price: 800, paid: false, depositCents: 20000 },
];
assert.deepEqual(orderBalance({ lines }), {
  cash: 0, transfer: 0, unknown: 120000,
  total: 180000, received: 120000, due: 60000,
});
const payment = { cash: 30000, transfer: 30000, unknown: 120000 };
assert.equal(orderBalance({ lines, payment }).due, 0);
payment.cash++;
assert.throws(() => orderBalance({ lines, payment }));
console.log("Cobros anteriores, pago mixto y límite del total OK");
