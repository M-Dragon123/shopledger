var express = require('express');
var bodyParser = require('body-parser');
var path = require('path');

var config = require('./config');
var pkg = require('./package.json');
var store = require('./lib/store');
var orders = require('./lib/orders');
var invoice = require('./lib/invoice');
var pdf = require('./lib/pdf');

var productRoutes = require('./routes/products');
var orderRoutes = require('./routes/orders');
var customerRoutes = require('./routes/customers');
var reportRoutes = require('./routes/reports');

var app = express();
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', customerRoutes);
app.use('/api', reportRoutes);

// Added Nov 2021 (Neha): Printable HTML invoice view for the accountant
app.get('/orders/:id/invoice', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).send('Order not found');
  res.send(invoice.render(o));
});

// NEW (Dec 2026): downloadable PDF tax invoice. The legacy code left
// this as a commented-out stub ("never finished"). It renders a real
// PDF from the same single totals engine as the HTML invoice, so the
// PDF and the ledger always agree.
app.get('/api/orders/:id/pdf', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  var buf = pdf.renderInvoicePdf(o);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="INV-' + o.id + '.pdf"');
  res.setHeader('Content-Length', buf.length);
  res.send(buf);
});

if (require.main === module) {
  app.listen(config.port, function () {
    console.log('ShopLedger v' + pkg.version + ' listening on http://localhost:' + config.port);
  });
}

module.exports = app;
