// GST slab resolution, including full 8-digit HSN codes.
var test = require('node:test');
var assert = require('node:assert/strict');
var tax = require('../lib/tax');

test('4-digit HSN codes resolve to their slab', function () {
  assert.equal(tax.getSlabPercent({ hsn: '1006' }), 5); // rice
  assert.equal(tax.getSlabPercent({ hsn: '0405' }), 12); // ghee
  assert.equal(tax.getSlabPercent({ hsn: '0902' }), 18); // tea
});

test('full 8-digit HSN codes resolve by chapter prefix (was 18% default)', function () {
  assert.equal(tax.getSlabPercent({ hsn: '10063090' }), 5); // rice
  assert.equal(tax.getSlabPercent({ hsn: '04051000' }), 12); // ghee
  assert.equal(tax.getSlabPercent({ hsn: '09023010' }), 18); // tea
});

test('explicit gstRate still wins, unknown HSN falls back to 18%', function () {
  assert.equal(tax.getSlabPercent({ hsn: '9999' }), 18);
  assert.equal(tax.getSlabPercent({}), 18);
  assert.equal(tax.getSlabPercent({ gstRate: 5 }), 5);
  assert.equal(tax.getSlabPercent({ gstRate: 0.12 }), 12);
  assert.equal(tax.getSlabPercent(null), 18);
});

test('CGST/SGST split is an exact half split', function () {
  assert.deepEqual(tax.splitCgstSgst(100), { cgst: 50, sgst: 50 });
  var s = tax.splitCgstSgst(66.9);
  assert.equal(Math.round((s.cgst + s.sgst) * 100) / 100, 66.9);
});
