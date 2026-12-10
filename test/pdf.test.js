// PDF invoice: a real, well-formed PDF document.
var test = require('node:test');
var assert = require('node:assert/strict');
var helpers = require('./helpers');
var pdf = require('../lib/pdf');

test('renderInvoicePdf returns a valid PDF for a seed order', function () {
  var db = helpers.seedDb();
  var buf = pdf.renderInvoicePdf(db.orders[0]);
  var text = buf.toString('latin1');
  assert.ok(text.indexOf('%PDF-1.4') === 0);
  assert.ok(text.indexOf('INV-1001') !== -1);
  assert.ok(text.indexOf('INVOICE TOTAL') !== -1);
  assert.ok(text.indexOf('676.90') !== -1);
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});
