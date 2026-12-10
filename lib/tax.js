var config = require('../config');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

exports.round2 = round2;

// Resolves the GST rate (as a decimal, e.g. 0.05, 0.12, 0.18) for a product or order line item
exports.getRateForItem = function (item) {
  if (!item) return config.tax.defaultRate;

  if (typeof item.gstRate === 'number' && !isNaN(item.gstRate)) {
    return item.gstRate > 1 ? item.gstRate / 100 : item.gstRate;
  }

  if (item.hsn) {
    var hsn = String(item.hsn);
    var slabs = config.tax.hsnSlabs || {};
    // FIX (Dec 2026): the legacy code only matched the full HSN string
    // against the slab keys, so a full 8-digit HSN such as '10063090'
    // (rice) fell through to the 18% default. Slabs are keyed by the
    // 4-digit HSN chapter heading, so match the longest slab prefix.
    var bestKey = null;
    var keys = Object.keys(slabs);
    for (var i = 0; i < keys.length; i++) {
      if (hsn.indexOf(keys[i]) === 0 && (bestKey === null || keys[i].length > bestKey.length)) {
        bestKey = keys[i];
      }
    }
    if (bestKey !== null && slabs[bestKey] != null) {
      return slabs[bestKey] / 100;
    }
  }

  return config.tax.defaultRate;
};

exports.getSlabPercent = function (item) {
  return Math.round(exports.getRateForItem(item) * 100);
};

// Intra-state Maharashtra supply splits GST equally into CGST + SGST
exports.splitCgstSgst = function (taxAmount) {
  var half = round2(taxAmount / 2);
  var remainder = round2(taxAmount - half);
  return {
    cgst: half,
    sgst: remainder
  };
};
