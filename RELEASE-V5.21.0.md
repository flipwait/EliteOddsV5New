# EliteOdds V5.21.0 — Unified Market Discovery & Player Prop Baseline

## Included
- Opportunity scan requests sportsbook moneyline, spread and full-game total markets in the main five-sport Odds API request; event-level requests retrieve team totals, alternate lines and player props.
- Event-level requests are bounded to three upcoming events per sport and request team totals, alternate spreads/totals plus sport-specific player-prop market keys. Provider-returned alternate lines are stored as REVIEW-only discovery records.
- NBA, NFL and NHL player props are enriched from ESPN public/unofficial player overview and game-log endpoints where the player can be matched and a usable stat series is returned.
- Player-prop records include player identity, line, market side, recent/season summaries, recent game values, minutes/role context when available, projection, no-vig market probability, and a Laplace-smoothed empirical hit-rate probability when at least five non-push game results are available.
- Player-prop empirical probabilities are explicitly unvalidated. All records remain REVIEW; no A/B grade is unlocked. Insufficient sample or unavailable player data results in no model probability.
- Unified Opportunity Center list now displays all stored opportunity market types rather than filtering its scan table to moneylines.
- Scan completion notice includes market counts and diagnostics.
- Market discovery is quota-bounded to three event-level requests per sport per manual scan. This is not a full-slate prop sweep.

## Important limitations
- CBB and CFB player props are not enabled in the configured provider market map; those sports are reported unavailable for player props.
- Player props are only discovered for up to three upcoming events per sport per scan. Actual event/bookmaker coverage depends on The Odds API subscription and available markets.
- NBA/NFL/NHL player stats use ESPN public unofficial endpoints. Player search and stat parsing can fail or change without notice.
- The player-prop probability is an empirical recent-game baseline with Laplace smoothing, not a calibrated model. It does not fully adjust for confirmed lineup, injury, opponent defensive matchup, usage changes, or projected minutes. It must not be treated as a validated edge.
- Spreads, totals, team totals and alternate lines are discovery-only in this release; no validated sport-specific probability models are applied to them.
- Polymarket and Kalshi remain read-only discovery/market comparison integrations. Live betting remains hard-locked; paper trading only.
- No database migration is required.
- Provider API calls were not made during build verification; live availability and quota behavior must be checked by the user's first manual scan.

## Verification
- `npm test` passed.
- 95 JavaScript files syntax-checked.
- Vercel API layout guard passed.
- Added `scripts/test-market-discovery.js` covering spread/total/team-total grouping, player-prop outcome parsing, aggregation and no-vig probability calculation.
