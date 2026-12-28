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
