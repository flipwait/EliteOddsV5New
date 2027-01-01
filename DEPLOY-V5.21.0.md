# Deploy EliteOdds V5.21.0

1. Download and extract the ZIP.
2. Upload the extracted contents directly into the root of the existing EliteOdds GitHub repository. Do not upload the ZIP itself and do not create a nested `EliteOdds-V5.21.0` folder.
3. Commit and push. Vercel should deploy automatically.
4. Confirm the dashboard header shows `BUILD V5.21.0`.
5. Run one manual `Scan All Sports & Markets` scan. Review the scan notice for market counts, unsupported player props, and provider diagnostics.

No Neon migration is required. Existing environment variables are reused. Do not add API keys to source files or send them in chat.

## Expected behavior
- Moneyline, spread and full-game total discovery is requested across all five sports; event-level team totals, alternate lines and props are requested for up to three upcoming events per sport.
- Alternate spread/total and player-prop requests are bounded to up to three upcoming events per sport to limit API usage.
- Player-prop empirical probabilities remain REVIEW and unvalidated. CBB/CFB player-prop discovery is reported unavailable in this release.
- Spreads, totals, team totals and alternate lines are discovery-only; they do not receive fabricated model probabilities or edges.
- Live execution remains disabled; paper trading only.
