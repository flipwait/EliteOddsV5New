# EliteOdds V5.21.3 — Market Identity & Link Integrity

## Fixes
- All Available Markets now displays the actual player-prop market title before the parent game title.
- Polymarket game links are built from the provider event slug and are separate from the market-contract link.
- Player-prop YES/NO sides are labelled using the parsed player and exact threshold; when identity or line parsing is missing, the UI uses neutral YES/NO rather than incorrectly displaying matchup team names.
- Special-market model audit metadata no longer borrows team moneyline form probability or team blend weights.
- All baseline probabilities remain unvalidated; A/B grades and live execution remain disabled.

## Important limitations
- This is a data-integrity and presentation repair, not proof that every provider market is correctly classified or that spreads/totals/player props have validated predictive models.
- Spreads and totals remain discovery-only unless an explicitly supported model path has the required inputs.
- ESPN player statistics are from an unofficial public endpoint.
- No database migration is required.
