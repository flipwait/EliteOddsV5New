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
