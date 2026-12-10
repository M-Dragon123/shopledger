var config = require('../config');

function find(products, id) {
  for (var i = 0; i < products.length; i++) {
    if (products[i].id == id) return products[i];
  }
  return null;
}

exports.find = find;

// Vikram (2021-06): sellable stock excludes units held for wholesale quotes
function getSellableStock(product) {
  if (!product) return 0;
  var reserved = Number(product.reserved || 0);
  return Math.max(0, Number(product.stock || 0) - reserved);
}

exports.getSellableStock = getSellableStock;

// returns {ok: true} or {ok: false, msg: '...'}
exports.check = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (!p) return { ok: false, msg: 'Unknown product ' + items[i].id };

    var sellable = getSellableStock(p);
    // FIX (Dec 2026): legacy used `qty >= sellable`, so buying the last
    // sellable unit was refused as "out of stock". Buying exactly what
    // is sellable is valid; only more than sellable is refused.
    if (items[i].qty > sellable) {
      return {
        ok: false,
        msg: p.name + ' is out of stock (' + sellable + ' sellable available)'
      };
    }
  }
  return { ok: true };
};

// Deducts committed order quantities from physical stock
exports.reserve = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var p = find(products, items[i].id);
    if (p) {
      p.stock -= Number(items[i].qty);
    }
  }
};

// Releases held units back to inventory (e.g. when an order is cancelled).
// FIX (Dec 2026): the legacy code looked up `items[i].productId`, but
// order line items carry `id`, so the lookup never matched and nothing
// was ever released. It also decremented `reserved` while `reserve()`
// deducts from `stock`, so even a matching lookup restored the wrong
// field. Release now mirrors reserve(): it adds the quantity back to
// physical `stock`, keyed by `id` (with `productId` kept as a fallback).
exports.release = function (products, items) {
  for (var i = 0; i < items.length; i++) {
    var key = items[i].id != null ? items[i].id : items[i].productId;
    var p = find(products, key);
    if (!p) continue;
    p.stock = Number(p.stock || 0) + Number(items[i].qty);
  }
};

exports.summarize = function (products) {
  var totalSkus = products.length;
  var outOfStockCount = 0;
  var lowStockCount = 0;
  var totalValuation = 0;

  for (var i = 0; i < products.length; i++) {
    var p = products[i];
    var sellable = getSellableStock(p);
    var reorder = p.reorderLevel || config.inventory.defaultReorderLevel;

    totalValuation += Number(p.stock || 0) * Number(p.price || 0);
    if (sellable === 0) {
      outOfStockCount++;
    } else if (sellable <= reorder) {
      lowStockCount++;
    }
  }

  return {
    totalSkus: totalSkus,
    outOfStockCount: outOfStockCount,
    lowStockCount: lowStockCount,
    totalValuation: Math.round(totalValuation * 100) / 100
  };
};

// NEW (Dec 2026): reorder alerts for the shopkeeper. Every SKU at or
// below its reorder level is listed, most urgent first, with a suggested
// purchase quantity that would bring sellable stock up to twice the
// reorder level.
exports.getLowStockAlerts = function (products) {
  var alerts = [];
  for (var i = 0; i < products.length; i++) {
    var p = products[i];
    var sellable = getSellableStock(p);
    var reorder = p.reorderLevel || config.inventory.defaultReorderLevel;
    if (sellable > reorder) continue;
    alerts.push({
      id: p.id,
      sku: p.sku || ('SKU-' + p.id),
      name: p.name,
      category: p.category || 'General',
      unit: p.unit || 'unit',
      price: p.price,
      stock: p.stock,
      reserved: p.reserved || 0,
      sellable: sellable,
      reorderLevel: reorder,
      status: sellable === 0 ? 'out' : 'low',
      suggestedQty: Math.max(0, reorder * 2 - sellable),
      suggestedCost: Math.round(Math.max(0, reorder * 2 - sellable) * Number(p.price || 0) * 100) / 100
    });
  }
  alerts.sort(function (a, b) {
    if (a.sellable !== b.sellable) return a.sellable - b.sellable;
    return a.name < b.name ? -1 : 1;
  });
  return alerts;
};
