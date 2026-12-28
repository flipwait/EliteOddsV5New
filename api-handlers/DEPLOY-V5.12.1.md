# Deploy EliteOdds V5.12.1

1. Extract this ZIP.
2. Replace the contents of the existing GitHub repository with the ZIP contents (project files are at ZIP root).
3. Commit and push; wait for Vercel Production to show Ready.
4. Open `/v5.html?build=5121` and run a manual scan for NBA (or all sports).
5. Open an NBA opportunity marked REVIEW and inspect its explanation. If ESPN rejects the match, the explanation now includes the specific reason and the scan response includes `modelDiagnostics` with team IDs, venue status/source, and form status.

No migration or new environment variable is required. Keep paper/research mode; live execution remains locked.
