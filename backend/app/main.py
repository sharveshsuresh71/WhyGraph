from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

import relate
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


# WHYGRAPH DATABASE
PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"
DATABASE_PATH = DATA_DIR / "whygraph.rl"

ENTITY_LABELS = ["Person", "Note", "Topic", "Decision", "Source"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    # One connection, opened and used on the application event-loop thread.
    app.state.db = relate.connect(str(DATABASE_PATH))

    print(f"WhyGraph database connected: {DATABASE_PATH}")

    try:
        yield
    finally:
        app.state.db.close()
        print("WhyGraph database connection closed.")


app = FastAPI(
    title="WhyGraph API",
    description="Private, local-first personal knowledge graph.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:4173",
        "http://localhost:4173",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "https://whygraph-lmkw5whuq-shark20.vercel.app",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)


# REQUEST MODELS
class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=100000)
    source_type: str = Field(default="manual", max_length=40)


# HELPERS
def get_db(request: Request):
    return request.app.state.db


def count_label(db, label: str) -> int:
    # Labels come only from the fixed ENTITY_LABELS list.
    result = db.execute(
        f"MATCH (n:{label}) RETURN count(n) AS total"
    ).single()

    return result["total"] if result else 0


# HEALTH
@app.get("/api/health")
async def health(request: Request):
    try:
        db = get_db(request)
        result = db.execute(
            "RETURN 'connected' AS status"
        ).single()

        return {
            "status": "healthy",
            "database": result["status"],
            "database_file": str(DATABASE_PATH),
            "version": "0.1.0",
        }
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Database connection failed: {exc}",
        )


# DASHBOARD
@app.get("/api/dashboard")
async def dashboard(request: Request):
    db = get_db(request)

    counts = {
        label.lower() + "s": count_label(db, label)
        for label in ENTITY_LABELS
    }

    relationship_result = db.execute(
        "MATCH ()-[r]->() RETURN count(r) AS total"
    ).single()

    relationship_count = (
        relationship_result["total"] if relationship_result else 0
    )

    return {
        "entities": counts,
        "connections": relationship_count,
        "total_entities": sum(counts.values()),
        "database": "connected",
        "data_mode": "local",
    }


# CREATE NOTE
@app.post("/api/notes", status_code=201)
async def create_note(payload: NoteCreate, request: Request):
    db = get_db(request)

    note_id = str(uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()

    try:
        db.execute(
            """
            CREATE (n:Note {
                id: $id,
                title: $title,
                content: $content,
                source_type: $source_type,
                created_at: $created_at,
                updated_at: $updated_at,
                confidence: 'Explicit'
            })
            """,
            {
                "id": note_id,
                "title": payload.title.strip(),
                "content": payload.content,
                "source_type": payload.source_type,
                "created_at": timestamp,
                "updated_at": timestamp,
            },
        )

        return {
            "success": True,
            "message": "Note saved to the local graph database.",
            "note": {
                "id": note_id,
                "title": payload.title.strip(),
                "content": payload.content,
                "source_type": payload.source_type,
                "created_at": timestamp,
                "confidence": "Explicit - fictional demo records",
            },
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not save note: {exc}",
        )


# LIST NOTES
@app.get("/api/notes")
async def list_notes(request: Request):
    db = get_db(request)

    try:
        cursor = db.execute(
            """
            MATCH (n:Note)
            RETURN
                n.id AS id,
                n.title AS title,
                n.content AS content,
                n.source_type AS source_type,
                n.created_at AS created_at,
                n.confidence AS confidence
            ORDER BY n.created_at DESC
            LIMIT 100
            """
        )

        items = [dict(row) for row in cursor]

        return {
            "items": items,
            "count": len(items),
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Could not retrieve notes: {exc}",
        )


@app.get("/")
async def root():
    return {
        "name": "WhyGraph API",
        "status": "running",
        "docs": "/docs",
    }

# REAL GRAPH API
@app.post("/api/ask")
async def ask_whygraph(payload: dict, request: Request):
    question = str(payload.get("question", "")).strip()

    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    db = get_db(request)
    lowered = question.lower()

    if any(word in lowered for word in ["privacy", "private", "local data", "offline", "device"]):
        query = """
        MATCH (n:Note)-[:SUPPORTS]->(d:Decision)-[:ABOUT]->(t:Topic)
        WHERE d.title = 'Keep personal knowledge data local'
        RETURN
            d.title AS decision,
            n.title AS evidence_note,
            n.content AS evidence,
            t.name AS topic
        """
        intent = "privacy"

    elif any(word in lowered for word in ["postgres", "database", "sql", "transaction"]):
        query = """
        MATCH (p:Person)-[:RECOMMENDED]->(d:Decision)<-[:SUPPORTS]-(n:Note)
        RETURN
            p.name AS person,
            d.title AS decision,
            n.title AS evidence_note,
            n.content AS evidence
        """
        intent = "database"

    elif any(word in lowered for word in ["who", "person", "introduced", "people"]):
        query = """
        MATCH (p:Person)-[:INTRODUCED]->(t:Topic)<-[:ABOUT]-(n:Note)
        RETURN
            p.name AS person,
            t.name AS topic,
            n.title AS evidence_note,
            n.content AS evidence
        """
        intent = "people"

    elif any(word in lowered for word in ["graph", "topic", "knowledge", "notes", "connect"]):
        query = """
        MATCH (n:Note)-[:ABOUT]->(t:Topic)
        RETURN
            t.name AS topic,
            n.title AS evidence_note,
            n.content AS evidence
        """
        intent = "topic"

    else:
        query = ""
        intent = "unknown"

    try:
        evidence = []

        if query:
            rows = list(db.execute(query))
            evidence = [dict(row) for row in rows]

        if not evidence:
            answer = "I could not find matching evidence for this question in the current graph. Try asking about a recorded decision, person, privacy requirement or topic."
        elif intent == "privacy":
            decisions = sorted({str(item["decision"]) for item in evidence if item.get("decision")})
            answer = (
                f"The graph records the privacy decision: {', '.join(decisions)}. "
                f"I found {len(evidence)} supporting note(s) connected to this decision."
            )
        elif intent == "database":
            people = sorted({str(item["person"]) for item in evidence if item.get("person")})
            decisions = sorted({str(item["decision"]) for item in evidence if item.get("decision")})
            answer = (
                f"The graph records {', '.join(people)} as recommending "
                f"{', '.join(decisions)}. I found {len(evidence)} supporting evidence record(s)."
            )
        elif intent == "people":
            people = sorted({str(item["person"]) for item in evidence if item.get("person")})
            topics = sorted({str(item["topic"]) for item in evidence if item.get("topic")})
            answer = (
                f"The graph records {', '.join(people)} as introducing "
                f"{', '.join(topics)}. I found {len(evidence)} connected evidence record(s)."
            )
        else:
            topics = sorted({str(item["topic"]) for item in evidence if item.get("topic")})
            answer = (
                f"The graph contains notes connected to {', '.join(topics)}. "
                f"I found {len(evidence)} matching evidence record(s)."
            )

        return {
            "question": question,
            "answer": answer,
            "evidence": evidence,
            "cypher": query.strip() if query else None,
            "confidence": "Explicit - fictional demo records" if evidence else "No matching evidence",
            "data_notice": "These are synthetic demonstration records, not personal memories."
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Graph question failed: {exc}"
        )
@app.get("/api/graph")
async def get_graph(request: Request):
    db = get_db(request)

    try:
        node_rows = db.execute("""
            MATCH (n)
            RETURN labels(n) AS labels, properties(n) AS properties
        """)

        nodes = []
        for row in node_rows:
            props = dict(row["properties"])
            labels = row["labels"] or []
            node_type = labels[0] if labels else "Unknown"

            nodes.append({
                "id": props.get("id"),
                "type": node_type,
                "label": props.get("name") or props.get("title") or props.get("id"),
                "properties": props
            })

        edge_rows = db.execute("""
            MATCH (a)-[r]->(b)
            RETURN
                a.id AS source,
                type(r) AS relationship,
                b.id AS target,
                properties(r) AS properties
        """)

        edges = []
        for row in edge_rows:
            edges.append({
                "id": f"{row['source']}-{row['relationship']}-{row['target']}",
                "source": row["source"],
                "target": row["target"],
                "relationship": row["relationship"],
                "properties": dict(row["properties"])
            })

        return {
            "nodes": nodes,
            "edges": edges,
            "node_count": len(nodes),
            "relationship_count": len(edges)
        }

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Graph retrieval failed: {exc}"
        )





