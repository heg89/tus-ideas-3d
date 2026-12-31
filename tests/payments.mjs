import assert from "node:assert/strict";
import { orderBalance, splitSale } from "../src/payments.js";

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

assert.deepEqual(splitSale(8250, 3500), [3500, 3500, 1250]);
assert.deepEqual(splitSale(6000, 3500), [3500, 2500, 0]);
assert.deepEqual(splitSale(7000, 3500), [3500, 3500, 0]);
assert.deepEqual(splitSale(3500, 3500), [3500, 0, 0]);
assert.deepEqual(splitSale(3000, 3500), [3500, 0, 0]);
assert.deepEqual(splitSale(430500, 185366.61), [185366.61, 185366.61, 59766.78]);
