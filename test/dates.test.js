// Dates: ISO comparison keys fix the legacy DD/MM/YYYY string compare.
var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');

test('normalizeDateKey returns an ISO key that compares chronologically', function () {
  assert.equal(dates.normalizeDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.normalizeDateKey('2022-02-01'), '2022-02-01');
  // The legacy bug: as DD/MM/YYYY strings, Dec 2021 sorts AFTER Feb 2022.
  assert.ok(dates.normalizeDateKey('28/12/2021') < dates.normalizeDateKey('01/02/2022'));
  assert.equal(dates.normalizeDateKey('garbage'), '');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('parseDate accepts both formats and rejects junk', function () {
  var d = dates.parseDate('05/01/2022');
  assert.equal(d.getFullYear(), 2022);
  assert.equal(d.getMonth(), 0);
  assert.equal(d.getDate(), 5);
  assert.equal(dates.parseDate('2022-01-05').getDate(), 5);
  assert.equal(dates.parseDate('nope'), null);
});

test('daysBetween counts calendar days', function () {
  assert.equal(dates.daysBetween('28/12/2021', '05/01/2022'), 8);
  assert.equal(dates.daysBetween('01/01/2022', '01/01/2022'), 0);
  assert.equal(dates.daysBetween('01/02/2022', '28/12/2021'), -35);
});

test('getFiscalYear follows the Indian April-March year', function () {
  assert.equal(dates.getFiscalYear('01/04/2026'), 'FY26-27');
  assert.equal(dates.getFiscalYear('31/03/2026'), 'FY25-26');
  assert.equal(dates.getFiscalYear('2026-04-01'), 'FY26-27');
  // No longer a hardcoded 'FY21-22' fallback.
  assert.match(dates.getFiscalYear(''), /^FY\d\d-\d\d$/);
});
