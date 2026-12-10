from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import os
import json

import asyncpg
import httpx
import relate
import jwt
from jwt import PyJWKClient
from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = PROJECT_ROOT / "data"
DATABASE_PATH = DATA_DIR / "whygraph.rl"

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
DATABASE_URL = os.getenv("DATABASE_URL", "")
CLERK_ISSUER = os.getenv("CLERK_ISSUER", "").rstrip("/")
CLERK_JWKS_URL = os.getenv("CLERK_JWKS_URL", "")

ENTITY_LABELS = ["Person", "Note", "Topic", "Decision", "Source"]

class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)

class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=100000)
    source_type: str = Field(default="manual", max_length=40)

@asynccontextmanager
async def lifespan(app: FastAPI):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    app.state.db = relate.connect(str(DATABASE_PATH))
    app.state.pg = None

    if DATABASE_URL:
        app.state.pg = await asyncpg.create_pool(
            DATABASE_URL,
            ssl="require",
            min_size=1,
            max_size=5,
            command_timeout=15,
        )
        async with app.state.pg.acquire() as conn:
            await conn.execute("""
                CREATE TABLE IF NOT EXISTS whygraph_conversations (
                    id UUID PRIMARY KEY,
                    clerk_user_id TEXT NOT NULL,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)
            await conn.execute("""
                CREATE INDEX IF NOT EXISTS whygraph_conversations_user_idx
                ON whygraph_conversations(clerk_user_id, created_at DESC)
            """)

    print("WhyGraph Relate database connected.")
    print("Neon:", "connected" if app.state.pg else "not configured")
    try:
        yield
    finally:
        if app.state.pg:
            await app.state.pg.close()
        app.state.db.close()

app = FastAPI(
    title="WhyGraph API",
    description="Private personal knowledge graph and AI assistant.",
    version="0.2.0",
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
    allow_headers=["Content-Type", "Authorization"],
)

def get_db(request: Request):
    return request.app.state.db

def verify_user(authorization: str | None):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in to use this feature.")

    if not CLERK_JWKS_URL:
        raise HTTPException(status_code=503, detail="Clerk backend verification is not configured.")

    token = authorization.split(" ", 1)[1]
    try:
        key = PyJWKClient(CLERK_JWKS_URL, cache_keys=True).get_signing_key_from_jwt(token)
        options = {"require": ["sub", "exp"]}
        kwargs = {"algorithms": ["RS256"], "options": options}
        if CLERK_ISSUER:
            kwargs["issuer"] = CLERK_ISSUER
        claims = jwt.decode(token, key.key, **kwargs)
        return claims["sub"]
    except Exception:
        raise HTTPException(status_code=401, detail="Your sign-in session is invalid or expired.")

def count_label(db, label: str) -> int:
    result = db.execute(f"MATCH (n:{label}) RETURN count(n) AS total").single()
    return result["total"] if result else 0

@app.get("/api/health")
async def health(request: Request):
    try:
        result = get_db(request).execute("RETURN 'connected' AS status").single()
        return {
            "status": "healthy",
            "database": result["status"],
            "neon": bool(request.app.state.pg),
            "ai": bool(GROQ_API_KEY or GEMINI_API_KEY),
            "clerk": bool(CLERK_JWKS_URL),
            "version": "0.2.0",
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Database connection failed: {exc}")

@app.get("/api/dashboard")
async def dashboard(request: Request):
    db = get_db(request)
    return {
        "counts": {label.lower(): count_label(db, label) for label in ENTITY_LABELS},
        "status": "connected",
    }

@app.get("/api/notes")
async def get_notes(request: Request):
    db = get_db(request)
    try:
        rows = list(db.execute("""
            MATCH (n:Note)
            RETURN n.title AS title, n.content AS content,
                   n.source_type AS source_type
        """))
        return {"items": [dict(row) for row in rows]}
    except Exception:
        return {"items": []}

@app.post("/api/notes")
async def create_note(payload: NoteCreate, request: Request):
    db = get_db(request)
    try:
        note_id = str(uuid4())
        db.execute("""
            CREATE (n:Note {
                id: $id, title: $title, content: $content,
                source_type: $source_type, created_at: $created_at
            })
        """, {
            "id": note_id,
            "title": payload.title,
            "content": payload.content,
            "source_type": payload.source_type,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        return {"status": "saved", "id": note_id, "title": payload.title}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not save note: {exc}")

@app.post("/api/ask")
async def ask_whygraph(
    payload: AskRequest,
    request: Request,
    authorization: str | None = Header(default=None),
):
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    db = get_db(request)
    lowered = question.lower()

    query = """
        MATCH (n:Note)
        RETURN n.title AS evidence_note, n.content AS evidence
        LIMIT 30
    """
    if any(w in lowered for w in ["who", "person", "people", "introduced"]):
        query = """
            MATCH (p:Person)-[:INTRODUCED]->(t:Topic)<-[:ABOUT]-(n:Note)
            RETURN p.name AS person, t.name AS topic,
                   n.title AS evidence_note, n.content AS evidence LIMIT 30
        """
    elif any(w in lowered for w in ["decision", "decided", "recommend"]):
        query = """
            MATCH (n:Note)-[:SUPPORTS]->(d:Decision)
            RETURN d.title AS decision, n.title AS evidence_note,
                   n.content AS evidence LIMIT 30
        """
    elif any(w in lowered for w in ["topic", "connect", "graph", "knowledge"]):
        query = """
            MATCH (n:Note)-[:ABOUT]->(t:Topic)
            RETURN t.name AS topic, n.title AS evidence_note,
                   n.content AS evidence LIMIT 30
        """

    try:
        evidence = [dict(row) for row in db.execute(query)]
    except Exception:
        evidence = []

    if not evidence:
        evidence_text = "No matching records were found in the current knowledge graph."
    else:
        evidence_text = json.dumps(evidence, ensure_ascii=False, default=str)[:18000]

    system_prompt = (
        "You are WhyGraph, a fast personal knowledge graph assistant. "
        "Answer using only the supplied graph evidence. Never invent people, "
        "decisions, relationships, or facts. If evidence is insufficient, say so. "
        "Be direct, useful, and concise. Distinguish recorded facts from inference."
    )
    user_prompt = f"Question: {question}\n\nGraph evidence:\n{evidence_text}"

    answer = None
    provider = None

    async with httpx.AsyncClient(timeout=18) as client:
        if GROQ_API_KEY:
            try:
                response = await client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {GROQ_API_KEY}"},
                    json={
                        "model": "llama-3.1-8b-instant",
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "temperature": 0.2,
                        "max_tokens": 500,
                    },
                )
                response.raise_for_status()
                answer = response.json()["choices"][0]["message"]["content"]
                provider = "groq"
            except Exception as exc:
                print("Groq request failed; trying fallback:", str(exc)[:300])

        if not answer and GEMINI_API_KEY:
            try:
                response = await client.post(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
                    params={"key": GEMINI_API_KEY},
                    json={
                        "system_instruction": {"parts": [{"text": system_prompt}]},
                        "contents": [{"parts": [{"text": user_prompt}]}],
                        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 500},
                    },
                )
                response.raise_for_status()
                answer = response.json()["candidates"][0]["content"]["parts"][0]["text"]
                provider = "gemini"
            except Exception as exc:
                print("Gemini request failed:", str(exc)[:300])

    if not answer:
        answer = (
            "I couldn't reach the AI service. "
            "Please check the Groq/Gemini API configuration and try again."
        )
        provider = "unavailable"

    user_id = None
    if authorization:
        user_id = verify_user(authorization)

    if user_id and request.app.state.pg:
        try:
            async with request.app.state.pg.acquire() as conn:
                await conn.execute(
                    """INSERT INTO whygraph_conversations
                       (id, clerk_user_id, question, answer)
                       VALUES ($1, $2, $3, $4)""",
                    uuid4(), user_id, question, answer,
                )
        except Exception as exc:
            print("Conversation persistence failed:", str(exc)[:300])

    return {
        "answer": answer,
        "evidence": evidence,
        "confidence": "grounded" if evidence else "insufficient_evidence",
        "provider": provider,
        "data_notice": "Answers are grounded in the records available in your Relate graph.",
    }

@app.get("/api/graph")
async def get_graph(request: Request):
    db = get_db(request)
    nodes = []
    edges = []
    try:
        for label in ENTITY_LABELS:
            rows = list(db.execute(f"MATCH (n:{label}) RETURN n"))
            for row in rows:
                node = row[0]
                nodes.append({
                    "id": str(node.get("id", uuid4())),
                    "label": label,
                    "title": str(node.get("title", node.get("name", label))),
                })
        return {"nodes": nodes, "edges": edges}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not load graph: {exc}")
