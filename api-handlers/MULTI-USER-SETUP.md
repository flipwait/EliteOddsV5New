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
