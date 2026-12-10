// Date utilities for ShopLedger (Indian DD/MM/YYYY display format).
//
// FIX (Dec 2026): the legacy code compared DD/MM/YYYY strings directly
// ("28/12/2021" >= "01/02/2022" is true as a string compare), so date
// filters and the newest-first order sort were wrong across months.
// All comparisons now go through an ISO YYYY-MM-DD key, which sorts
// and compares chronologically. Display format stays DD/MM/YYYY.

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts DD/MM/YYYY or YYYY-MM-DD and returns an ISO YYYY-MM-DD key
// suitable for string comparison and sorting. Returns '' for bad input.
exports.normalizeDateKey = function (str) {
  var d = exports.parseDate(str);
  if (!d) return '';
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
};

// Parse DD/MM/YYYY or YYYY-MM-DD into a local Date, or null.
exports.parseDate = function (str) {
  if (!str) return null;
  var s = String(str).trim();
  var p;
  if (s.indexOf('-') !== -1) {
    p = s.split('-');
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }
  p = s.split('/');
  if (p.length !== 3) return null;
  var d2 = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
  return isNaN(d2.getTime()) ? null : d2;
};

// Whole days from date A to date B (B - A), using calendar days.
exports.daysBetween = function (a, b) {
  var da = exports.parseDate(a);
  var db = exports.parseDate(b);
  if (!da || !db) return null;
  var msPerDay = 24 * 60 * 60 * 1000;
  var startA = new Date(da.getFullYear(), da.getMonth(), da.getDate()).getTime();
  var startB = new Date(db.getFullYear(), db.getMonth(), db.getDate()).getTime();
  return Math.round((startB - startA) / msPerDay);
};

// Indian financial year: April-March, e.g. 2026-04-01 -> FY26-27.
exports.getFiscalYear = function (dateStr) {
  var key = exports.normalizeDateKey(dateStr);
  var parts = key ? key.split('-') : [];
  var year, month;
  if (parts.length === 3) {
    year = parseInt(parts[0], 10);
    month = parseInt(parts[1], 10);
  } else {
    // FIX: legacy code fell back to a hardcoded 'FY21-22'.
    var now = new Date();
    year = now.getFullYear();
    month = now.getMonth() + 1;
  }
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
