// Minimal PDF invoice generator -- no dependencies.
//
// The legacy code left /api/orders/:id/pdf as a commented-out stub
// ("never finished"). This module renders a real, downloadable PDF
// tax invoice using only the Node standard library: a single page,
// Helvetica, plain text lines, and a hand-built cross-reference table.
// Amounts are shown as "Rs." because the rupee sign is not in the
// WinAnsi encoding of the standard 14 PDF fonts.

var config = require('../config');
var invoice = require('./invoice');

function sanitize(s) {
  return String(s == null ? '' : s)
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function money(n) {
  return 'Rs. ' + Number(n || 0).toFixed(2);
}

// Build a minimal one-page PDF document from an array of text lines.
// Each line is { text, size, bold }.
function buildPdf(lines) {
  var content = 'BT\n';
  var y = 780;
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    var size = line.size || 11;
    content += '/F1 ' + size + ' Tf\n';
    content += '50 ' + y + ' Td\n';
    content += '(' + sanitize(line.text) + ') Tj\n';
    // Move back to the left margin and down for the next line.
    content += '-0 ' + (-(size + 8)) + ' Td\n';
    y -= (size + 8);
    // Reset the text position: after the relative move above we are at
    // x=50 again, so the next absolute Td is relative to the current
    // point -- to keep this simple we re-issue an absolute move below.
    content += 'ET\nBT\n';
  }
  content += 'ET\n';

  var objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objects[3] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ' +
    '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
  objects[5] = '<< /Length ' + Buffer.byteLength(content, 'latin1') + ' >>\n' +
    'stream\n' + content + 'endstream';

  var pdf = '%PDF-1.4\n';
  var offsets = [0];
  for (var n = 1; n <= 5; n++) {
    offsets[n] = Buffer.byteLength(pdf, 'latin1');
    pdf += n + ' 0 obj\n' + objects[n] + '\nendobj\n';
  }
  var xrefPos = Buffer.byteLength(pdf, 'latin1');
  pdf += 'xref\n0 6\n0000000000 65535 f \n';
  for (var k = 1; k <= 5; k++) {
    pdf += ('0000000000' + offsets[k]).slice(-10) + ' 00000 n \n';
  }
  pdf += 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n';
  return Buffer.from(pdf, 'latin1');
}

exports.renderInvoicePdf = function (order) {
  var calc = invoice.computeInvoiceFigures(order);
  var lines = [];
  lines.push({ text: config.shop.name + '  --  TAX INVOICE', size: 16 });
  lines.push({ text: config.shop.address + ' | ' + config.shop.phone, size: 10 });
  lines.push({ text: 'GSTIN: ' + config.shop.gstin + ' | State: ' + config.shop.stateCode, size: 10 });
  lines.push({ text: 'Invoice INV-' + order.id + '    Date: ' + (order.date || '') +
    '    Status: ' + String(order.status || 'completed').toUpperCase(), size: 11 });
  lines.push({ text: 'Billed to: ' + (order.customer || 'Walk-in Customer') +
    '    Payment: ' + String(order.paymentMode || 'cash').toUpperCase() +
    '    Coupon: ' + (order.coupon || 'None'), size: 11 });
  lines.push({ text: '------------------------------------------------------------', size: 10 });
  lines.push({ text: 'Item                          Qty    Rate       GST   Amount', size: 10 });
  calc.rows.forEach(function (r) {
    var name = String(r.name).slice(0, 28);
    while (name.length < 28) name += ' ';
    lines.push({
      text: name + '  ' + String(r.qty) + '  ' + money(r.price) + '  ' +
        r.gstPercent + '%  ' + money(r.line),
      size: 10
    });
  });
  lines.push({ text: '------------------------------------------------------------', size: 10 });
  lines.push({ text: 'Gross Subtotal: ' + money(calc.subtotal), size: 11 });
  lines.push({ text: 'CGST: ' + money(calc.cgst) + '    SGST: ' + money(calc.sgst) +
    '    Total GST: ' + money(calc.tax), size: 11 });
  if (calc.discount) {
    lines.push({ text: 'Coupon Discount (' + (order.coupon || '') + '): -' + money(calc.discount), size: 11 });
  }
  lines.push({ text: 'INVOICE TOTAL: ' + money(calc.total), size: 13 });
  lines.push({ text: 'Computer generated tax invoice. Subject to Pune Jurisdiction.', size: 10 });
  return buildPdf(lines);
};
