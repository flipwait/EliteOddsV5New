# EliteOdds 4.5.1 — Vercel Hobby-compatible build

This build consolidates the 21 existing API handler modules behind one Vercel Serverless Function so the project stays within the Hobby plan's 12-function deployment limit.

## What changed

- Vercel deploys only `api/index.js` (one Serverless Function).
- The original 21 API handler modules are preserved under `api-handlers/`.
- Existing public endpoint paths such as `/api/games`, `/api/auth`, `/api/trade`, `/api/performance`, `/api/opportunities`, and `/api/model-health` are routed to the matching handler.
- Legacy aliases (`/api/kalshi-games`, `/api/novig-games`, `/api/potd`, `/api/discord`, `/api/combo`, `/api/feed`, `/api/placed`, `/api/settle-ml`, `/api/tools`) are preserved through explicit rewrites.
- Server-side helper modules that invoked old handler paths now invoke the relocated handler modules.
- Database migrations and the multi-user foundation are retained.
- Live order submission remains blocked by the existing `/api/trade` live-mode guard. Paper and dry-run behavior remains available.

## Deploy to the existing GitHub repository

1. Download and extract this ZIP.
2. Open the extracted `eliteodds-v4.0` folder.
3. Replace the repository contents with the contents of that folder (upload the files and folders inside it, not the outer folder itself).
4. Commit the changes to the same branch connected to Vercel.
5. In Vercel, open the project and confirm Root Directory is `./`, Framework Preset is `Other`, and Output Directory is `public`.
6. Redeploy. Vercel should discover one function under `api/`.

## Environment and database

Keep existing project environment variables. For the multi-user foundation, set `DATABASE_URL` and `ELITEODDS_CREDENTIALS_KEY` as described in `MULTI-USER-SETUP.md`; run migrations 001 through 004 in order before testing account or credential-storage APIs.

Do not put secrets in GitHub, browser code, or request bodies. Do not enable live trading. This build does not make all existing analytics APIs tenant-isolated and is not a production-ready public subscription or live-trading launch.

## Verification performed for this package

- `npm run check` passed (58 JavaScript files syntax-checked).
- Router smoke test passed for `/api/health` and unknown-route 404 handling.
- Exactly one JavaScript file exists under `api/` (`api/index.js`).
- All 21 original API handler modules are present under `api-handlers/`.
- Migration `004_multi_user_foundation.sql` is present.

A successful local check cannot guarantee Vercel's deployment succeeds; confirm the next deployment status in Vercel.


## Discord integration (V5.0.1)
Apply database migration `005_discord_connections.sql` after migrations 001–004. Configure `ELITEODDS_CREDENTIALS_KEY` as a 64-character hexadecimal key (32 random bytes). Each signed-in user can save their own Discord channel webhook from the Discord Integration page. Webhook URLs are encrypted server-side. Test-message delivery is supported. Automatic scan-to-Discord publishing is not enabled until the verified opportunity publisher is connected.


## V5.1.1 live dashboard update

The root URL `/` redirects to `/v5.html`. The home page loads read-only Polymarket US and Kalshi moneyline market data via `/api/games` and `/api/venues?v=kalshi`. Select NBA, NFL, NHL, CBB or CFB and use Refresh markets. No venue API keys are required for public read-only data. Automatic trading remains disabled.
