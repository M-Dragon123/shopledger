// Dashboard summary numbers against the seed data.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var reports = require('../lib/reports');

test('dashboard summary matches hand-computed seed figures', function () {
  var db = helpers.seedDb();
  var s = reports.getDashboardSummary(db);
  assert.equal(s.grossRevenue, 8578.72);
  assert.equal(s.totalTaxCollected, 731.22);
  assert.equal(s.totalDiscountGiven, 412.5);
  assert.equal(s.totalOrders, 8);
  assert.equal(s.activeOrdersCount, 8);
  assert.equal(s.pendingCount, 1);
  assert.equal(s.cancelledCount, 0);
  assert.equal(s.totalKhataReceivable, 5153.51);
  assert.equal(s.reconciliationMismatchCount, 0);
  assert.equal(s.inventory.totalSkus, 12);
  assert.equal(s.inventory.outOfStockCount, 1);
  assert.equal(s.lowStockAlerts.length, 4);
  // Seed orders are from 2021-22, so every dated khata debt is 90+ days
  // old as of today; Anil's balance has no khata order on file (unknown).
  assert.equal(s.khataAging['90+'], 5033.51);
  assert.equal(s.khataAging.unknown, 120);
});
