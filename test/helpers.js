// Shared helpers for the ShopLedger test suite (Node's built-in runner).
// Tests run against a throwaway copy of the seed database, never the
// live data/db.json.
var fs = require('fs');
var os = require('os');
var path = require('path');

var SEED_FILE = path.join(__dirname, '..', 'data', 'db.seed.json');

exports.seedDb = function () {
  return JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
};

// Write a fresh copy of the seed DB to a temp file and point the store
// at it. Must be called before any lib/store (or server) module is
// first required in the test process.
exports.useTempDb = function () {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-test-'));
  var file = path.join(dir, 'db.json');
  fs.writeFileSync(file, fs.readFileSync(SEED_FILE, 'utf8'));
  process.env.SHOPLEDGER_DB_FILE = file;
  return file;
};

// Require a lib module fresh (busts the require cache) -- needed when
// a test changes SHOPLEDGER_DB_FILE between requires.
exports.freshRequire = function (rel) {
  var full = require.resolve(path.join(__dirname, '..', rel));
  delete require.cache[full];
  return require(full);
};

exports.clone = function (o) {
  return JSON.parse(JSON.stringify(o));
};
