# Deploy V5.21.0

1. Download and extract the complete V5.21.0 ZIP.
2. Upload the extracted contents to the root of the existing EliteOdds GitHub repository, replacing the previous build files.
3. Commit and push. Vercel should deploy from the existing GitHub integration.
4. Confirm the dashboard displays BUILD V5.21.0.
5. Open Opportunity Center → All available markets → Details. Confirm the details are grouped into readable sections, the technical JSON is collapsed under “Technical evidence (optional)”, and Close / Escape dismisses the panel.

No Neon migration or environment-variable changes are required. Keep existing production environment variables unchanged.
