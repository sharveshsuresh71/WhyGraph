# WhyGraph UI redesign package

This package replaces the landing-page presentation and the workspace visual theme while preserving the existing dashboard and workspace page logic.

## Files included
- `src/App.tsx` — fixes the stylesheet import casing for case-sensitive build environments.
- `src/App.css` — complete lavender / deep-ink workspace theme.
- `src/index.css` — removes the starter template's fixed-width centered root layout.
- `src/pages/WhyGraphLanding.tsx` — revised scroll-driven landing page and 3D knowledge graph.
- `src/pages/WhyGraphLanding.css` — landing page layout, typography, scroll chapters and responsive styles.
- `src/app/pages/Dashboard.tsx` — retains existing Relate-connected dashboard and corrects status copy to use API values.

`WorkspacePages.tsx`, `GraphScene.tsx`, API endpoints and Relate database logic are intentionally left unchanged. The new workspace theme styles the existing Ask, Explore, Knowledge, People, Timeline, Forgotten Connections, Import, Health and Settings screens.

## Apply
Extract the archive directly into the existing `frontend` folder and allow file replacement. Then run:

```powershell
cd "$env:USERPROFILE\Downloads\WHYGRAPH\frontend"
npm run build
npm run dev
```

Open `http://localhost:5173/` for the landing page. Select **Open Workspace** to enter the dashboard.

## Notes
- This package does not include `node_modules`, backend files or database files.
- Google Fonts are requested by the CSS; system fallbacks are provided.
- The 3D landing visual is an illustrative graph motif, not a visualization of the user's stored graph. The workspace graph continues to use the existing live graph API.
