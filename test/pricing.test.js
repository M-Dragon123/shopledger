// Pricing: HSN slabs on post-discount value, apportioned coupons.
var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');

test('rice 5% + tea 18% with SAVE10 apportioned across lines', function () {
  // Rice 640 x1 (5%) + tea 140 x2 (18%) = 920 subtotal.
  // SAVE10 = 10% of 920 = 92 discount (under the 150 cap).
  // Taxable: rice 640-64=576 @5% = 28.80; tea 280-28=252 @18% = 45.36.
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 8, name: 'Chai', hsn: '0902', price: 140, qty: 2 }
  ];
  var t = pricing.computeTotals(items, 'SAVE10');
  assert.equal(t.subtotal, 920);
  assert.equal(t.discount, 92);
  assert.equal(t.taxable, 828);
  assert.equal(t.tax, 74.16);
  assert.equal(t.cgst, 37.08);
  assert.equal(t.sgst, 37.08);
  assert.equal(t.total, 902.16);
  assert.equal(t.lines[0].gstPercent, 5);
  assert.equal(t.lines[1].gstPercent, 18);
});

test('SAVE10 discount is capped at Rs.150', function () {
  var items = [{ id: 5, name: 'Oil', hsn: '1508', price: 1120, qty: 2 }];
  var t = pricing.computeTotals(items, 'SAVE10');
  assert.equal(t.subtotal, 2240);
  assert.equal(t.discount, 150);
});

test('no coupon means no discount and full-slab tax', function () {
  var items = [{ id: 2, name: 'Dal', hsn: '0713', price: 165, qty: 2 }];
  var t = pricing.computeTotals(items, '');
  assert.equal(t.subtotal, 330);
  assert.equal(t.discount, 0);
  assert.equal(t.tax, 16.5);
  assert.equal(t.total, 346.5);
});

test('expired/invalid coupons give zero discount', function () {
  var items = [{ id: 2, name: 'Dal', hsn: '0713', price: 165, qty: 10 }];
  assert.equal(pricing.computeTotals(items, 'DIWALI20').discount, 0);
  assert.equal(pricing.computeTotals(items, 'NOPE').discount, 0);
});
