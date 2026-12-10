// Orders: newest-first sort, date filters, cancel restores stock + khata.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var ordersLib = require('../lib/orders');
var inventory = require('../lib/inventory');
var ledger = require('../lib/ledger');

test('orders list newest first by real date', function () {
  var db = helpers.seedDb();
  var ids = ordersLib.list(db, {}).map(function (o) { return o.id; });
  assert.deepEqual(ids, [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('date filter uses calendar dates, not string compare', function () {
  var db = helpers.seedDb();
  var ids = ordersLib.list(db, { from: '2022-02-01' }).map(function (o) { return o.id; });
  // Only Feb-Mar 2022 orders; the Dec 2021 order must NOT leak in.
  assert.deepEqual(ids, [1008, 1007, 1006, 1005]);
  var jan = ordersLib.list(db, { from: '2022-01-01', to: '2022-01-31' })
    .map(function (o) { return o.id; });
  // #1004 is 30/01/2022, #1003 is 14/01/2022, #1002 is 05/01/2022.
  assert.deepEqual(jan, [1004, 1003, 1002]);
});

test('cancel restores stock and reverses the khata debit', function () {
  var db = helpers.seedDb();
  var chai = db.products.filter(function (p) { return p.id === 8; })[0];
  inventory.reserve(db.products, [{ id: 8, qty: 2 }]);
  assert.equal(chai.stock, 40);
  var order = {
    id: 2001, date: '10/12/2026', customer: 'Meera Joshi', customerId: 1,
    paymentMode: 'khata', status: 'completed',
    items: [{ id: 8, qty: 2 }], coupon: '', subtotal: 280, discount: 0,
    tax: 50.4, total: 330.4
  };
  db.orders.push(order);
  ledger.chargeOrderToKhata(db, 1, 330.4);
  assert.equal(ledger.findCustomer(db, 1).balance, 1562.41);
  var res = ordersLib.cancel(db, 2001, 'test cancel');
  assert.equal(res.ok, true);
  assert.equal(chai.stock, 42);
  assert.equal(ledger.findCustomer(db, 1).balance, 1232.01);
  assert.equal(ordersLib.cancel(db, 2001, 'again').ok, false);
});
