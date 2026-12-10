// Khata ledger: settlements, credit limits, ageing.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var ledger = require('../lib/ledger');

test('a string amount settles correctly (browser sends strings)', function () {
  var db = helpers.seedDb();
  var res = ledger.recordSettlement(db, 1, '500', 'upi', 'test');
  assert.equal(res.ok, true);
  var c = ledger.findCustomer(db, 1);
  assert.equal(typeof c.totalSettled, 'number');
  assert.equal(c.totalSettled, 1700);
  assert.equal(c.balance, 732.01);
});

test('invalid settlement amounts are rejected', function () {
  var db = helpers.seedDb();
  assert.equal(ledger.recordSettlement(db, 1, 0, 'upi').ok, false);
  assert.equal(ledger.recordSettlement(db, 1, -50, 'upi').ok, false);
  assert.equal(ledger.recordSettlement(db, 1, 'not-a-number', 'upi').ok, false);
  assert.equal(ledger.recordSettlement(db, 999, 100, 'upi').ok, false);
});

test('overpaying past a zero balance is rejected', function () {
  var db = helpers.seedDb();
  // Meera owes 1232.01.
  var res = ledger.recordSettlement(db, 1, 2000, 'upi', 'overpay');
  assert.equal(res.ok, false);
  assert.match(res.error, /exceeds the outstanding balance/);
  assert.equal(ledger.findCustomer(db, 1).balance, 1232.01);
});

test('settling the exact balance zeroes the account', function () {
  var db = helpers.seedDb();
  var res = ledger.recordSettlement(db, 1, 1232.01, 'upi', 'full');
  assert.equal(res.ok, true);
  assert.equal(ledger.findCustomer(db, 1).balance, 0);
});

test('khata credit limit blocks an over-limit order', function () {
  var db = helpers.seedDb();
  // Meera: balance 1232.01, limit 5000. A 4000 order would project 5232.01.
  var res = ledger.chargeOrderToKhata(db, 1, 4000);
  assert.equal(res.ok, false);
  assert.match(res.error, /credit limit exceeded/);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 3000).ok, true);
  assert.equal(ledger.findCustomer(db, 1).balance, 4232.01);
});

test('khata ageing buckets by oldest unpaid order', function () {
  var db = helpers.seedDb();
  var aging = ledger.getKhataAging(db, '01/04/2022');
  var byId = {};
  aging.rows.forEach(function (r) { byId[r.customerId] = r; });
  // Meera's oldest khata order is 28/12/2021 -> 94 days before 01/04/2022.
  assert.equal(byId[1].bucket, '90+');
  assert.equal(byId[1].oldestUnpaidOrderDate, '2021-12-28');
  // Priya has no balance and no khata orders.
  assert.equal(byId[3].bucket, 'settled');
  // Summary adds up to the total receivable.
  var total = Object.keys(aging.summary).reduce(function (s, k) { return s + aging.summary[k]; }, 0);
  assert.equal(Math.round(total * 100) / 100, 5153.51);
});
