var fs = require('fs');
var path = require('path');

// The DB file can be overridden for tests:
//   SHOPLEDGER_DB_FILE=/tmp/test-db.json npm start
var DB_FILE = process.env.SHOPLEDGER_DB_FILE ||
  path.join(__dirname, '..', 'data', 'db.json');

function ensureStructure(db) {
  if (!db.products) db.products = [];
  if (!db.orders) db.orders = [];
  if (!db.customers) db.customers = [];
  if (!db.settlements) db.settlements = [];
  if (!db.auditLog) db.auditLog = [];
  if (!db.nextOrderId) db.nextOrderId = 1001;
  if (!db.nextSettlementId) db.nextSettlementId = 501;
  return db;
}

exports.dbFile = DB_FILE;

exports.read = function () {
  var raw = fs.readFileSync(DB_FILE, 'utf8');
  var parsed = JSON.parse(raw);
  return ensureStructure(parsed);
};

// FIX (Dec 2026): the legacy code wrote db.json in place, so a crash
// mid-write could corrupt the shop's only copy of its data. Writes are
// now atomic: write to a temp file in the same directory, fsync it,
// then rename over the live file.
exports.write = function (db) {
  ensureStructure(db);
  var tmp = DB_FILE + '.tmp.' + process.pid;
  var fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, JSON.stringify(db, null, 2));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  fs.renameSync(tmp, DB_FILE);
};

exports.appendAudit = function (db, action, details) {
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    ts: new Date().toISOString(),
    action: action,
    details: details || ''
  });
  if (db.auditLog.length > 100) {
    db.auditLog = db.auditLog.slice(0, 100);
  }
};
