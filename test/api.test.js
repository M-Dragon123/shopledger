// End-to-end HTTP tests against the real Express app, using a
// throwaway copy of the seed database and a test admin key.
// Env vars MUST be set before requiring the server (store reads the
// DB path at module load).
var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var helpers = require('./helpers');

var DB_FILE = helpers.useTempDb();
process.env.SHOPLEDGER_ADMIN_KEY = 'test-admin-key';
var app = require('../server');

var server;
var BASE;

test.before(function () {
  return new Promise(function (resolve) {
    server = app.listen(0, function () {
      BASE = 'http://127.0.0.1:' + server.address().port;
      resolve();
    });
  });
});

test.after(function () {
  return new Promise(function (resolve) { server.close(resolve); });
});

function resetDb() {
  fs.writeFileSync(DB_FILE, fs.readFileSync(require('path').join(__dirname, '..', 'data', 'db.seed.json'), 'utf8'));
}

async function req(method, p, body, headers) {
  var res = await fetch(BASE + p, {
    method: method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, headers || {}),
    body: body ? JSON.stringify(body) : undefined
  });
  var text = await res.text();
  var json = null;
  try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
  return { status: res.status, json: json, text: text, headers: res.headers };
}

test('GET /api/products lists 12 products with GST slabs', async function () {
  resetDb();
  var r = await req('GET', '/api/products');
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 12);
  var rice = r.json.filter(function (p) { return p.id === 1; })[0];
  assert.equal(rice.gstPercent, 5);
  assert.equal(rice.sellable, 16);
});

test('buying the last unit of ghee now succeeds (B1)', async function () {
  resetDb();
  var r = await req('POST', '/api/orders', {
    items: [{ id: 6, qty: 1 }], paymentMode: 'cash'
  });
  assert.equal(r.status, 201);
  assert.equal(r.json.total, 504); // 450 + 12% GST
});

test('order then cancel restores stock (B2)', async function () {
  resetDb();
  var created = await req('POST', '/api/orders', {
    items: [{ id: 8, qty: 2 }], paymentMode: 'cash'
  });
  assert.equal(created.status, 201);
  var afterOrder = await req('GET', '/api/products');
  assert.equal(afterOrder.json.filter(function (p) { return p.id === 8; })[0].stock, 40);
  var cancelled = await req('POST', '/api/orders/' + created.json.id + '/cancel', { reason: 'test' });
  assert.equal(cancelled.status, 200);
  assert.equal(cancelled.json.status, 'cancelled');
  var afterCancel = await req('GET', '/api/products');
  assert.equal(afterCancel.json.filter(function (p) { return p.id === 8; })[0].stock, 42);
});

test('invoice HTML has no reconciliation warning and PDF downloads (B3)', async function () {
  resetDb();
  var html = await req('GET', '/orders/1001/invoice');
  assert.equal(html.status, 200);
  assert.ok(html.text.indexOf('Reconciliation Notice') === -1);
  assert.ok(html.text.indexOf('676.90') !== -1);
  var pdfRes = await fetch(BASE + '/api/orders/1001/pdf');
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.headers.get('content-type').indexOf('application/pdf') !== -1);
  var buf = Buffer.from(await pdfRes.arrayBuffer());
  assert.ok(buf.toString('latin1').indexOf('%PDF-1.4') === 0);
  var missing = await fetch(BASE + '/api/orders/9999/pdf');
  assert.equal(missing.status, 404);
});

test('khata settlement with a string amount no longer corrupts the ledger (B6)', async function () {
  resetDb();
  var r = await req('POST', '/api/customers/1/settle', { amount: '500', mode: 'upi', note: 'test' });
  assert.equal(r.status, 201);
  assert.equal(r.json.customer.totalSettled, 1700);
  assert.equal(r.json.customer.balance, 732.01);
  var over = await req('POST', '/api/customers/1/settle', { amount: 99999, mode: 'upi' });
  assert.equal(over.status, 400);
});

test('admin endpoints require the env key (B7)', async function () {
  resetDb();
  var noKey = await req('GET', '/api/admin/export');
  assert.equal(noKey.status, 403);
  var wrongKey = await req('GET', '/api/admin/export?key=not-the-admin-key');
  assert.equal(wrongKey.status, 403);
  var ok = await req('GET', '/api/admin/export?key=test-admin-key');
  assert.equal(ok.status, 200);
  assert.equal(ok.json.products.length, 12);
  var backup = await fetch(BASE + '/api/admin/backup?key=test-admin-key');
  assert.equal(backup.status, 200);
  assert.ok(backup.headers.get('content-disposition').indexOf('shopledger-backup.json') !== -1);
});

test('alerts, CSV export, reconciliation and dashboard endpoints', async function () {
  resetDb();
  var alerts = await req('GET', '/api/alerts');
  assert.equal(alerts.status, 200);
  assert.equal(alerts.json.alerts.length, 4);
  assert.equal(alerts.json.alerts[0].status, 'out');
  var csv = await req('GET', '/api/reports/orders.csv');
  assert.equal(csv.status, 200);
  assert.ok(csv.text.indexOf('order_id,date,customer') === 0);
  assert.ok(csv.text.indexOf('1001,') !== -1);
  var recon = await req('GET', '/api/reports/gst-reconciliation');
  assert.equal(recon.json.mismatchCount, 0);
  var dash = await req('GET', '/api/reports/dashboard');
  assert.equal(dash.json.summary.grossRevenue, 8578.72);
  assert.equal(dash.json.summary.lowStockAlerts.length, 4);
  var customers = await req('GET', '/api/customers');
  assert.equal(customers.json.customers.length, 5);
  assert.ok(customers.json.aging);
  assert.equal(customers.json.aging.summary['90+'], 5033.51);
});

test('admin reset restores the seed database', async function () {
  resetDb();
  await req('POST', '/api/orders', { items: [{ id: 6, qty: 1 }], paymentMode: 'cash' });
  var before = await req('GET', '/api/products');
  assert.equal(before.json.filter(function (p) { return p.id === 6; })[0].stock, 0);
  var reset = await req('POST', '/api/admin/reset?key=test-admin-key', {});
  assert.equal(reset.status, 200);
  var after = await req('GET', '/api/products');
  assert.equal(after.json.filter(function (p) { return p.id === 6; })[0].stock, 1);
});
