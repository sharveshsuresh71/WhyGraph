# WhyGraph

**Your knowledge, connected. Your decisions, remembered.**

WhyGraph is a local-first knowledge graph workspace connecting people, notes, topics, sources, and decisions using Relate.

## Features

- Interactive knowledge graph visualization.
- Ask questions and retrieve supporting evidence.
- Explore connected people, topics, and decisions.
- Decision timeline and forgotten connections.
- Graph health dashboard and insights.
- Local persistent graph storage.

## Technology

- Frontend: React, TypeScript, Vite, Three.js.
- Backend: Python, FastAPI.
- Graph database: Relate.

## Architecture

The React frontend communicates with a FastAPI backend. The backend maintains a Relate connection and queries the persistent graph database.

Graph entities include Person, Note, Topic, Decision, and Source.

## Run locally

### Backend

Run from the project root:

```powershell
cd backend
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

## Data and privacy

WhyGraph uses a local persistent Relate database. The local database and runtime data are excluded from Git. Demo records are fictional examples.

## Demo

Add your demo video or deployed application link here.

## License

Add your chosen license before public release.
