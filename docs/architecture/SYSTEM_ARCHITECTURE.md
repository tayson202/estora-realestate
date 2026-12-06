# ESTORA — System Architecture

## 1. High-Level Modular Monolith Architecture

```mermaid
flowchart TB
  Client["Next.js App Router (LTR / RTL, Framer Motion, GSAP)"] -->|"REST /api/v1 + JWT / Cookies"| API["FastAPI Modular Monolith"]
  API --> Auth["Auth, RBAC & Org Isolation"]
  API --> Catalog["Properties, Projects, Developers, Agents, Locations"]
  API --> Engagement["Favorites, Comparisons, Saved Searches, Inquiries, Appointments"]
  API --> AI["AI Engine (LangGraph, LLM Abstraction, RAG, Valuation)"]
  API --> Admin["Moderation, Verification, Audit Logs"]

  Auth & Catalog & Engagement & Admin --> DB[("PostgreSQL + PostGIS + pgvector")]
  AI --> DB
  API -->|"Async Tasks"| Redis[("Redis Broker")]
  Redis --> Celery["Celery Background Workers"]
  Celery --> DB
  API -->|"Validated Media"| S3[("S3 / MinIO Storage")]
```

## 2. Database & Geospatial Indexing

- All 34 relational tables use UUID primary keys (`GUID`), created/updated/soft-delete timestamps, and foreign key cascades.
- `properties` stores numeric `price_egp` (`NUMERIC(16, 2)`), `area_sqm`, `latitude`, `longitude`, and a `384`-dim semantic `embedding` (`VECTOR(384)` on PostgreSQL).
- PostgreSQL migrations automatically enable `postgis` and `vector` extensions and create:
  - `ix_properties_postgis_point` (`GIST` functional geography index on `(longitude, latitude)`)
  - `ix_properties_embedding_hnsw` (`HNSW` cosine distance index via `pgvector`)

## 3. AI Engine Grounding Pipeline

```mermaid
sequenceDiagram
  participant Buyer
  participant API as FastAPI /ai/search
  participant LG as LangGraph Workflow
  participant DB as PostgreSQL + pgvector

  Buyer->>API: "3-bedroom apartment in New Cairo under 7M EGP near international schools"
  API->>LG: Parse Natural Language
  LG->>LG: Extract hard constraints (city=New Cairo, min_bedrooms=3, max_price=7000000)
  LG->>DB: Deterministic SQL Query (status='published' + hard filters)
  DB-->>LG: Verified candidate rows
  LG->>LG: Vector similarity + soft preference scoring
  LG-->>API: Grounded matches + match reasons + AIUsageLog
  API-->>Buyer: Verified residences (zero fabricated listings)
```

## 4. Security & Multi-Tenant Isolation

- **Role-Based Access Control (RBAC)**: `buyer`, `agent`, `agency`, `developer`, `admin` enforced via FastAPI dependencies (`require_roles(...)`).
- **Organization Isolation**: Every property, project, lead, and appointment is scoped to `organization_id`; cross-organization mutation raises `403 Forbidden`.
- **Unverified Publishing Prevention**: Non-admin users cannot publish properties unless `status == 'approved'` and their organization is verified.
- **Upload Validation**: MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), magic-byte signature verification, and configurable max file size.
