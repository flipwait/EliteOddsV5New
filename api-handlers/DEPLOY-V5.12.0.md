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
