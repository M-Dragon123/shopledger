# ShopLedger v1.0.0 — Kirana Billing, Inventory & Khata Ledger

Internal wholesale & retail billing, inventory, and khata (credit)
ledger for **Corner Shop Kirana & Wholesale**, Sadashiv Peth, Pune.
Built for the **GeeksforGeeks × OpenAI "Build with Codex"** month-long
contest, from the legacy 0.8.4 workshop codebase.

## What it does

- **POS billing** — product catalog with HSN GST slabs, coupon codes,
  live cart preview, cash / UPI / khata payment modes.
- **Correct GST invoicing** — one totals engine (`lib/pricing.js`) drives
  both the order ledger and the printable tax invoice (HTML) and the
  downloadable PDF invoice, so they can never disagree again.
- **Inventory** — physical stock vs wholesale reservations, sellable
  stock, reorder alerts with suggested purchase quantities.
- **Khata (credit) ledger** — customer credit limits, settlements,
  and ageing buckets (0-30 / 31-60 / 61-90 / 90+ days).
- **Reports** — dashboard KPIs, GST reconciliation (invoice vs ledger),
  orders CSV export, full-database backup download.
- **Admin tools** — database export/backup and one-click restore from
  the seed data, all gated by an environment-variable admin key.

## Run it

```bash
npm install
npm start            # listens on http://localhost:3000
```

Optional environment variables (see `.env.example`):

```bash
PORT=3000
SHOPLEDGER_ADMIN_KEY=choose-a-long-random-key   # enables /api/admin/*
SHOPLEDGER_DB_FILE=data/db.json                 # default; override for tests
```

No database server is needed: the shop data lives in `data/db.json`
(a JSON file store). `data/db.seed.json` is the pristine original
workshop data — use **POST /api/admin/reset?key=...** to restore it.

## Test it

```bash
npm test             # 45 tests, Node's built-in runner, no extra deps
```

Tests use throwaway copies of the seed database in the OS temp dir and
never touch `data/db.json`.

## What changed vs the legacy 0.8.4 workshop code

Seven real bugs were reproduced, then fixed (full evidence in
`EVIDENCE.md`):

| # | Bug | Fix |
|---|-----|-----|
| B1 | Buying exactly the sellable stock was refused ("out of stock") | `qty > sellable` instead of `>=` |
| B2 | Cancelling an order never restored stock (wrong item key + wrong field) | `release()` now mirrors `reserve()` on `stock`, keyed by `id` |
| B3 | Printed invoice disagreed with the order ledger on 7 of 8 seed orders (total variance ₹612.01) | Invoice now reuses the single pricing engine; reconciliation is 0 mismatches |
| B4 | Full 8-digit HSN codes fell back to the 18% default | Slab lookup matches the longest HSN prefix |
| B5 | Date filters and newest-first sort compared DD/MM/YYYY strings, so Dec 2021 sorted after Feb 2022 | All comparisons use ISO date keys |
| B6 | A khata settlement sent as a string (as the browser sends it) corrupted the ledger: totalSettled became `"1200500"`, balance −₹11,98,067.99 | Amount is coerced, validated, rounded; overpayment is rejected |
| B7 | Admin key hardcoded in `config.js` | Key comes from `SHOPLEDGER_ADMIN_KEY`; admin endpoints refuse when unset |

New features: first test suite (45 tests, all passing), low-stock /
reorder alerts (`GET /api/alerts`), khata ageing (`GET /api/customers`),
downloadable PDF invoices (`GET /api/orders/:id/pdf`), orders CSV
export, database backup download and seed restore, atomic database
writes, and the dashboard now surfaces alerts and ageing.

## Demo notes

- Open http://localhost:3000 — the POS, order history, khata and
  audit tabs are all live against the seed data (12 products,
  5 customers, 8 orders).
- Try the audit tab: the GST reconciliation now reads **"All 8 Active
  Invoices Balanced"** and the reorder panel lists 4 SKUs to buy.
- The admin endpoints need `SHOPLEDGER_ADMIN_KEY` set; without it
  they return 403. There are no demo credentials to leak — set your
  own key.

## Project layout

```
server.js            Express app (port 3000)
config.js            Shop info, GST slabs, coupons, env-based admin key
lib/                 store, orders, invoice, pdf, ledger, pricing,
                     tax, coupons, inventory, dates, reports
routes/              products, orders, customers, reports (+ admin)
public/              POS / khata / audit web UI
data/db.json         Live shop data (JSON file store)
data/db.seed.json    Pristine original workshop data (restore point)
test/                45 tests (node --test)
```

## Contest

GeeksforGeeks × OpenAI "Build with Codex" — month-long build contest
from the 2026-12-08 workshop. Submission needs a public GitHub repo
with `AGENTS.md`, a Codex Evidence Pack (`EVIDENCE.md`), and a live
URL or runnable version. See `SUBMISSION.md` for the remaining manual
steps (push, deploy, submit) — none of those are done from this repo.
