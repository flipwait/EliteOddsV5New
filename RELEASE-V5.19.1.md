# EliteOdds V5.19.1 — API Router Isolation Patch

- Preserves V5.19.0 Unified Opportunity Center features.
- Changes the consolidated API router to lazy-load only the requested handler.
- Prevents unrelated missing modules from crashing `/api/auth` and every other route at function startup.
- Adds route-scoped error reporting for handler-load failures.
- No new database migration.
- Paper trading only; automated real-money execution remains locked.

This patch does not make unvalidated markets into validated picks and does not unlock A/B grades.
