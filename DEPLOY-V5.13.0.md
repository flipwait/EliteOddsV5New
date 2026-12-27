# Deploy EliteOdds V5.13.0

1. Extract this ZIP.
2. Upload the ZIP contents (not the enclosing folder) into the existing GitHub repository root.
3. Commit and push.
4. Wait for the Vercel Production deployment to report Ready.
5. Refresh the app and confirm `BUILD V5.13.0` in the top bar and `RUNNING BUILD · V5.13.0` in the sidebar.
6. Run a manual five-sport scan. The completion notice lists provider-model rejection reasons; open a matchup and check **Explanation and checks** for structured ESPN matching diagnostics.

No database migration is required for this release. Keep live execution disabled. All unvalidated model baselines remain REVIEW.
