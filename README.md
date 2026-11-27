# FRIENDGRAPH — Visual Friend & Relationship Network Manager

**Tagline:** *"Your People. Your Connections. One Visual Space."*

FriendGraph is a full-stack visual relationship management platform inspired by the node-based workflow editor of n8n, Obsidian graph view, and modern personal knowledge graphs. Every contact is an interactive node on an infinite React Flow canvas persisted in PostgreSQL through FastAPI.

## Tech Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `@xyflow/react` (React Flow), Zustand, Framer Motion, Lucide React, `html-to-image`, `jspdf`
- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2, Alembic, `psycopg` v3, Argon2 (`argon2-cffi`)
- **Database:** PostgreSQL (no Docker required; configured for Neon Lakebase Postgres or any standard PostgreSQL `DATABASE_URL`)

## Project Structure

```text
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── pyproject.toml
│   ├── uv.lock
│   ├── alembic.ini
│   ├── auth/          # Argon2 hashing, HTTP-only session cookies, CSRF & rate limiting
│   ├── database/      # SQLAlchemy engine & session management
│   ├── models/        # PostgreSQL tables & indexes
│   ├── schemas/       # Pydantic v2 request/response models
│   ├── routes/        # FastAPI REST endpoints
│   ├── services/      # Graph analysis, auto-layout, import/export, private photo storage
│   ├── migrations/    # Alembic schema migrations
│   └── tests/         # End-to-end API & isolation tests
├── frontend/
│   ├── app/           # App Router pages (/, /login, /register, /dashboard, /network, /settings)
│   ├── components/    # GraphCanvas, PersonNode, ConnectionEdge, PersonDetailsPanel, etc.
│   ├── store/         # Zustand auth & app stores
│   ├── lib/           # Typed API client with CSRF handling
│   └── types/         # TypeScript interfaces
└── README.md
```

## Setup & Running Locally (No Docker)

### 1. Backend (FastAPI + PostgreSQL + uv)

1. Configure `backend/.env` (see `backend/.env.example`) with your PostgreSQL `DATABASE_URL` and `SECRET_KEY`.
2. Sync dependencies with `uv` and run migrations:
   ```bash
   cd backend
   uv sync
   uv run alembic upgrade head
   ```
3. Start the FastAPI server:
   ```bash
   cd backend
   uv run uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```
4. Run backend tests:
   ```bash
   cd backend
   uv run pytest -v
   ```

### 2. Frontend (Next.js)

1. Install dependencies & start the dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Open `http://localhost:3000`. Next.js automatically proxies `/api/*` requests to `http://127.0.0.1:8000/api/*` so HTTP-only cookies and CSRF tokens work seamlessly on the same origin.

## Keyboard Shortcuts (Canvas Editor)

- `Ctrl/Cmd + S` — Save network layout & viewport
- `Ctrl/Cmd + Z` — Undo node movement or style change
- `Ctrl/Cmd + Shift + Z` — Redo
- `Ctrl/Cmd + C` / `Ctrl/Cmd + V` — Copy & paste selected nodes
- `Ctrl/Cmd + F` — Global contact search & focus
- `Delete` / `Backspace` — Remove selected nodes or connections
- `Escape` — Close active dialogs

## Deploying to Neon + Render + Vercel

1. **Neon (PostgreSQL)**:
   - Create/claim a Neon project and copy both the **Pooled** connection string (`DATABASE_URL`) and **Direct/Unpooled** connection string (`DATABASE_URL_UNPOOLED`).
2. **Render (FastAPI Backend)**:
   - Push the repository to GitHub and deploy via the included `render.yaml` Blueprint (or create a Python Web Service with Root Directory `backend`, Build Command `pip install uv && uv sync --frozen --no-dev`, and Start Command `uv run alembic upgrade head && uv run uvicorn main:app --host 0.0.0.0 --port $PORT`).
   - Set `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `FRONTEND_URL`, `CORS_ORIGINS`, `ENVIRONMENT=production`, `COOKIE_SECURE=true`, and `COOKIE_SAMESITE=lax`.
   - For persistent profile photos across Render redeploys, configure `S3_BUCKET`, `S3_ENDPOINT_URL`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_REGION`.
3. **Vercel (Next.js Frontend)**:
   - Import the repo in Vercel with Root Directory set to `frontend`.
   - Add environment variable `BACKEND_URL=https://<your-render-service>.onrender.com` (no trailing slash).
   - Deploy! Vercel's Next.js `rewrites()` proxies `/api/*` to Render so HTTP-only cookies and CSRF tokens work first-party on your Vercel domain.
   - Update Render's `FRONTEND_URL` and `CORS_ORIGINS` with your final `https://<your-app>.vercel.app` URL.
