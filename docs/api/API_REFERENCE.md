# ESTORA API Reference (`/api/v1`)

Interactive OpenAPI / Swagger UI is served automatically by FastAPI at `/docs` and ReDoc at `/redoc`.

## Authentication & Users
- `POST /api/v1/auth/register` — Register `buyer`, `agent`, `agency`, or `developer` (creates organization & profile).
- `POST /api/v1/auth/login` — Authenticate and set httpOnly cookies + return JWT tokens.
- `POST /api/v1/auth/logout` — Clear auth cookies.
- `POST /api/v1/auth/refresh` — Rotate access/refresh tokens.
- `POST /api/v1/auth/verify-email` — Verify email with signed action token.
- `POST /api/v1/auth/forgot-password` / `POST /api/v1/auth/reset-password` — Password recovery flow.
- `GET /api/v1/users/me` / `PATCH /api/v1/users/me` — Session profile and notification settings.
- `GET /api/v1/organizations/me`, `POST /api/v1/organizations/invitations`, `POST /api/v1/organizations/invitations/accept` — Organization team management.

## Discovery & Catalog
- `GET /api/v1/properties` — Server-side paginated discovery with city, area, compound, purpose, type, price/area/beds/baths, finishing, delivery year, payment plan, sorting, and PostGIS radius (`lat`, `lng`, `radius_km`).
- `GET /api/v1/properties/{id_or_slug}` — Full property dossier, media, payment schedule, nearby landmarks, agent/developer, and similar residences.
- `GET /api/v1/locations` — Egyptian governorates, cities, and luxury corridors.
- `GET /api/v1/projects`, `GET /api/v1/projects/{id_or_slug}` — Masterplans, compounds, buildings, and unit matrices.
- `GET /api/v1/developers`, `GET /api/v1/developers/{id_or_slug}` — Verified Egyptian developers.
- `GET /api/v1/agents`, `GET /api/v1/agents/{id}` — Verified advisors and their represented portfolios.

## Property Management (Agent / Agency / Developer / Admin)
- `GET /api/v1/properties/mine` — Organization-scoped listings.
- `POST /api/v1/properties`, `PATCH /api/v1/properties/{id}`, `DELETE /api/v1/properties/{id}`
- `POST /api/v1/properties/{id}/submit`, `POST /api/v1/properties/{id}/publish`
- `POST /api/v1/properties/{id}/media/upload` — Multipart image upload with magic-byte verification.

## Engagement, CRM & Viewing Appointments
- `GET /api/v1/favorites`, `POST /api/v1/favorites/{property_id}`
- `GET /api/v1/comparisons`, `POST /api/v1/comparisons`, `DELETE /api/v1/comparisons/{id}`
- `GET /api/v1/saved-searches`, `POST /api/v1/saved-searches`, `DELETE /api/v1/saved-searches/{id}`
- `POST /api/v1/inquiries`, `GET /api/v1/inquiries/mine`
- `POST /api/v1/appointments`, `GET /api/v1/appointments/mine`, `PATCH /api/v1/appointments/{id}/cancel` (includes overlapping slot conflict detection `409`).
- `GET /api/v1/leads`, `PATCH /api/v1/leads/{id}`, `POST /api/v1/leads/{id}/activities`

## AI Engine
- `POST /api/v1/ai/search` — LangGraph natural language search grounded strictly in published database properties.
- `POST /api/v1/ai/assistant/chat` — RAG property assistant with verified citations.
- `GET /api/v1/ai/conversations` — Saved AI conversation threads.
- `POST /api/v1/ai/valuation` — Comparable-listings valuation baseline in EGP.
- `POST /api/v1/ai/listing-assistant/analyze` — Draft descriptions, attribute extraction, missing field checks, and duplicate detection.

## Administration
- `GET /api/v1/analytics/platform`, `GET /api/v1/analytics/organization`
- `GET /api/v1/admin/moderation/properties`, `POST /api/v1/admin/moderation/properties/{id}`
- `GET /api/v1/admin/verifications`, `POST /api/v1/admin/verifications/submit`, `POST /api/v1/admin/verifications/{id}/decision`
- `GET /api/v1/admin/users`, `GET /api/v1/admin/organizations`, `GET /api/v1/admin/ai-usage`, `GET /api/v1/admin/audit-logs`
