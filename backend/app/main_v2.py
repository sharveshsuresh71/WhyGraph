from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4
import json
import os

import asyncpg
import httpx
import jwt
from jwt import PyJWKClient
from fastapi import FastAPI, HTTPException, Request, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
CLERK_ISSUER = os.getenv("CLERK_ISSUER", "").rstrip("/")
CLERK_JWKS_URL = os.getenv("CLERK_JWKS_URL", "").strip()

class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)

class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=100000)
    source_type: str = Field(default="manual", max_length=40)

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.pg = None
    if DATABASE_URL:
        app.state.pg = await asyncpg.create_pool(
            DATABASE_URL, ssl="require", min_size=1, max_size=5, command_timeout=20
        )
        async with app.state.pg.acquire() as conn:
            await conn.execute("""
                CREATE TABLE IF NOT EXISTS whygraph_notes (
                    id UUID PRIMARY KEY,
                    clerk_user_id TEXT NOT NULL,
                    title TEXT NOT NULL,
                    content TEXT NOT NULL,
                    source_type TEXT NOT NULL DEFAULT 'manual',
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
            """)
            await conn.execute("""
                CREATE INDEX IF NOT EXISTS whygraph_notes_user_idx
                ON whygraph_notes(clerk_user_id, created_at DESC)
            """)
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
    print("WhyGraph Neon:", "connected" if app.state.pg else "NOT CONFIGURED")
    try:
        yield
    finally:
        if app.state.pg:
            await app.state.pg.close()

app = FastAPI(
    title="WhyGraph API",
    description="Private, Clerk-authenticated personal knowledge graph.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "https://whygraph-lmkw5whuq-shark20.vercel.app",
        "https://whygraph-m7jp6s937-shark20.vercel.app",
    ],
    # Allows Vercel preview deployments belonging to the shark20 account,
    # without allowing arbitrary origins.
    allow_origin_regex=r"^https://[a-z0-9-]+-shark20\.vercel\.app$",
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=600,
)

def get_pool(request: Request):
    pool = request.app.state.pg
    if pool is None:
        raise HTTPException(status_code=503, detail="Neon database is not configured on the backend.")
    return pool

def verify_user(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in to use WhyGraph.")
    if not CLERK_JWKS_URL:
        raise HTTPException(status_code=503, detail="Clerk backend verification is not configured.")
    token = authorization.split(" ", 1)[1].strip()
    try:
        key = PyJWKClient(CLERK_JWKS_URL, cache_keys=True).get_signing_key_from_jwt(token)
        kwargs = {"algorithms": ["RS256"], "options": {"require": ["sub", "exp"]}}
        if CLERK_ISSUER:
            kwargs["issuer"] = CLERK_ISSUER
        claims = jwt.decode(token, key.key, **kwargs)
        user_id = claims.get("sub")
        if not user_id:
            raise ValueError("Missing Clerk subject")
        return user_id
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=401, detail="Your Clerk session is invalid or expired.")

def require_user(authorization: str | None = Header(default=None)) -> str:
    return verify_user(authorization)

@app.get("/api/health")
async def health(request: Request):
    return {
        "status": "healthy",
        "neon": bool(request.app.state.pg),
        "clerk": bool(CLERK_JWKS_URL),
        "ai": bool(GROQ_API_KEY or GEMINI_API_KEY),
        "version": "1.0.0",
    }

@app.get("/api/dashboard")
async def dashboard(request: Request, authorization: str | None = Header(default=None)):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    async with pool.acquire() as conn:
        note_count = await conn.fetchval(
            "SELECT COUNT(*) FROM whygraph_notes WHERE clerk_user_id=$1", user_id
        )
        people_count = await conn.fetchval(
            """SELECT COUNT(*) FROM whygraph_notes
               WHERE clerk_user_id=$1 AND source_type='person'""", user_id
        )
        decision_count = await conn.fetchval(
            """SELECT COUNT(*) FROM whygraph_notes
               WHERE clerk_user_id=$1 AND source_type='decision'""", user_id
        )
    entities = {
        "persons": int(people_count or 0), "notes": int(note_count or 0),
        "topics": 0, "decisions": int(decision_count or 0), "sources": 0,
    }
    total = sum(entities.values())
    return {
        "entities": entities, "connections": 0, "total_entities": total,
        "database": "connected", "data_mode": "neon",
    }

@app.get("/api/notes")
async def get_notes(request: Request, authorization: str | None = Header(default=None)):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id::text AS id, title, content, source_type,
                      created_at, 'user' AS confidence
               FROM whygraph_notes WHERE clerk_user_id=$1
               ORDER BY created_at DESC LIMIT 500""", user_id
        )
    return {"items": [dict(row) for row in rows]}

@app.post("/api/notes")
async def create_note(
    payload: NoteCreate, request: Request,
    authorization: str | None = Header(default=None),
):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    note_id = uuid4()
    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO whygraph_notes
               (id, clerk_user_id, title, content, source_type)
               VALUES ($1, $2, $3, $4, $5)""",
            note_id, user_id, payload.title.strip(), payload.content.strip(),
            payload.source_type.strip() or "manual",
        )
    return {"status": "saved", "id": str(note_id), "title": payload.title}

@app.get("/api/graph")
async def get_graph(request: Request, authorization: str | None = Header(default=None)):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id::text AS id, title, content, source_type, created_at
               FROM whygraph_notes WHERE clerk_user_id=$1
               ORDER BY created_at DESC LIMIT 500""", user_id
        )
    nodes = [{
        "id": row["id"],
        "type": "Note",
        "label": row["title"],
        "title": row["title"],
        "properties": {
            "content": row["content"],
            "source_type": row["source_type"],
            "created_at": row["created_at"].isoformat() if row["created_at"] else None,
        },
    } for row in rows]
    return {"nodes": nodes, "edges": [], "node_count": len(nodes), "relationship_count": 0}

@app.get("/api/conversations")
async def get_conversations(request: Request, authorization: str | None = Header(default=None)):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT id::text AS id, question, answer, created_at
               FROM whygraph_conversations WHERE clerk_user_id=$1
               ORDER BY created_at DESC LIMIT 100""", user_id
        )
    return {"items": [dict(row) for row in rows]}

@app.post("/api/ask")
async def ask_whygraph(
    payload: AskRequest, request: Request,
    authorization: str | None = Header(default=None),
):
    user_id = verify_user(authorization)
    pool = get_pool(request)
    question = payload.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Please enter a question.")

    async with pool.acquire() as conn:
        rows = await conn.fetch(
            """SELECT title, content FROM whygraph_notes
               WHERE clerk_user_id=$1 ORDER BY created_at DESC LIMIT 100""", user_id
        )
    evidence = [{"evidence_note": row["title"], "evidence": row["content"]} for row in rows]
    evidence_text = json.dumps(evidence, ensure_ascii=False, default=str)[:18000]
    system_prompt = (
        "You are WhyGraph, a personal knowledge assistant. Answer only from the "
        "provided user's saved notes. Never invent facts. If evidence is insufficient, say so."
    )
    user_prompt = f"Question: {question}\n\nUser's saved notes:\n{evidence_text}"
    answer = None
    provider = "unavailable"

    async with httpx.AsyncClient(timeout=20) as client:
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
                        "temperature": 0.2, "max_tokens": 500,
                    },
                )
                response.raise_for_status()
                answer = response.json()["choices"][0]["message"]["content"]
                provider = "groq"
            except Exception as exc:
                print("Groq request failed:", str(exc)[:250])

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
                print("Gemini request failed:", str(exc)[:250])

    if not answer:
        answer = (
            "I couldn't reach the configured AI provider. Your saved notes are still "
            "available; check the GROQ_API_KEY or GEMINI_API_KEY backend setting."
        )

    async with pool.acquire() as conn:
        await conn.execute(
            """INSERT INTO whygraph_conversations
               (id, clerk_user_id, question, answer) VALUES ($1, $2, $3, $4)""",
            uuid4(), user_id, question, answer,
        )
    return {
        "answer": answer,
        "evidence": evidence,
        "confidence": "grounded" if evidence else "insufficient_evidence",
        "provider": provider,
        "data_notice": "Answers use only notes saved in your private Neon account.",
    }
