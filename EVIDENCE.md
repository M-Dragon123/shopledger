# Codex Evidence Pack — ShopLedger v1.0.0

GeeksforGeeks × OpenAI "Build with Codex" contest submission evidence.
Built by Ma (GitHub: M-Dragon123, dragonegg0209@gmail.com) with Codex,
December 2026. Workshop: 2026-12-08. Legacy base: ShopLedger v0.8.4
("shopledger-legacy-workshop-main", 144K, Node/Express 4, no tests).

## 1. The task

Understand the unfamiliar legacy app end to end, find its real bugs,
fix them with tests, and make it demonstrably better for the small
Indian kirana shop it serves — then package it for the month-long
contest (public GitHub repo with `AGENTS.md`, this Evidence Pack, and
a live URL or runnable version).

Environment used for this build (verified 2026-12-10):

| Tool | Version | Status |
|---|---|---|
| OS | Linux htch-runtime 7.0.0-56-generic x86_64 | OK |
| Shell | /bin/bash | OK |
| Node.js | v24.22.1 | OK (≥ 22 LTS required) |
| npm | 10.9.4 | OK |
| git | 2.43.0 | OK |
| Python | 3.12.3 | OK |

## 2. Bugs found — each reproduced before fixing

Reproduction was run against the untouched legacy copy
(`base-code/shopledger-legacy-workshop-main`) with a lib-level script
plus live HTTP calls against the legacy server on port 3001.

### B1 — Buying exactly the sellable stock was refused (inventory.js)

```text
Ghee stock=1 reserved=0 sellable=1
check qty=1 (== sellable): {"ok":false,"msg":"A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)"}
HTTP: POST /api/orders {"items":[{"id":6,"qty":1}]} -> 409 {"error":"A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)"}
```

Cause: `if (items[i].qty >= sellable)`. Fix: `>` — buying exactly
what is sellable is valid. Test: `test/inventory.test.js`.

### B2 — Cancelling an order never restored stock (inventory.js, orders.js)

```text
Chai stock before order: 42
Chai stock after reserve(2): 40
Chai stock after cancel (release): 40 (expected 42)
```

Cause (two compounding errors): `release()` looked up
`items[i].productId`, but order line items carry `id`, so the lookup
never matched; and it decremented `reserved` while `reserve()`
deducts from `stock`. Fix: `release()` mirrors `reserve()` — adds
the quantity back to `stock`, keyed by `id` (`productId` kept as a
fallback). Test: `test/inventory.test.js`, `test/orders.test.js`,
`test/api.test.js`.

### B3 — Printed invoice disagreed with the order ledger (invoice.js)

The app's own GST reconciliation report on the seed data:

```text
Seed orders checked: 8  mismatches: 7  total delta: 612.01
#1001 ledger total 676.9  vs invoice total 719.8
#1002 ledger total 963.9  vs invoice total 1083.24
#1004 ledger total 2194.5 vs invoice total 2378.88
... (7 of 8 orders mismatched)
```

Cause: `lib/invoice.js` was a second, divergent totals
implementation. It ignored the HSN slabs (every line taxed at the
18% default) and computed the coupon discount on (subtotal + tax)
with no min-order, max-discount or validity checks — while
`lib/pricing.js` apportions the discount and taxes per HSN slab.
Fix: the invoice now reuses `pricing.computeTotals()`; there is one
totals engine. After the fix the reconciliation report reads
**0 mismatches, total delta 0**. Tests: `test/invoice.test.js`,
`test/reports.test.js`, `test/api.test.js`.

### B4 — Full 8-digit HSN codes fell back to the 18% default (tax.js)

```text
hsn "1006" (rice) -> 5%
hsn "10063090" (same rice, full 8-digit HSN) -> 18% (falls back to 18% default)
```

Cause: slab lookup required an exact match against 4-digit keys.
Fix: longest-prefix match over the slab keys. Test:
`test/tax.test.js`.

### B5 — Date filters and sort compared DD/MM/YYYY strings (dates.js, orders.js)

```text
Is "28/12/2021" >= "01/02/2022" by string compare? true
orders.list(from=2022-02-01) returned ids: 1004,1001,1006,1008,1003,1002,1007,1005
list order (newest first): 1004,1001,1006,1008,1003,1002,1007,1005
```

A February 2022 "from" filter returned all 8 orders including
December 2021, and newest-first was wrong. Fix: all comparisons go
through ISO `YYYY-MM-DD` keys (`dates.normalizeDateKey`); sort is
by ISO key, then order id. Test: `test/dates.test.js`,
`test/orders.test.js`.

### B6 — Khata settlement with a string amount corrupted the ledger (ledger.js)

The browser sends the amount as a string (`input.value`). The
legacy code did `c.totalSettled = c.totalSettled + amount`:

```text
settle customer 1 with amount "500" (string): totalSettled now: "1200500" (typeof string)
balance now: -1198067.99 (correct balance would be 732.01)
HTTP: POST /api/customers/1/settle {"amount":"500"} -> 201, then balance -1198067.99
```

Also, overpaying past zero was allowed (settle ₹2000 against
₹1232.01 → balance −₹767.99). Fix: coerce to `Number`, validate
finite and > 0, round to 2dp, and reject settlements above the
outstanding balance. Tests: `test/ledger.test.js`, `test/api.test.js`.

### B7 — Admin key hardcoded in the repo (config.js)

`config.adminKey` was the literal string in source, so anyone who
read the repo could dump the whole database via
`GET /api/admin/export?key=...` (verified: HTTP 200 with the key
from the source). Fix: the key now comes from
`SHOPLEDGER_ADMIN_KEY`; when unset, admin endpoints return 403.
No password, token or secret remains in the repo (verified by grep).
Test: `test/api.test.js`.

## 3. Changes made (v0.8.4 → v1.0.0)

**Bug fixes:** B1–B7 above.

**New features:**

- **First test suite** — 45 tests (`npm test`), Node built-in
  runner, no extra dependencies; unit tests per module plus
  end-to-end HTTP tests against a throwaway seed DB.
- **Reorder alerts** — `GET /api/alerts` and a new panel in the
  Audit tab: every SKU at/below its reorder level, most urgent
  first, with suggested purchase quantity and cost. Seed data: 4
  alerts (jaggery out of stock; ghee, chilli powder, groundnut oil
  low).
- **Khata ageing** — `GET /api/customers` now includes ageing per
  customer (0-30 / 31-60 / 61-90 / 90+ days from the oldest unpaid
  khata order; `unknown` when the balance has no khata order on
  file). Shown as a new column in the Khata tab and in the
  dashboard summary.
- **PDF invoices** — finished the commented-out stub:
  `GET /api/orders/:id/pdf` returns a real downloadable PDF tax
  invoice (hand-rolled, no dependencies), built from the same
  totals engine as the HTML invoice. A "PDF" link was added next to
  "Invoice" on every order row.
- **Data export / backup** — orders CSV (`GET /api/reports/orders.csv`),
  database backup download (`GET /api/admin/backup`), and one-click
  restore from the seed (`POST /api/admin/reset`), all admin-key
  gated where appropriate.
- **Atomic database writes** — `store.write()` writes to a temp file,
  fsyncs, then renames, so a crash mid-write cannot corrupt the
  shop's only data file.
- **Dashboard** now surfaces low-stock alerts and khata ageing.
- **Invoice** now shows separate CGST and SGST lines.
- **Khata "Total Settled" column** now formats as money (was a raw
  string).
- `dates.getFiscalYear()` no longer falls back to a hardcoded
  'FY21-22'.
- `SHOPLEDGER_DB_FILE` env override for tests.

**Unchanged on purpose:** all existing API routes and their shapes,
the shop data and branding (Corner Shop Kirana & Wholesale, Pune),
the seed data itself, and the `var` / plain-Express code style.

## 4. Test evidence

```text
$ npm test
tests 45 | pass 45 | fail 0 | duration ~1.5s
```

Coverage by file: `dates` (4), `tax` (4), `pricing` (4), `coupons`
(5), `inventory` (5), `ledger` (6), `invoice` (4), `orders` (3),
`reports` (1), `pdf` (1), `api` (8 end-to-end).

Live `curl` verification against the fixed app on port 3000
(2026-12-10, admin key from env, DB reset to seed afterwards):

```text
GET  /api/products                     12 products; ghee sellable 1
GET  /api/reports/dashboard            revenue 8578.72, tax 731.22,
                                        khata 5153.51, mismatches 0,
                                        alerts 4, ageing 90+ 5033.51 / unknown 120
POST /api/orders {ghee x1}             201, total 504.00 (was 409)
POST /api/orders {chai x1, khata, Meera} 201, total 165.20
GET  /orders/1002/invoice              0x "Reconciliation Notice", total 963.90
GET  /api/orders/1002/pdf              200 application/pdf, %PDF-1.4, INV-1002
POST /api/customers/1/settle {"500"}   totalSettled 1700 (number), balance 897.21
GET  /api/reports/orders.csv           header + 8 order rows
GET  /api/admin/export (no key)        403; (with key) 200
GET  /api/orders?from=2022-02-01       [1010, 1009, 1008, 1007, 1006, 1005]
GET  /                                 200
```

The working `data/db.json` was reset to the pristine seed after
these checks (`diff` against the original: identical).

## 5. What remains manual (for Ma)

- Push this repo to GitHub under **M-Dragon123** as a **public**
  repo (the contest requires a public repo with `AGENTS.md`, this
  Evidence Pack, and a live URL or runnable version).
- Deploy a live URL (or present the runnable repo) and submit the
  contest form. Exact submission deadline is unconfirmed — the
  contest runs about a month from the 2026-12-08 workshop.
- Set `SHOPLEDGER_ADMIN_KEY` on the deployed host; do not commit
  any key.
- Full checklist: `SUBMISSION.md`.

## 6. What was not verified

- The workshop slide deck
  (`https://codex-workshop-jayan.radiantbuffalo1.chatgpt.site/`) is
  a JS-rendered deck; a plain fetch returned only the first slide
  ("Understand an unfamiliar app. Make a tested fix with Codex.").
  Its remaining content was not used and is not needed for this
  build.
- No live deployment was made and no contest form was submitted
  (both need Ma's accounts and approval).
- The contest submission deadline is unconfirmed; no date is
  claimed anywhere in this pack.
- The PDF invoice is a valid single-page PDF, not a pixel-perfect
  replica of the HTML invoice.
