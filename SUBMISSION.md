# Submission checklist — ShopLedger (Build with Codex contest)

What is already done in this repo, and what still needs Ma's own
accounts and approval. Nothing here has been published, deployed,
or submitted.

## Done

- [x] Contest-ready app in `shopledger/` (v1.0.0): 7 bugs fixed,
      45 tests passing, new features (alerts, khata ageing, PDF
      invoices, CSV/backup/reset).
- [x] `README.md` — what it is, how to run/test, what changed.
- [x] `AGENTS.md` — required by the contest.
- [x] `EVIDENCE.md` — Codex Evidence Pack (task, bugs with
      reproduction, changes, test evidence, open items).
- [x] No secrets in the repo; admin key is an env var
      (`SHOPLEDGER_ADMIN_KEY`). `.env.example` included.
- [x] `data/db.json` reset to the pristine seed data.
- [x] No `node_modules` committed (see `.gitignore`).

## Still manual — do these in order

### 1. Push to GitHub (account: M-Dragon123)

```bash
cd shopledger
git init
git add .
git commit -m "ShopLedger v1.0.0 — Build with Codex contest entry"
# create an EMPTY public repo named "shopledger" on github.com/M-Dragon123
git remote add origin https://github.com/M-Dragon123/shopledger.git
git branch -M main
git push -u origin main
```

- The repo **must be public** (contest requirement).
- Check the repo page shows `README.md`, `AGENTS.md`, `EVIDENCE.md`.
- Do not push `.env` or `node_modules` (both are gitignored).

### 2. Deploy a live URL (or present the runnable repo)

The contest asks for a live URL **or** a runnable version. Pick one:

- **Easiest:** deploy the repo to a free Node host (Render /
  Railway / Fly.io / similar): set the start command to
  `npm start`, set `SHOPLEDGER_ADMIN_KEY` to a long random value
  in the host's environment settings, and open the URL to check the
  POS loads.
- **Or:** submit the public GitHub repo as the runnable version
  (clone → `npm install` → `npm start` → http://localhost:3000).

### 3. Submit the contest form

- Use the submission link from the GeeksforGeeks "Claim your
  ChatGPT Plus + submit to get certified" email (2026-12-09 00:33)
  or the contest page. Submit the public repo URL and the live URL.
- Note: the free ChatGPT Plus perk in that email cannot be claimed
  by Ma (it requires an India user with no existing Plus
  membership, and Ma already has Plus) — that does **not** block
  the project submission or the certificate.
- The certificate follows submitting a real project; the prize pool
  is ₹6 lakh (top 3: ₹3,00,000 / ₹2,00,000 / ₹1,00,000).
- Exact submission deadline is unconfirmed — the contest runs about
  a month from the 2026-12-08 workshop, so do not leave this to
  the last day.

## After submitting

- Keep the deployed URL up — judges may open it.
- If the shop data is changed during a demo, restore it with
  `POST /api/admin/reset?key=<your key>` (or
  `cp data/db.seed.json data/db.json` locally).
