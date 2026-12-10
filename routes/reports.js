var express = require('express');
var fs = require('fs');
var path = require('path');
var config = require('../config');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var reports = require('../lib/reports');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');

var router = express.Router();

function requireAdmin(req, res) {
  // FIX (Dec 2026): the admin key used to be hardcoded in config.js.
  // It now comes from SHOPLEDGER_ADMIN_KEY; when unset, every admin
  // endpoint refuses instead of silently accepting a public key.
  if (!config.adminKey) {
    res.status(403).json({ error: 'Admin key is not configured (set SHOPLEDGER_ADMIN_KEY)' });
    return false;
  }
  if (req.query.key !== config.adminKey) {
    res.sendStatus(403);
    return false;
  }
  return true;
}

router.get('/reports/dashboard', function (req, res) {
  var db = store.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', function (req, res) {
  var db = store.read();
  res.json(reports.getGstReconciliation(db));
});

// NEW (Dec 2026): reorder alerts -- every SKU at or below its reorder
// level, most urgent first, with a suggested purchase quantity.
router.get('/alerts', function (req, res) {
  var db = store.read();
  res.json({
    alerts: inventory.getLowStockAlerts(db.products || []),
    summary: inventory.summarize(db.products || [])
  });
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var rawItems = body.items || [];
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    var p = null;
    for (var j = 0; j < db.products.length; j++) {
      if (db.products[j].id == rawItems[i].id) {
        p = db.products[j];
        break;
      }
    }
    if (p && rawItems[i].qty > 0) {
      resolved.push({
        id: p.id,
        name: p.name,
        hsn: p.hsn,
        price: p.price,
        qty: Number(rawItems[i].qty)
      });
    }
  }

  var sub = pricing.subtotal(resolved);
  var code = coupons.normalizeCode(body.coupon);
  var couponStatus = coupons.validate(code, sub);
  var totals = pricing.computeTotals(resolved, couponStatus.valid ? code : '');

  res.json({
    totals: totals,
    couponStatus: couponStatus
  });
});

// NEW (Dec 2026): orders as CSV for the accountant / Tally import.
router.get('/reports/orders.csv', function (req, res) {
  var db = store.read();
  var lines = ['order_id,date,customer,payment_mode,status,coupon,subtotal,discount,tax,total'];
  (db.orders || []).forEach(function (o) {
    function csv(v) {
      var s = String(v == null ? '' : v);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    lines.push([
      o.id, o.date, csv(o.customer || 'Walk-in'), o.paymentMode || '',
      o.status || '', o.coupon || '', o.subtotal, o.discount, o.tax, o.total
    ].join(','));
  });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="shopledger-orders.csv"');
  res.send(lines.join('\n') + '\n');
});

router.get('/admin/export', function (req, res) {
  if (!requireAdmin(req, res)) return;
  res.json(store.read());
});

// NEW (Dec 2026): download the live database file as a backup.
router.get('/admin/backup', function (req, res) {
  if (!requireAdmin(req, res)) return;
  var db = store.read();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="shopledger-backup.json"');
  res.send(JSON.stringify(db, null, 2));
});

// NEW (Dec 2026): restore the database from the shipped seed copy
// (data/db.seed.json -- the original workshop data). Useful for demos
// and for recovering from a bad day at the counter. Admin-key gated.
router.post('/admin/reset', function (req, res) {
  if (!requireAdmin(req, res)) return;
  var seedFile = path.join(__dirname, '..', 'data', 'db.seed.json');
  var seed;
  try {
    seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
  } catch (e) {
    return res.status(500).json({ error: 'Seed file is missing or unreadable' });
  }
  store.write(seed);
  var db = store.read();
  store.appendAudit(db, 'ADMIN_RESET', 'Database restored from seed by admin');
  store.write(db);
  res.json({ ok: true, message: 'Database restored from seed data' });
});

module.exports = router;
