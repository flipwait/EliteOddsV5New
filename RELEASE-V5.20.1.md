# EliteOdds V5.21.0 — Market Detail UI Fix

## Fixes
- Replaced the default raw JSON dump in All Available Markets > Details with readable grouped cards for market/model summary, original scoring model, adjustments/matchup, market intelligence, and source freshness.
- Retained technical evidence in an optional collapsed disclosure instead of displaying it as the main detail view.
- Fixed the Details modal close button using delegated document-level click handling. The modal markup is rendered after the main script, so the previous direct binding ran before the button existed.
- Added backdrop-click and Escape-key close behavior.
- Kept model outputs, weights, adjustments, and smart-money status evidence-based; missing inputs remain explicitly unavailable.
- Updated build identifiers to V5.21.0.

## Verification
- `npm test` passed.
- 93 JavaScript files syntax-checked.
- Vercel API layout guard passed.
- Existing model, market, API routing, paper-trading/live-lock, and release checks passed.
- Added market-detail UI regression tests for readable details, close handling, Escape, and collapsed technical evidence.

No database migration is required. Paper trading remains enabled; real-money execution remains locked.
