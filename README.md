# ESTORA — AI-Native Luxury Real Estate Platform for Egypt

ESTORA is a production-oriented, full-stack AI-native luxury real estate marketplace targeting Egypt (New Cairo, Zamalek, Sheikh Zayed, 6th of October, North Coast, New Administrative Capital, and Mostakbal City).

## Repository Architecture

```text
estora/
├── apps/
│   ├── web/                # Next.js App Router (TypeScript, Tailwind, Framer Motion, GSAP, TanStack Query)
│   └── api/                # FastAPI Modular Monolith (SQLAlchemy 2.0, Alembic, LangGraph, Celery)
├── packages/
│   ├── design-system/      # Editorial Luxury Design Tokens, EGP/sqm formatters, theme CSS
│   └── shared-types/       # Shared TypeScript contracts aligned with Pydantic schemas
├── infrastructure/docker/  # Production Dockerfiles & PostgreSQL PostGIS/pgvector init scripts
├── docs/
│   ├── architecture/       # System architecture & Mermaid diagrams
│   └── api/                # REST API v1 documentation
├── scripts/                # Local Windows/POSIX dev helpers
├── .env.example
└── docker-compose.yml
```

## Key Capabilities

- **Editorial Luxury Bilingual UI (English LTR & Arabic RTL)**: Warm Ivory (`#F6F3ED`), Deep Black (`#141412`), Charcoal (`#22221F`), and Muted Gold (`#B69A62`) paired with Playfair Display, Inter, and IBM Plex Sans Arabic.
- **Premium Motion Engine**: Skippable cinematic intro with `prefers-reduced-motion` support, route transitions, GSAP ScrollTrigger clip/progress reveals with context cleanup, magnetic desktop CTAs, and skeleton states.
- **Full Discovery & Property Details**: Server-side filtering, synchronized interactive Egypt map, PostGIS radius search, full-screen gallery lightbox, payment schedules, inquiry CRM routing, and conflict-checked viewing appointments.
- **Multi-Role Authentication & Portals**: Buyer, Independent Agent, Agency, Developer, and Admin dashboards with strict backend RBAC and organization-level isolation.
- **Independent AI Engine**: Provider-abstracted LLM layer, LangGraph natural language search grounded strictly in database records, RAG assistant with property citations, comparable valuation baseline, and AI listing intelligence.

## Running Locally (Zero-Dependency Dev Mode)

### 1. Backend API (`apps/api`)
```powershell
cd d:\estora\apps\api
uv venv --python 3.12
uv pip install -e ".[dev]"
$env:APP_ENV="development"
$env:DATABASE_URL="sqlite:///./estora_dev.db"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs available at `http://localhost:8000/docs`.

### 2. Frontend Web (`apps/web`)
```powershell
cd d:\estora
npm.cmd install
npm.cmd run dev:web
```
Open `http://localhost:3000`.

### 3. Production Stack (Docker Compose with PostgreSQL + PostGIS + pgvector + Redis + Celery + MinIO)
```bash
cp .env.example .env
docker compose up --build -d
```

## Running Automated Tests

- **Backend (Pytest — RBAC, org isolation, conflict detection, validation, AI grounding)**:
  ```powershell
  cd d:\estora\apps\api
  .\.venv\Scripts\pytest.exe -v
  ```
- **Frontend Typecheck & Unit Tests (Vitest)**:
  ```powershell
  cd d:\estora
  npm.cmd run typecheck
  npm.cmd run test:web
  ```
- **End-to-End (Playwright)**:
  ```powershell
  cd d:\estora\apps\web
  npx playwright test
  ```

## Development Demo Accounts
*(Available only when `APP_ENV=development`)*
- **Buyer**: `buyer@estora.eg` / `EstoraBuyer!2026`
- **Independent Agent**: `agent@estora.eg` / `EstoraAgent!2026`
- **Agency**: `agency@nileatelier.eg` / `EstoraAgency!2026`
- **Developer**: `developer@palmsands.eg` / `EstoraDev!2026`
- **Admin**: `admin@estora.eg` / `EstoraAdmin!2026`
