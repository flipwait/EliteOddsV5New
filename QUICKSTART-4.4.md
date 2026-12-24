# EliteOdds 4.4 quick start

## 1. Requirements
- Node.js 20 or newer.
- A PostgreSQL database (Neon or Supabase are common managed options).
- Vercel CLI for local development: `npx vercel dev`.
- Provider accounts and commercial-use rights for any real sports/market data displayed to subscribers.

## 2. Configure environment
1. Copy `.env.example` to `.env.local`.
2. Set `DATABASE_URL` to your PostgreSQL connection string.
3. Set `ELITEODDS_ADMIN_KEY` to a long random secret.
4. Add provider credentials only when you have the provider account, verified endpoint, and required commercial license.
5. Never put admin/provider secrets in frontend HTML or send them to subscribers.

## 3. Create the database schema
Run these files in order in your database SQL editor:
1. `db/migrations/001_initial.sql`
2. `db/migrations/002_intelligence.sql`
3. `db/migrations/003_analytics.sql`

Use a pooled database connection for serverless hosting. Back up the database before applying migrations to an existing production database.

## 4. Install and run
From the project root (the folder containing `api/`, `lib/`, `public/`, and `package.json`):

```bash
npm install
npm run check
npx vercel dev
```

Open the local URL printed by Vercel, usually `http://localhost:3000`. The main dashboard is `/`; the new analytics workspace is `/analytics.html`; the clearly labeled UI previews are `/demo.html` and `/picks-demo.html`.

## 5. Verify setup
- `GET /api/database-health` should report a connected database.
- `GET /api/model-health` should report database status and show insufficient sample warnings until real records exist.
- `/analytics.html` should load the performance, opportunity and health panels. Empty results are expected until real predictions/opportunities are recorded and settled.
- `POST /api/opportunities` is an authenticated server-to-server publisher. Its `x-admin-key` must match `ELITEODDS_ADMIN_KEY`. See `README.md` for the JSON payload.

## 6. What is and is not live yet
This package contains the opportunity storage/API, lifecycle audit trail, performance calculations and dashboard. It does **not** automatically turn every game/market feed into a publishable A/B opportunity yet. That requires connecting verified provider data to the model inputs, confirming market/contract identity and settlement rules, applying data-quality gates, and wiring the publisher to that scan workflow. Do not treat the illustrative Pick Center cards as real picks.

Authentication, account recovery, payment processing, server-side subscription entitlements, push/email delivery, production monitoring, and a commercial data-rights review are still required before a public paid launch. This is an analytics/research application; it does not place trades.
