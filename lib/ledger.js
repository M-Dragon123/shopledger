var dates = require('./dates');

function round2(n) {
  return Math.round((Number(n) + 1e-9) * 100) / 100;
}

function findCustomer(db, id) {
  if (!id || !db.customers) return null;
  for (var i = 0; i < db.customers.length; i++) {
    if (db.customers[i].id == id) return db.customers[i];
  }
  return null;
}

exports.findCustomer = findCustomer;

exports.listCustomers = function (db) {
  return (db.customers || []).map(function (c) {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      type: c.type || 'Retail',
      gstin: c.gstin || '',
      creditLimit: c.creditLimit || 5000,
      openingBalance: c.openingBalance || 0,
      totalBilled: c.totalBilled || 0,
      totalSettled: c.totalSettled || 0,
      balance: round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0))
    };
  });
};

// Called when an order is placed with paymentMode === 'khata'
exports.chargeOrderToKhata = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer account not found for Khata billing' };

  var currentBalance = round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0));
  var projected = round2(currentBalance + Number(orderTotal));

  if (c.creditLimit && projected > c.creditLimit) {
    return {
      ok: false,
      error: 'Khata credit limit exceeded for ' + c.name + ' (Limit: ₹' + c.creditLimit + ', Projected: ₹' + projected.toFixed(2) + ')'
    };
  }

  c.totalBilled = round2((c.totalBilled || 0) + Number(orderTotal));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
  return { ok: true, customer: c };
};

exports.reverseOrderDebit = function (db, customerId, orderTotal) {
  var c = findCustomer(db, customerId);
  if (!c) return;
  c.totalBilled = Math.max(0, round2((c.totalBilled || 0) - Number(orderTotal)));
  c.balance = round2((c.openingBalance || 0) + c.totalBilled - (c.totalSettled || 0));
};

// Records a customer payment settling their outstanding Khata balance.
// FIX (Dec 2026): the browser sends the amount as a STRING (input
// value). The legacy code did `c.totalSettled = c.totalSettled + amount`,
// so "1200" + "500" became the string "1200500" and the balance became
// -Rs.11,98,067.99. The amount is now coerced to a number, validated,
// and rounded. Overpaying past a zero balance is also rejected -- a
// settlement may not exceed the outstanding balance.
exports.recordSettlement = function (db, customerId, amount, mode, note) {
  var c = findCustomer(db, customerId);
  if (!c) return { ok: false, error: 'Customer not found' };

  var amt = Number(amount);
  if (!isFinite(amt) || amt <= 0) {
    return { ok: false, error: 'Settlement amount must be greater than zero' };
  }
  amt = round2(amt);

  var balance = round2((c.openingBalance || 0) + (c.totalBilled || 0) - (c.totalSettled || 0));
  if (amt > balance) {
    return {
      ok: false,
      error: 'Settlement of ₹' + amt.toFixed(2) + ' exceeds the outstanding balance of ₹' +
        balance.toFixed(2) + ' for ' + c.name
    };
  }

  // Update customer ledger totals
  c.totalSettled = round2((c.totalSettled || 0) + amt);
  c.balance = round2((c.openingBalance || 0) + (c.totalBilled || 0) - c.totalSettled);

  var entry = {
    id: db.nextSettlementId++,
    customerId: c.id,
    customerName: c.name,
    date: dates.today(),
    amount: amt,
    mode: mode || 'upi',
    note: note || 'Khata settlement'
  };

  if (!db.settlements) db.settlements = [];
  db.settlements.unshift(entry);

  return {
    ok: true,
    settlement: entry,
    customer: c
  };
};

// NEW (Dec 2026): khata ageing. For every customer with money still
// owed, the age of the debt is measured from their oldest unpaid khata
// order. Buckets follow the usual shop-credit ageing: 0-30, 31-60,
// 61-90 and 90+ days. Customers whose balance comes only from an
// opening balance (no khata order on file) are reported with
// oldestUnpaidOrderDate null and bucket 'unknown' -- the shopkeeper
// should confirm the date rather than guess it.
exports.getKhataAging = function (db, asOf) {
  var today = asOf || dates.today();
  var customers = exports.listCustomers(db);
  var khataOrders = (db.orders || []).filter(function (o) {
    return o.paymentMode === 'khata' && (o.status || 'completed') !== 'cancelled' && o.customerId;
  });

  function bucketFor(ageDays) {
    if (ageDays == null) return 'unknown';
    if (ageDays <= 30) return '0-30';
    if (ageDays <= 60) return '31-60';
    if (ageDays <= 90) return '61-90';
    return '90+';
  }

  var rows = customers.map(function (c) {
    var oldest = null;
    for (var i = 0; i < khataOrders.length; i++) {
      if (khataOrders[i].customerId != c.id) continue;
      var key = dates.normalizeDateKey(khataOrders[i].date);
      if (!key) continue;
      if (oldest === null || key < oldest) oldest = key;
    }
    var ageDays = null;
    if (oldest) {
      ageDays = dates.daysBetween(oldest, today);
    }
    return {
      customerId: c.id,
      customerName: c.name,
      type: c.type || 'Retail',
      balance: c.balance,
      oldestUnpaidOrderDate: oldest,
      ageDays: ageDays,
      bucket: c.balance > 0 ? bucketFor(ageDays) : 'settled'
    };
  });

  var summary = { '0-30': 0, '31-60': 0, '61-90': 0, '90+': 0, unknown: 0 };
  rows.forEach(function (r) {
    if (r.balance > 0 && summary[r.bucket] != null) {
      summary[r.bucket] = Math.round((summary[r.bucket] + r.balance) * 100) / 100;
    }
  });

  return { asOf: today, rows: rows, summary: summary };
};
