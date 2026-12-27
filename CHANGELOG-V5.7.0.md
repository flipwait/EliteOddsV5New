# EliteOdds V5.7.0

## Included
- Improved sportsbook event matching with a curated set of common team aliases, safer team-name comparisons, and optional scheduled-start-time disambiguation. Ambiguous or missing matches remain unavailable rather than inventing prices.
- Added `POST /api/market-match` for direct, repeatable market-matching tests across NBA, NFL, NHL, CBB, and CFB.
- College engine now passes an optional `commenceTime`/`eventTime` into market matching.
- Added Polymarket US and Kalshi credential-entry controls to Auto Execution. Credentials are posted to the authenticated server endpoint and encrypted with AES-256-GCM before database storage. The UI clears secret fields after save and never reads credentials back.
- Existing live/automatic execution lock remains in place. This release does not submit real orders.

## Required Vercel setting for account connections
Set `ELITEODDS_CREDENTIALS_KEY` to a 64-character hexadecimal value (32 random bytes). Generate one with `openssl rand -hex 32`. Keep it private and stable; changing it makes previously stored credentials undecryptable. Do not add exchange API secrets to frontend variables.

## Existing database
Uses the existing `exchange_connections` table from prior migrations. No new migration is required.


## V5.7.2 — Polymarket US authentication verification

- Added a read-only Polymarket US **Test Connection** action.
- Signs requests using Ed25519 according to the official Polymarket US authentication reference.
- Verifies credentials using `GET /v1/portfolio/positions`; no order or trade endpoints are called.
- Persists verification status inside the existing AES-256-GCM encrypted credential payload; no database migration required.
- Exchange status now distinguishes **Credentials saved** from **Connected**.
- Kalshi verification remains a follow-on item.
- Live and automatic trading remain locked.
