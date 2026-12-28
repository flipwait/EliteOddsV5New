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
