# AGENTS.md — ShopLedger

How this repo is built, how to run and test it, and how Codex was
used. This file is part of the GeeksforGeeks × OpenAI "Build with
Codex" contest submission.

## Stack

- **Runtime:** Node.js ≥ 18 (developed and tested on Node v24.22.1),
  Express 4, `body-parser`. No build step, no frontend framework.
- **Storage:** a single JSON file, `data/db.json`, read/written by
  `lib/store.js`. `data/db.seed.json` is the pristine original
  workshop data and the restore point for `POST /api/admin/reset`.
- **Tests:** Node's built-in `node:test` runner, zero extra
  dependencies. `npm test` runs `test/*.test.js`.
- **Style:** plain CommonJS, `var`, small modules — matching the
  legacy codebase. Write code and comments in English.

## Run

```bash
npm install
npm start                    # http://localhost:3000
```

Environment variables (see `.env.example`):

- `PORT` — default 3000.
- `SHOPLEDGER_ADMIN_KEY` — enables `/api/admin/*`. When unset, the
  admin endpoints return 403. Never commit a real key.
- `SHOPLEDGER_DB_FILE` — override the database path (tests use this
  to point at throwaway temp copies).

## Test

```bash
npm test                     # 45 tests, must all pass
```

- Unit tests live in `test/` next to the module they cover
  (`tax`, `pricing`, `coupons`, `inventory`, `ledger`, `dates`,
  `invoice`, `orders`, `reports`, `pdf`).
- `test/api.test.js` boots the real Express app on an ephemeral port
  against a temp copy of the seed DB and exercises the HTTP flows
  (order → cancel → stock restore, string-amount settlement, PDF
  download, admin auth, CSV export, reset).
- Tests never touch `data/db.json`. If a manual curl session mutates
  it, restore with `cp data/db.seed.json data/db.json`.

## Architecture — one totals engine

`lib/pricing.js` (`computeTotals`) is the **only** place that
computes order money: subtotal → coupon discount (apportioned across
lines) → per-line HSN GST on the post-discount value → CGST/SGST
split → total. Both the order ledger (`routes/orders.js`) and the
invoice (`lib/invoice.js`, HTML and PDF) call it, so a printed
invoice can never disagree with the recorded order. If you change
any money rule, change it in `lib/pricing.js` and add a test that
pins the numbers.

Other single-source rules:

- **Coupons:** `lib/coupons.js` is the only validator.
  `config.coupons` holds the definitions; `lib/invoice.js` must never
  read them directly (that was bug B3).
- **GST slabs:** `lib/tax.js` matches the longest HSN prefix.
- **Dates:** compare ISO keys from `lib/dates.js`
  (`normalizeDateKey`); never compare DD/MM/YYYY strings.
- **Stock:** `lib/inventory.js` — `reserve()` deducts `stock`,
  `release()` adds it back. Sellable = stock − reserved.

## Key routes

| Route | Purpose |
|---|---|
| `GET /api/products` | Catalog with GST %, sellable stock |
| `POST /api/orders` | Create order (stock check, coupon, khata) |
| `POST /api/orders/:id/cancel` | Cancel + restore stock + reverse khata |
| `GET /orders/:id/invoice` | Printable HTML tax invoice |
| `GET /api/orders/:id/pdf` | Downloadable PDF tax invoice |
| `GET /api/customers` | Khata balances + ageing |
| `POST /api/customers/:id/settle` | Record a khata settlement |
| `GET /api/reports/dashboard` | KPIs, alerts, ageing, reconciliation |
| `GET /api/reports/gst-reconciliation` | Invoice-vs-ledger audit |
| `GET /api/alerts` | Reorder alerts with suggested quantities |
| `GET /api/reports/orders.csv` | Orders CSV export |
| `GET /api/admin/export` · `/backup` | Full DB dump / download (key-gated) |
| `POST /api/admin/reset` | Restore seed data (key-gated) |

## Codex workflow notes

This v1.0.0 was built with Codex (the workshop's "understand an
unfamiliar app, make a tested fix" flow):

1. Read every source file first; ran the legacy app untouched.
2. Reproduced each suspected bug with a script before fixing it
   (`EVIDENCE.md` §2 has the reproduction output). No fix was
   claimed without a test.
3. Fixed the bug at its root cause (usually a shared helper), not
   at the call site, and added a regression test for it.
4. Verified end-to-end with `curl` against the running app, then
   reset `data/db.json` from the seed so the repo ships clean.
5. No secrets were introduced; the one hardcoded secret was removed
   to an environment variable.

## What is intentionally not done here

- No GitHub push, no public deployment, no contest-form submission
  — those need Ma's own accounts and approval (`SUBMISSION.md`).
- No real payment, SMS, or GST-filing integration — this is an
  internal shop ledger, not a tax portal.
- The PDF invoice is a hand-rolled single-page PDF (no dependency);
  it is a valid downloadable invoice, not a pixel-perfect print
  replica of the HTML version.
