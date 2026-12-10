WHYGRAPH WORKSPACE UI UPGRADE

This package upgrades the complete workspace UI while preserving the current local API workflows.

Files included:
- src/App.tsx: fixes the App.css import casing.
- src/App.css: complete responsive lavender/deep-ink workspace design system.
- src/index.css: removes Vite starter root sizing/centering constraints.
- src/app/pages/Dashboard.tsx: refreshed overview copy and useful navigation actions; live Relate stats remain API-backed.
- src/app/pages/WorkspacePages.tsx: redesigned Ask WhyGraph, Explore Graph, My Knowledge, People, Decision records, Forgotten Connections, Graph Health, Import Data and Settings pages.

Existing backend endpoints are retained:
- GET /api/dashboard
- GET /api/graph
- GET /api/notes
- POST /api/notes
- POST /api/ask

No database, backend, graph schema or stored data files are included or changed.
The graph explorer continues to use the existing GraphScene component and local graph API.
Import continues to save Markdown/text/bookmark entries as notes. It does not claim to extract entities or relationships.
The decision page explicitly avoids presenting records as chronologically sorted when timestamps are unavailable.
The Forgotten Connections page labels its low-degree calculation as a heuristic, not a claim about a user's memory.

APPLY:
1. Extract this ZIP into the existing frontend folder and overwrite matching files.
2. Run npm run build.
3. Run npm run dev.
4. Keep the local backend running in its separate PowerShell window.

The archive contains source files only; it does not contain node_modules or backend/database files.
