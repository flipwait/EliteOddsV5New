# Fix common upload / deploy failures

| Symptom | Fix |
|--------|-----|
| Vercel "Get Started" blank / no app | Root Directory wrong — must be repo root where `public/` and `api/` live |
| Build fails Node 20 deprecated | `package.json` engines must be `"node": "24.x"` (already set) |
| `/` 404 | `vercel.json` outputDirectory must be `public` |
| `/api/health` 404 | `api/index.js` and the catch-all API rewrite in `vercel.json` must be present |
| Nested folder after unzip | Upload **inner** files, not the outer zip folder name |
| Old UI after deploy | Open latest Deployment URL; hard-refresh; check Settings → About version |

## Required root layout

```
/
  api/index.js
  api-handlers/
  lib/
  public/index.html
  package.json
  vercel.json
```

## PostgreSQL configuration

Configure `DATABASE_URL` and `ELITEODDS_ADMIN_KEY` in Vercel → Project → Settings → Environment Variables. Apply `db/migrations/001_initial.sql` to the managed PostgreSQL database before relying on saved history. `GET /api/database-health` checks connectivity. Use a pooled database URL for serverless deployments; Vercel documents connection-pool lifecycle management and recommends a shared pool rather than opening a connection for every request: https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package


## EliteOdds 4.2 intelligence upgrade

Apply database migrations in order: `db/migrations/001_initial.sql`, then `db/migrations/002_intelligence.sql`.

Optional injury feed configuration (server-side only):
- `ELITEODDS_INJURY_FEED_URL`: HTTPS JSON endpoint for your licensed NBA/NFL injury provider. The adapter adds a `sport=NBA` or `sport=NFL` query parameter and normalizes common injury fields. Confirm the provider's permitted commercial use, response schema and refresh limits before enabling.
- `ELITEODDS_INJURY_FEED_TOKEN`: optional Bearer token, stored only as a server environment variable. If your provider uses a different authentication scheme, adapt the server-side adapter rather than exposing credentials in the browser.

New endpoints:
- `GET /api/injuries?sport=nba|nfl` — fetch and optionally persist injury snapshots.
- `GET /api/data-health` — database and feed configuration health.
- `GET /api/market-alerts` — detects >=3 percentage-point moves between stored market snapshots.
- `POST /api/model-compare` — compares supplied model probabilities.

`POST /api/models` now returns a conservative `signal` object. It may say `NO BET` when data is stale, edge is too small, spread is wide, liquidity is low, or inputs are missing. It is a research filter, not betting advice.

Membership cards in the dashboard are a proposed feature split only. Authentication, Stripe/payment processing, entitlement checks and server-side plan enforcement are not included in this milestone. Do not charge customers until those are implemented and tested.

## EliteOdds 4.4 analytics upgrade

After applying migrations 001 and 002, apply `db/migrations/003_analytics.sql`. The analytics workspace is available at `/analytics.html`. It uses the new `/api/performance`, `/api/opportunities`, `/api/opportunity-history`, and `/api/model-health` endpoints. Publishing/updating/settling opportunities requires the `ELITEODDS_ADMIN_KEY` header; keep this secret server-side and do not embed it in browser code. See the 4.4 section in `README.md` for request formats and endpoint behavior.


## EliteOdds 4.5 multi-user foundation
See `MULTI-USER-SETUP.md`. Apply migration 004 after 001–003 and set `ELITEODDS_CREDENTIALS_KEY` to exactly 64 hexadecimal characters (32 random bytes; generate with `openssl rand -hex 32`). Keep it private and stable: changing it makes existing exchange credentials undecryptable. V5.7.0 adds account credential forms and encrypted storage for Polymarket US and Kalshi; saved status confirms storage only, not successful exchange authentication. Live trading is deliberately disabled; this is a staged account/credential-storage foundation, not a production multi-user launch.

## Vercel Hobby function limit

EliteOdds 4.5.1 consolidates all API routes into `api/index.js` to stay under the Vercel Hobby 12-function limit. See `HOBBY-DEPLOY.md` for the replacement deployment steps.
