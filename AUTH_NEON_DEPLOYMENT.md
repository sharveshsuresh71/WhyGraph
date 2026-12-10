# WhyGraph: Clerk + Neon deployment

## What changed
- Clerk sign-in/sign-up routes protect the workspace.
- All private API routes verify a Clerk Bearer session token.
- Notes and AI conversation history are stored in Neon PostgreSQL and scoped by `clerk_user_id`.
- Vercel preview CORS allows preview hostnames ending in `-shark20.vercel.app`, plus the known production URLs and localhost.
- Render starts `app.main_v2:app` using the included `render.yaml`.

## 1. Clerk
In the Clerk Dashboard:
1. Create/use your WhyGraph application.
2. Add your Vercel production domain and preview domain pattern to Clerk's allowed domains/redirect settings as appropriate.
3. Copy the **Publishable key** into Vercel as `VITE_CLERK_PUBLISHABLE_KEY`.
4. In Render, set:
   - `CLERK_ISSUER` to the issuer URL shown for your Clerk instance (usually your Clerk domain, with no trailing slash).
   - `CLERK_JWKS_URL` to `https://YOUR-CLERK-DOMAIN/.well-known/jwks.json`.

Do not put the Clerk Secret Key in frontend/Vercel variables. The API verifies Clerk-issued session JWTs using the public JWKS endpoint.

## 2. Neon
1. Create a Neon PostgreSQL project.
2. Copy its pooled connection string.
3. Add it to Render as `DATABASE_URL`. Keep the SSL parameters supplied by Neon.
4. On startup, WhyGraph creates `whygraph_notes` and `whygraph_conversations` plus indexes automatically.

## 3. Render
Deploy the repository using `render.yaml`, or set these values manually:
- Root directory: `backend`
- Build command: `pip install -r requirements.txt`
- Start command: `uvicorn app.main_v2:app --host 0.0.0.0 --port $PORT`

Set `DATABASE_URL`, `CLERK_ISSUER`, `CLERK_JWKS_URL`, and optional `GROQ_API_KEY` / `GEMINI_API_KEY` in Render Environment.

## 4. Vercel
Set:
- `VITE_CLERK_PUBLISHABLE_KEY`
- `VITE_API_BASE_URL` = your Render service URL, e.g. `https://whygraph-api.onrender.com`

Redeploy the Vercel frontend after changing environment variables.

## 5. Local development
Copy `frontend/.env.example` to `frontend/.env.local`, replace both values, then run the frontend with `npm run dev` from `frontend`.
Run the backend from `backend` with `uvicorn app.main_v2:app --reload --port 8000`.

## Data and privacy notes
- New notes and conversations are saved in Neon under the authenticated Clerk user ID.
- The graph API returns only the signed-in user's Neon notes.
- Existing records in the old local Relate `.rl` database are not automatically copied into Neon. This avoids silently importing shared/demo records into an individual's private account. Keep a backup of the old database before any migration.
- `/api/health` is intentionally public and reports service configuration only. Dashboard, notes, graph, and ask endpoints require authentication.
