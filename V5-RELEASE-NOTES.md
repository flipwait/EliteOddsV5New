# EliteOdds V5 — Release notes

## What changed
- Added a redesigned responsive sports intelligence command-center interface at `public/v5.html`.
- Root URL now opens V5 through `vercel.json`.
- Added navigation for Home, Opportunity Center, NBA, NFL, NHL, CBB, CFB, Smart Money, Performance, Model Health, Lifecycle, Auto Execution, Alerts and Account.
- Added responsive layouts, opportunity filters, and in-page navigation.
- Preserved the prior V4 pages and existing API-handler files.

## Important status
This is a **visual/front-end foundation**, not a claim that every feature is production-connected. Values and sample opportunity rows are explicitly illustrative. The UI shows unavailable data as dashes / unverified until providers are connected and verified.

The current build does not complete live sports feed ingestion, calibrated grading, user-by-user isolation across every API, full account screens, billing, or live exchange execution. Live execution remains disabled in the UI. Do not enter exchange credentials into this preview.

## Deploy
The root route now serves `/v5.html`. Existing `/analytics.html`, `/v4.html`, `/demo.html`, and API routes are retained.
