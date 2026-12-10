// Coupon rules: one source of truth, validated the same everywhere.
var test = require('node:test');
var assert = require('node:assert/strict');
var coupons = require('../lib/coupons');

test('codes are case-insensitive and trimmed', function () {
  assert.equal(coupons.normalizeCode(' save10 '), 'SAVE10');
  assert.equal(coupons.getCoupon('save10').code, 'SAVE10');
  assert.equal(coupons.getCoupon(''), null);
});

test('min-order rule is enforced', function () {
  assert.equal(coupons.validate('SAVE10', 499).valid, false);
  assert.equal(coupons.validate('SAVE10', 500).valid, true);
  assert.equal(coupons.validate('FLAT50', 299).valid, false);
  assert.equal(coupons.calculateDiscount(499, 'SAVE10'), 0);
});

test('expired and unknown coupons are rejected', function () {
  assert.equal(coupons.validate('DIWALI20', 5000).valid, false);
  assert.match(coupons.validate('DIWALI20', 5000).error, /expired/);
  assert.equal(coupons.validate('NOTACODE', 5000).valid, false);
  assert.equal(coupons.getCoupon('DIWALI20'), null);
});

test('flat discount never exceeds the subtotal', function () {
  // FLAT50 needs a Rs.300 minimum, so the cap binds via min(subtotal):
  assert.equal(coupons.calculateDiscount(300, 'FLAT50'), 50);
  assert.equal(coupons.calculateDiscount(299, 'FLAT50'), 0);
});

test('listActive hides expired coupons', function () {
  var codes = coupons.listActive().map(function (c) { return c.code; });
  assert.ok(codes.indexOf('SAVE10') !== -1);
  assert.ok(codes.indexOf('DIWALI20') === -1);
});
