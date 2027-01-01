# EliteOdds Project Documentation Archive

This file consolidates historical documentation from the V5.21.0 source package. The original document contents are preserved below.


---

## Original file: `DEPLOY-V5.10.0.md`

# Deploy EliteOdds V5.10.0

1. Use the contents of `eo510_work` as the project root in the existing Vercel project.
2. Keep all existing Vercel environment variables unchanged.
3. In Neon SQL Editor, run `db/migrations/008_opportunity_automation_audit.sql` once. Do not rerun migrations 001–007.
4. Deploy to Production.
5. Verify `GET /api/engine` reports `5.10.0`.
6. Sign in, open Opportunity Center, and press **Scan all five sports now**.
7. Open Auto Execution Center and use **Check verified final scores** to check eligible open moneyline paper trades.

Manual scanning is the only active scan mode. Scheduled and continuous modes are preference controls only until a server-side scheduler is configured. Real-money execution remains locked.


---

## Original file: `DEPLOY-V5.11.1.md`

# Deploy EliteOdds V5.11.1

1. Extract the ZIP and use the contents of `eo511_work` as the root of the existing EliteOdds Vercel project.
2. Keep all existing Vercel environment variables unchanged. No new API key is required for ESPN public site data.
3. Keep Neon migrations 001–007. If migration `008_opportunity_automation_audit.sql` has not yet been run, run it once. If it was already run for V5.10.0, do not rerun it.
4. Deploy to Production.
5. Verify `GET /api/engine` reports version `5.11.1`, `automaticDataMatchups` includes all five sports, and `unofficialEspnFormMatchups` lists NBA/NFL/NHL.
6. In Prediction Lab, choose NBA, NFL or NHL, enter the home and away team names, and click Run & save prediction. Comparable manual ratings are no longer required. The engine will only use ESPN data if the event teams and venue match.
7. Check the returned `dataContext.provider`, `formQuality`, `venueVerified`, `fetchedAt`, `dataQuality`, and evaluation reasons. ESPN-derived data is `partial`; baseline grades remain REVIEW/NO BET.
8. In Opportunity Center, press **Scan all five sports now**. The summary distinguishes `providerBacked`, `espnFormBacked`, and `marketOnlyReview` model coverage.
9. In Auto Execution Center, use **Check verified final scores** to settle eligible open moneyline paper trades. ESPN settlement remains protected against postponed, in-progress, stale and ambiguous events.

## Safety
- Manual scan remains the default. Scheduled and continuous preferences do not run until a server-side scheduler is configured.
- Paper trading only. Real-money execution remains hard-locked.
- A/B grades remain disabled pending independent historical validation.


## V5.11.1 interface fixes
- Opportunity table rows now open a details dialog with the stored model inputs, provider fields, odds, timestamps and recorded explanation.
- Scan failures display the server diagnostic and partial progress instead of hiding it behind the generic error; saved partial rows are reloaded.
- No database migration is required for these fixes. Keep the existing migrations already applied; do not rerun them.


---

## Original file: `DEPLOY-V5.11.2.md`

# Deploy EliteOdds V5.11.2

1. Extract this ZIP.
2. Upload the contents of `eliteodds-v5.11.1` to the existing Vercel project, replacing the previous project files.
3. Deploy to Production.
4. Open Opportunity Center and refresh the scanned opportunities list.

No database migration is required for V5.11.2. This is a presentation-only update to the Opportunity Center. It does not change model calculations, REVIEW qualification, paper-trading behavior, or the live-trading safety lock.


---

## Original file: `DEPLOY-V5.11.3.md`

# Deploy EliteOdds V5.11.3

1. Extract the ZIP and use the contents of `eliteodds-v5.11.3` as the root of your existing EliteOdds Vercel project.
2. Keep your existing Vercel environment variables unchanged. No new API key is required.
3. No database migration is required. Keep migrations already applied; do not rerun them.
4. Deploy to Vercel Production.
5. Open Opportunity Center and click a saved matchup. Confirm the details appear as readable labels and explanations rather than raw JSON.
6. Close the panel using **Close**, clicking the shaded area outside the panel, or pressing Escape.

## V5.11.3 changes
- Replaced raw JSON blocks with plain-language information cards for model/source data, sportsbook market data, freshness timestamps, and recorded evaluation checks.
- Missing model inputs are explicitly described as unavailable; the app does not invent or fill in missing statistics.
- Fixed modal close handling. The modal markup is rendered after the script, so direct early binding could miss the Close button. Close, backdrop click, and Escape are now handled through document-level delegated events.
- Improved small-screen modal layout and scrolling.

## Safety
- Paper/research only. Real-money execution remains locked.
- REVIEW/NO BET safeguards and A/B validation requirements are unchanged.


---

## Original file: `DEPLOY-V5.11.4-GITHUB-ROOT.md`

ELITEODDS V5.11.4 — GITHUB ROOT DEPLOYMENT

IMPORTANT: This archive is FLAT. Upload the CONTENTS of this ZIP to the ROOT of the existing GitHub repository, not inside a new nested folder. The repository root must contain package.json, vercel.json, api/, lib/, and public/.

The home page rewrite in vercel.json serves public/v5.html. The updated page includes the readable opportunity detail cards and colored values.

After committing, wait for the Vercel Production deployment to finish. Then open /v5.html?build=5114 and hard refresh. Confirm the page title is EliteOdds V5.11.4.

No database migration or API key change is included. This package does not enable live-money execution.


---

## Original file: `DEPLOY-V5.12.0.md`

# Deploy EliteOdds V5.12.0

1. Extract this ZIP.
2. Replace the files in the root of your existing GitHub repository with the extracted project files (do not nest them in an extra folder).
3. Commit and push to the same branch connected to Vercel.
4. Wait for the Vercel Production deployment to finish.
5. Open `/v5.html?build=5120` and refresh.

No database migration or new environment variables are required.

## Changes
- Opportunity Center groups the two stored moneyline sides into one row per game.
- A model-favored side is labeled only when a model probability exists. Otherwise, the market favorite is explicitly labeled as market-only; it is not presented as a model pick.
- Player Props panel explains that only sourced player, line and price data can be displayed. The current automated opportunity scanner still scans moneylines only; this release does not claim automated prop discovery or projections are active.
- Selecting a sport in the sidebar opens that sport's workspace and explains the scope of its feed.

All baseline grades remain REVIEW. Live-money execution remains locked.


---

## Original file: `DEPLOY-V5.12.1.md`

# Deploy EliteOdds V5.12.1

1. Extract this ZIP.
2. Replace the contents of the existing GitHub repository with the ZIP contents (project files are at ZIP root).
3. Commit and push; wait for Vercel Production to show Ready.
4. Open `/v5.html?build=5121` and run a manual scan for NBA (or all sports).
5. Open an NBA opportunity marked REVIEW and inspect its explanation. If ESPN rejects the match, the explanation now includes the specific reason and the scan response includes `modelDiagnostics` with team IDs, venue status/source, and form status.

No migration or new environment variable is required. Keep paper/research mode; live execution remains locked.


---

## Original file: `DEPLOY-V5.13.0.md`

# Deploy EliteOdds V5.13.0

1. Extract this ZIP.
2. Upload the ZIP contents (not the enclosing folder) into the existing GitHub repository root.
3. Commit and push.
4. Wait for the Vercel Production deployment to report Ready.
5. Refresh the app and confirm `BUILD V5.13.0` in the top bar and `RUNNING BUILD · V5.13.0` in the sidebar.
6. Run a manual five-sport scan. The completion notice lists provider-model rejection reasons; open a matchup and check **Explanation and checks** for structured ESPN matching diagnostics.

No database migration is required for this release. Keep live execution disabled. All unvalidated model baselines remain REVIEW.


---

## Original file: `DEPLOY-V5.14.0.md`

# Deploy EliteOdds V5.14.0

1. Extract this ZIP. Its contents are at the repository root.
2. Upload/replace the repository contents and commit/push.
3. Wait for Vercel Production deployment to show Ready.
4. Refresh EliteOdds and confirm BUILD V5.14.0.
5. Open Intelligence → System & Model Check and press RUN FULL SYSTEM CHECK.

No database migration is required. This check is read-only and does not consume paid provider API calls. It tests synthetic model calculations, not live matchup matching or predictive performance. Review each NOT TESTED item; do not interpret it as PASS.


---

## Original file: `DEPLOY-V5.16.2-API-ROUTE-CLEANUP.md`

# EliteOdds V5.16.2 — API Route and Release Consistency Fix

## Why this release exists
The live `/api/system-check` endpoint returned `5.14.0` while the dashboard showed `V5.16.1`. The V5.16.1 source uses a consolidated Vercel API entry point at `api/index.js`, which dispatches `/api/*` routes to handlers in `api-handlers/`.

A leftover standalone file such as `api/system-check.js` can take precedence over the rewrite to `api/index.js`. Uploading a ZIP does not delete obsolete files already in GitHub.

## Included changes
- Aligns package, dashboard, and system-check API version to V5.16.2.
- Adds a deployment-layout check that requires `api/index.js` to be the only JavaScript function entry point in `/api`.
- Runs that layout check as part of `npm run check`.
- Keeps the consolidated handler at `api-handlers/system-check.js`.
- No database migration and no changes to model math, provider quotas, paper trading, or live-execution safeguards.

## REQUIRED GitHub cleanup
Before or with this release, inspect the repository's `/api` folder. Keep `api/index.js`. Delete obsolete standalone API route files, especially `api/system-check.js` if present. The new ZIP cannot delete files from GitHub automatically.

Do not delete files under `api-handlers/`. Those are intentionally outside `/api` and are loaded by `api/index.js`.

## Post-deploy verification
Open `/api/system-check` on the production domain. The JSON must report `"version":"5.16.2"`. Also verify the dashboard BUILD label and Game Details running-build label both show V5.16.2.

## Scope
This is an API routing/version consistency correction and a deployment guard. It does not add historical walk-forward backtesting, validated ensemble predictions, automatic scheduled scans, or live betting. Paper trading remains the only trading mode.


---

## Original file: `DEPLOY-V5.17.0.md`

# Deploy V5.17.0

1. Extract this ZIP. Its contents are at the archive root.
2. Upload/replace the extracted files in the root of the existing GitHub repository.
3. Commit and push; Vercel should deploy from the connected repository.
4. No Neon migration is required.
5. After deployment, verify `/api/system-check` reports `5.17.0` and `/api/engine` reports version `5.17.0` with build ID `v5.17.0-five-sport-audit-hardening-20261228`.
6. Run the normal health check. Do not interpret synthetic self-tests as model-accuracy evidence.

Do not delete unrelated repository files. Replace matching files from this archive.


---

## Original file: `DEPLOY-V5.18.0.md`

# Deploy EliteOdds V5.18.0

## Database migration (required once)

Run `db/migrations/009_nba_historical_and_prediction_provenance.sql` in Neon after V5.17.0 is deployed and before opening the new Historical Lab. Do not rerun migration 007. Migration 009 adds prediction provenance fields and the separate `historical_games` table.

## Deploy

1. Extract this ZIP and upload its root contents to the existing EliteOdds GitHub repository.
2. Commit and push; Vercel should deploy from the repository.
3. Confirm `/api/system-check` reports version `5.18.0` and `/api/engine` reports build ID `v5.18.0-nba-historical-intelligence-20261228`.
4. Open **NBA Historical Lab**. Use **Import NBA history from ESPN** and enter the existing `ELITEODDS_ADMIN_KEY` in the local prompt. The key is sent to your deployment in the request header and is not stored by the page.
5. Refresh the history and confirm teams and game counts populate.

## What this release does

- Adds an ESPN NBA completed-game importer for the current season. It fetches month buckets because the ESPN Site scoreboard date-range form may reject a multi-day range; the importer deduplicates by ESPN event ID.
- Stores up to the union of each team's latest 20 completed games, once per game. Each team's profile uses its own latest 20 stored games and reports W-L, points for/against, average margin, and home/away splits.
- Adds prediction provenance (`record_origin`, `validation_eligible`, `source_metadata`). Automatic opportunity scans now save a model-favored-side prediction record when a usable model probability exists and store a no-vig sportsbook consensus snapshot when odds are available. Repeated scans create timestamped observations.
- Opportunity scans also request the configured NBA/NFL injury feed; the existing injury adapter persists returned snapshots. If no injury feed is configured, no injury data is fabricated. No lineup provider is currently integrated.
- Validation screening, backtest summaries and prediction-record performance metrics now exclude manual records and require `record_origin='automated_scan'` plus `validation_eligible=true`. They deduplicate repeated scans to the earliest pregame record per event/model/market, so repeatedly scanning one event cannot inflate the 100-event review floor. This is still a settled-record screen, not historical replay or walk-forward validation.

## Important limitations

- ESPN is an unofficial public endpoint, may change, and has no service-level guarantee.
- Historical import stores scoreboard-level results and metadata, not full player box scores, play-by-play, or historical sportsbook odds.
- 20 games per team is a descriptive sample, not proof of predictive skill. The games can overlap between teams. The initial Historical Lab displays these team profiles but does not yet retrain or change the live NBA model probabilities; that requires a separate walk-forward test before promotion.
- NBA first. Other sports are not yet included in the Historical Lab.
- Lineups are not imported because no lineup provider is configured.
- Scheduled scans remain off; manual scans remain the default. Live execution remains hard-locked; paper trading only.


---

## Original file: `DEPLOY-V5.19.0.md`

# Deploy EliteOdds V5.19.0

1. Extract the ZIP at the root of your existing GitHub repository (files and folders should appear directly at repository root).
2. Replace existing files with the V5.19.0 files and commit/push.
3. Vercel should deploy from the connected GitHub repository.
4. No new Neon migration is required for V5.19.0. Keep migration 009 from V5.18.0 applied for the NBA Historical Lab. Do not rerun migration 007.
5. After deployment, confirm `/api/system-check` returns version `5.19.0`.
6. Open Opportunity Center and press **Refresh markets**. Check the venue, market-family filters and Open market links.
7. Press **RUN DIAGNOSTICS** inside Opportunity Center. This runs the existing read-only system checks and synthetic model self-tests.

## What to verify
- Both Polymarket US and Kalshi feed requests return or display a clear provider error.
- Market board includes more than moneylines when the providers list spreads, totals, periods or player props.
- Market links open the corresponding provider page.
- Player-prop rows remain distinct by contract.
- Markets without verified model projections show UNRATED / REVIEW.
- The separate System & Model Check navigation item is gone; diagnostics are inside Opportunity Center.
- Paper trading remains the only trading mode; no live orders are possible.

## Limits
The automated Odds API model scan remains moneyline-only. The unified board displays all returned read-only provider markets, but does not create validated predictions for every market family. ESPN public endpoints remain unofficial and may change.


---

## Original file: `DEPLOY-V5.19.1.md`

# EliteOdds V5.19.1 Deployment

This is a focused patch on V5.19.0. It preserves the Unified Opportunity Center and fixes API startup isolation.

## Important repository layout

Upload the ZIP contents to the repository root. The repository must contain these sibling paths:

- `api/index.js`
- `api-handlers/auth.js`
- `api-handlers/historical-lab.js`
- `lib/`
- `public/`

There must NOT be an extra nested path such as `api-handlers/api-handlers/historical-lab.js`.

## What changed

The shared API router now loads only the requested handler. A missing or broken unrelated handler can no longer crash every endpoint at cold start. Handler loading failures are caught and returned as route-scoped errors.

No database migration is added by this patch. If V5.18.0 migration 009 has not yet been applied, the NBA Historical Lab still needs it before importing history.

## Deploy

1. Extract the ZIP.
2. Upload the extracted contents (the contents inside the project folder) into the existing GitHub repository root, not inside `api-handlers`.
3. Commit and wait for Vercel Production to show Ready.
4. Test `/api/auth` with a browser GET. With no session cookie, expected response is `{ "ok": true, "user": null }` when the API is deployed correctly.


---

## Original file: `DEPLOY-V5.20.1.md`

# Deploy V5.21.0

1. Download and extract the complete V5.21.0 ZIP.
2. Upload the extracted contents to the root of the existing EliteOdds GitHub repository, replacing the previous build files.
3. Commit and push. Vercel should deploy from the existing GitHub integration.
4. Confirm the dashboard displays BUILD V5.21.0.
5. Open Opportunity Center → All available markets → Details. Confirm the details are grouped into readable sections, the technical JSON is collapsed under “Technical evidence (optional)”, and Close / Escape dismisses the panel.

No Neon migration or environment-variable changes are required. Keep existing production environment variables unchanged.


---

## Original file: `DEPLOY.md`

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


---

## Original file: `DISCORD-INTEGRATION.md`

# EliteOdds V5 Discord Integration

- Adds a Discord Integration navigation page.
- Each authenticated user can save their own channel webhook.
- Webhook URL is encrypted at rest using `ELITEODDS_CREDENTIALS_KEY` (same key used for exchange credential encryption).
- Supports connection status, test message, disconnect, and authenticated manual publishing for A / ELITE and B / GOOD picks.
- Does not automatically publish scan results yet: connect the verified opportunity publisher before enabling that workflow.

## Setup
1. Apply `db/migrations/005_discord_connections.sql`.
2. Ensure `ELITEODDS_CREDENTIALS_KEY` is configured as 64 hex characters.
3. In Discord, create a channel webhook and paste it into EliteOdds → Discord Integration.
4. Send a test message. Never share or commit the webhook URL.


---

## Original file: `MULTI-USER-SETUP.md`

# EliteOdds 4.5 — multi-user foundation (staged, not live trading)

This upgrade adds an initial account/session foundation and encrypted per-user exchange-credential storage. It does **not** make the entire legacy application production-ready for multiple customers: existing analytics and publishing APIs still need tenant ownership enforcement and the dashboard still needs a sign-in/connection UI.

## Apply migrations
Apply `db/migrations/001_initial.sql`, `002_intelligence.sql`, `003_analytics.sql`, then `004_multi_user_foundation.sql` in order.

## Required environment variables
- `DATABASE_URL`: pooled PostgreSQL connection string.
- `ELITEODDS_CREDENTIALS_KEY`: exactly 64 hexadecimal characters (32 random bytes). Generate with `openssl rand -hex 32`. Store only in Vercel server-side environment variables. Do not commit it or share it.
- Existing app variables as required by `DEPLOY.md`.

## Account API
- `POST /api/auth` `{ "action":"register", "email":"...", "password":"at-least-12-characters" }`
- `POST /api/auth` `{ "action":"login", "email":"...", "password":"..." }`
- `GET /api/auth` returns the signed-in user's basic profile.
- `POST /api/auth` `{ "action":"logout" }`
Sessions are opaque random tokens stored as SHA-256 hashes and delivered in Secure, HttpOnly, SameSite=Lax cookies. Passwords use Node.js scrypt.

## Exchange connection storage
- `GET /api/connections` lists only connection metadata for the signed-in user.
- `POST /api/connections` `{ "venue":"polymarket_us"|"kalshi", "apiKey":"...", "apiSecret":"..." }` encrypts credentials with AES-256-GCM before storing them.
- `DELETE /api/connections` with `{ "venue":"polymarket_us"|"kalshi" }` disconnects that user's venue.
The encryption key is not stored in the database. This endpoint intentionally never returns credentials.

## Trading safety
`POST /api/trade` rejects `mode:"live"` with HTTP 423. Paper/dry-run behavior remains a simulation only. Do not enter exchange credentials until the account UI, tenant-scoped APIs, rate limiting, account recovery/email verification, security review, venue permission checks, idempotency and order reconciliation are complete.

## Remaining before a real multi-user launch
1. Add a sign-in/account/connection UI and secure recovery + email verification.
2. Add ownership/tenant filtering to every user-facing data, publishing, alert and execution API; the current 4.4 analytics tables are not tenant-scoped.
3. Add per-user risk-setting APIs and enforce limits server-side, not from browser values.
4. Add rate limiting, CSRF protection appropriate to deployment, audit/retention controls, monitoring and backups.
5. Validate current Polymarket US and Kalshi API docs, demo order flows, market identifiers, settlement rules, fees and permissions.
6. Implement exchange-specific order idempotency, fill/partial-fill reconciliation and emergency stop.
7. Complete automated regression, dependency and security testing before public use.

The app's existing pick/model feeds are not guaranteed to produce live opportunities. A blank opportunity list can be expected until licensed live feeds and the scan-to-publish pipeline are configured and verified. Never interpret demo cards as current picks.


## Discord integration (V5.0.1)
Apply database migration `005_discord_connections.sql` after migrations 001–004. Configure `ELITEODDS_CREDENTIALS_KEY` as a 64-character hexadecimal key (32 random bytes). Each signed-in user can save their own Discord channel webhook from the Discord Integration page. Webhook URLs are encrypted server-side. Test-message delivery is supported. Automatic scan-to-Discord publishing is not enabled until the verified opportunity publisher is connected.


---

## Original file: `RELEASE-V5.16.1.md`

# EliteOdds V5.16.1 — Release Label and Packaging Correction

This release is based on the V5.16.0 Prediction Validation Foundation.

## What changed
- Aligns the package version, browser-tab title, dashboard build marker, manual scan completion label, opportunity detail running-build label, and System & Model Check API version to V5.16.1.
- Updates release tests to enforce those version labels.
- Packages project files at the ZIP root so they can be uploaded directly into the existing GitHub repository root.

## Scope clarification
This is a release-label and packaging correction. It does not add a visible validation-report dashboard, historical walk-forward backtesting, a validated ensemble, scheduled scanning, or live betting execution. Live betting remains locked; paper trading remains the supported trading mode.


---

## Original file: `RELEASE-V5.16.2.md`

# V5.16.2
- Fixes release version consistency.
- Adds a Vercel API directory layout guard to detect stale standalone API files that can bypass the consolidated router.
- Requires api/index.js to be the only JavaScript entry point under /api.
- No database migration required.


---

## Original file: `RELEASE-V5.17.0.md`

# EliteOdds V5.17.0 — Audit Hardening

## Included
- Synchronized package, dashboard, system-check, and prediction-engine build identifiers to V5.17.0.
- Corrected the prediction engine's stale V5.11.1 response metadata.
- Made `/api/backtest` explicitly identify itself as a settled-record performance summary, not historical replay or walk-forward backtesting.
- Made `/api/validation-report` explicitly report that historical replay and walk-forward testing are not implemented and that the 100-record threshold does not validate a model or unlock A/B grades.
- Added automated release tests for build-label consistency and validation-report honesty.
- No database migration required.

## Important scope limits
This is an audit-hardening release, not a claim that every previously identified product gap is solved. The five sport engines remain baseline models, not a validated ensemble. Genuine walk-forward backtesting still requires point-in-time historical features, odds, and independently verified outcomes; this release does not fabricate those data. Polymarket liquidity/order-book data is not yet incorporated into the automatic decision engine. Automatic player-prop discovery and model-backed prop scanning are not complete. ESPN remains an unofficial public data source for NBA/NFL/NHL.

## Safety
- A/B grades remain locked.
- REVIEW/NO BET behavior remains in force for unvalidated models.
- Scheduled scanning remains disabled unless a real scheduler is implemented and tested.
- Real-money execution remains locked; paper trading only.

## Verification
Run `npm test`. This suite checks syntax and the existing edge, snapshots, college engine, market matching, connection, paper-trading, five-sport, opportunity-scan, ESPN, release-diagnostics, system-check, build-version and validation-honesty tests. Passing tests demonstrate the tested code paths only; they do not establish live provider availability or predictive accuracy.


---

## Original file: `RELEASE-V5.18.0.md`

# EliteOdds V5.18.0 — NBA Historical Intelligence + Prediction Data Collection

- Added NBA Historical Game Lab with ESPN current-season completed-game import, event-ID deduplication, and up to 20 latest games per team.
- Added team W-L, win rate, points for/against, average margin, and home/away comparisons. Historical profiles are visible for analysis but do not yet alter live NBA model probabilities.
- Added prediction origin, validation eligibility, and source metadata columns.
- Automatic opportunity scans now persist model-favored-side prediction observations and timestamped no-vig sportsbook consensus snapshots when the required inputs exist.
- Manual and unverified prediction records are excluded from validation screening; the report remains a settled-record screen, not a walk-forward backtest.
- Validation metrics deduplicate repeated scans to one earliest pregame prediction per event/model/market, preventing repeat scans from inflating the 100-game review floor.
- Manual opportunity scans remain default. Configured injury-feed data is snapshotted for NBA/NFL scans; no lineup provider is integrated.
- Paper trading only. Real-money execution remains hard-locked.

Required database migration: `009_nba_historical_and_prediction_provenance.sql`.


---

## Original file: `RELEASE-V5.19.0.md`

# EliteOdds V5.19.0 — Unified Opportunity Center

## Included
- Opportunity Center now requests `marketType=all` from Polymarket US and Kalshi for NBA, NFL, NHL, CBB and CFB.
- Board filters by sport, venue, market family, model-data availability, search text and liquidity/time sorting.
- Market rows show both available sides/prices, event time, provider liquidity/volume when returned, model-data status and a validated HTTPS market link.
- Polymarket and Kalshi player-prop contract rows retain distinct market identities rather than being collapsed into one event/type row.
- System diagnostics are embedded inside Opportunity Center; the standalone System & Model Check navigation/page is removed.
- Existing NBA Historical Game Lab and V5.18.0 migration remain included.
- Existing paper-trading safeguards remain; real-money order execution remains locked.

## Important boundaries
- This is broad read-only market discovery. It does not mean every provider lists every sport/market at all times.
- The automated Odds API prediction scan still models moneylines only. Spread, total, period and player-prop markets can appear in the venue board without a validated EliteOdds projection.
- A market-derived signal, if returned by a venue adapter, is labeled unvalidated. A/B grades remain validation-controlled.
- Player-prop projections are not newly certified by this release. Missing projections stay unavailable/REVIEW.
- Kalshi integration in this release is public read-only discovery/pricing and links; no Kalshi order placement is implemented or enabled.
- Scheduled and continuous scans remain inactive without a real server scheduler.
- No new database migration is required for V5.19.0. The prior V5.18.0 migration 009 remains required for the NBA Historical Lab.

## Verification
See deployment notes for the exact automated test commands and deployment checks. Live provider feeds must still be verified after deployment; unit tests do not guarantee current provider availability.


---

## Original file: `RELEASE-V5.19.1.md`

# EliteOdds V5.19.1 — API Router Isolation Patch

- Preserves V5.19.0 Unified Opportunity Center features.
- Changes the consolidated API router to lazy-load only the requested handler.
- Prevents unrelated missing modules from crashing `/api/auth` and every other route at function startup.
- Adds route-scoped error reporting for handler-load failures.
- No new database migration.
- Paper trading only; automated real-money execution remains locked.

This patch does not make unvalidated markets into validated picks and does not unlock A/B grades.


---

## Original file: `RELEASE-V5.20.1.md`

# EliteOdds V5.21.0 — Market Detail UI Fix

## Fixes
- Replaced the default raw JSON dump in All Available Markets > Details with readable grouped cards for market/model summary, original scoring model, adjustments/matchup, market intelligence, and source freshness.
- Retained technical evidence in an optional collapsed disclosure instead of displaying it as the main detail view.
- Fixed the Details modal close button using delegated document-level click handling. The modal markup is rendered after the main script, so the previous direct binding ran before the button existed.
- Added backdrop-click and Escape-key close behavior.
- Kept model outputs, weights, adjustments, and smart-money status evidence-based; missing inputs remain explicitly unavailable.
- Updated build identifiers to V5.21.0.

## Verification
- `npm test` passed.
- 93 JavaScript files syntax-checked.
- Vercel API layout guard passed.
- Existing model, market, API routing, paper-trading/live-lock, and release checks passed.
- Added market-detail UI regression tests for readable details, close handling, Escape, and collapsed technical evidence.

No database migration is required. Paper trading remains enabled; real-money execution remains locked.


---

## Original file: `V5.4.0-EDGE-EVALUATION-NOTES.md`

# V5.4.0 — Probability, No-Vig Market & EV Evaluation

## What changed
- Added `POST /api/edge` through the consolidated API dispatcher.
- Added pure American-odds conversion and two-sided no-vig probability calculations.
- Calculates edge against raw and no-vig market probability.
- Calculates expected value per unit stake using decimal odds.
- Safety hardening: client-supplied `modelValidated` flags are ignored. A/B grades and pick eligibility remain disabled until trusted server-side out-of-sample validation is implemented.
- Missing opposing-side odds prevent no-vig calculation and keep the result in REVIEW (unless EV is negative, which yields NO BET).

## Request example
POST `/api/edge` with JSON:
```json
{
  "modelProbability": 0.56,
  "selectionOdds": -110,
  "opposingOdds": -110,
  "modelValidated": false,
  "dataQuality": "unverified",
  "sampleSize": 0
}
```

## Important limitations
- This endpoint evaluates an explicitly supplied probability; it does not generate or validate model probabilities.
- The endpoint cannot certify model validation from request data. A positive-EV calculation remains REVIEW until trusted server-side out-of-sample validation is implemented.
- American odds inputs must be whole-number odds with an absolute value of at least 100; invalid opposing odds are rejected.
- No automatic picks, staking, or real-money execution are enabled.
- No database migration or new environment variable is required.
- This endpoint does not consume Odds API credits.
