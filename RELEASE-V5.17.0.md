# EliteOdds V5.17.0 — Audit Hardening

## Included
- Synchronized package, dashboard, system-check, and prediction-engine build identifiers to V5.17.0.
- Corrected the prediction engine's stale V5.11.1 response metadata.
- Made `/api/backtest` explicitly identify itself as a settled-record performance summary, not historical replay or walk-forward backtesting.
- Made `/api/validation-report` explicitly report that historical replay and walk-forward testing are not implemented and that the 100-record threshold does not validate a model or unlock A/B grades.
- Added automated release tests for build-label consistency and validation-report honesty.
- No database migration required.

## Important scope limits
This is an audit-hardening release, not a claim that every previously identified product gap is solved. The five sport engines remain baseline models, not a validated ensemble. Genuine walk-forward backtesting still requires point-in-time historical features, odds, and independently verified outcomes; this release does not fabricate those data. Polymarket liquidity/order-book data is not yet incorporated into the automatic decision engine. Automatic player-prop discovery and model-backed prop scanning are not complete. ESPN remains an unofficial public data source for NBA/NFL/NHL.

## Safety
- A/B grades remain locked.
- REVIEW/NO BET behavior remains in force for unvalidated models.
- Scheduled scanning remains disabled unless a real scheduler is implemented and tested.
- Real-money execution remains locked; paper trading only.

## Verification
Run `npm test`. This suite checks syntax and the existing edge, snapshots, college engine, market matching, connection, paper-trading, five-sport, opportunity-scan, ESPN, release-diagnostics, system-check, build-version and validation-honesty tests. Passing tests demonstrate the tested code paths only; they do not establish live provider availability or predictive accuracy.
