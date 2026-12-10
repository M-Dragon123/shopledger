// Inventory: stock checks, reserve/release round-trip, reorder alerts.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var inventory = require('../lib/inventory');

test('buying exactly the sellable stock is allowed (was refused)', function () {
  var db = helpers.seedDb();
  // Ghee: stock 1, reserved 0 -> sellable 1.
  assert.deepEqual(inventory.check(db.products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(db.products, [{ id: 6, qty: 2 }]).ok, false);
});

test('reserved units are not sellable', function () {
  var db = helpers.seedDb();
  // Chilli powder: stock 4, reserved 3 -> sellable 1.
  assert.equal(inventory.getSellableStock(db.products[10]), 1);
  assert.equal(inventory.check(db.products, [{ id: 11, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(db.products, [{ id: 11, qty: 1 }]), { ok: true });
});

test('reserve then release restores the exact stock (cancel flow)', function () {
  var db = helpers.seedDb();
  var chai = db.products.filter(function (p) { return p.id === 8; })[0];
  assert.equal(chai.stock, 42);
  inventory.reserve(db.products, [{ id: 8, qty: 2 }]);
  assert.equal(chai.stock, 40);
  inventory.release(db.products, [{ id: 8, qty: 2 }]);
  assert.equal(chai.stock, 42);
});

test('low-stock alerts cover out-of-stock and below-reorder SKUs', function () {
  var db = helpers.seedDb();
  var alerts = inventory.getLowStockAlerts(db.products);
  var byId = {};
  alerts.forEach(function (a) { byId[a.id] = a; });
  assert.equal(byId[10].status, 'out'); // jaggery, stock 0
  assert.equal(byId[10].suggestedQty, 30); // reorder 15 x 2 - 0
  assert.equal(byId[6].status, 'low'); // ghee, sellable 1 <= reorder 5
  assert.equal(byId[6].suggestedQty, 9);
  assert.equal(byId[1], undefined); // rice, sellable 16 > reorder 10
  assert.ok(alerts[0].sellable <= alerts[alerts.length - 1].sellable);
});

test('summarize counts match the seed data', function () {
  var db = helpers.seedDb();
  var s = inventory.summarize(db.products);
  assert.equal(s.totalSkus, 12);
  assert.equal(s.outOfStockCount, 1); // jaggery
  assert.equal(s.lowStockCount, 3); // ghee, groundnut oil, chilli powder
});
