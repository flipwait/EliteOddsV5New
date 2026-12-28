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
