// Invoice: one totals engine -- the printed invoice must equal the ledger.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('invoice figures equal the recorded order for every seed order', function () {
  var db = helpers.seedDb();
  db.orders.forEach(function (o) {
    if (o.status === 'cancelled') return;
    var fig = invoice.computeInvoiceFigures(o);
    assert.equal(fig.subtotal, o.subtotal, 'order ' + o.id + ' subtotal');
    assert.equal(fig.discount, o.discount, 'order ' + o.id + ' discount');
    assert.equal(fig.tax, o.tax, 'order ' + o.id + ' tax');
    assert.equal(fig.total, o.total, 'order ' + o.id + ' total');
    assert.equal(Math.round((fig.cgst + fig.sgst) * 100) / 100, fig.tax);
  });
});

test('invoice uses HSN slabs, not the 18% default', function () {
  var db = helpers.seedDb();
  var o = db.orders[0]; // #1001: chai 18% + dal 5%, no coupon
  var fig = invoice.computeInvoiceFigures(o);
  assert.equal(fig.rows[0].gstPercent, 18);
  assert.equal(fig.rows[1].gstPercent, 5);
  assert.equal(fig.tax, 66.9);
});

test('GST reconciliation finds zero mismatches on the seed data', function () {
  var db = helpers.seedDb();
  var recon = reports.getGstReconciliation(db);
  assert.equal(recon.totalChecked, 8);
  assert.equal(recon.mismatchCount, 0);
  assert.equal(recon.totalDelta, 0);
});

test('rendered invoice has no reconciliation warning for seed orders', function () {
  var db = helpers.seedDb();
  var html = invoice.render(db.orders[0]);
  assert.ok(html.indexOf('Tax Invoice') !== -1);
  assert.ok(html.indexOf('Reconciliation Notice') === -1);
  assert.ok(html.indexOf('INV-1001') !== -1);
});
