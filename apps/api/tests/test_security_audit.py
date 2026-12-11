import jwt
import pytest

from app.core.config import Settings
from app.core.ssrf import validate_safe_external_url


def test_role_escalation_and_password_injection_blocked(client):
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "buyer@estora.eg", "password": "EstoraBuyer!2026"},
    )
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]

    # Attempt privilege escalation via PATCH /users/me
    patch_resp = client.patch(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "full_name": "Nadia Hassan",
            "role": "admin",
            "is_verified": True,
            "password": "HackedPassword!1",
        },
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["role"] == "buyer"
    assert patch_resp.json()["is_verified"] is True  # unchanged seeded buyer flag

    # Verify admin endpoint still rejects this user
    admin_resp = client.get(
        "/api/v1/analytics/platform",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert admin_resp.status_code == 403


def test_jwt_alg_none_attack_rejected(client):
    forged = jwt.encode({"sub": "00000000-0000-0000-0000-000000000001", "type": "access"}, key="", algorithm="none")
    resp = client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {forged}"})
    assert resp.status_code == 401


def test_ssrf_private_and_metadata_urls_blocked(client):
    agency_login = client.post(
        "/api/v1/auth/login",
        json={"email": "agency@nileatelier.eg", "password": "EstoraAgency!2026"},
    )
    token = agency_login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    for malicious in [
        "http://169.254.169.254/latest/meta-data/",
        "http://127.0.0.1:8000/health",
        "http://10.0.0.5/internal",
        "http://192.168.1.1/admin",
        "http://localhost:5432/",
    ]:
        res = client.post(
            "/api/v1/admin/verifications/submit",
            headers=headers,
            json={"entity_type": "agency", "document_urls": [malicious]},
        )
        assert res.status_code in (400, 403)

    # Safe relative path & HTTPS domain allowed
    assert validate_safe_external_url("/images/properties/hero-villa-new-cairo.jpg") == "/images/properties/hero-villa-new-cairo.jpg"


def test_atomic_views_counter_increment(client):
    props = client.get("/api/v1/properties").json()["items"]
    slug = props[0]["slug"]

    r1 = client.get(f"/api/v1/properties/{slug}").json()["views_count"]
    r2 = client.get(f"/api/v1/properties/{slug}").json()["views_count"]
    r3 = client.get(f"/api/v1/properties/{slug}").json()["views_count"]
    assert r2 == r1 + 1
    assert r3 == r2 + 1


def test_auth_rate_limiter_returns_429_on_flooding(client):
    statuses = []
    for _ in range(12):
        resp = client.post(
            "/api/v1/auth/forgot-password",
            json={"email": "nobody@estora.eg"},
        )
        statuses.append(resp.status_code)
    assert 429 in statuses


def test_production_mode_rejects_default_jwt_secret_and_health_reports_db(client):
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        Settings(APP_ENV="production", JWT_SECRET_KEY="dev-only-change-in-production")

    prod_cfg = Settings(
        APP_ENV="production",
        JWT_SECRET_KEY="x" * 48,
    )
    assert prod_cfg.APP_ENV == "production"

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert health.json()["database"] == "connected"


def test_vercel_runtime_uses_writable_tmp_and_adds_vercel_cors(monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_URL", "estora-preview.vercel.app")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    cfg = Settings(JWT_SECRET_KEY="x" * 48)
    assert cfg.LOCAL_UPLOAD_DIR == "/tmp/estora-uploads"
    assert cfg.DATABASE_URL == "sqlite:////tmp/estora_dev.db"
    assert "https://estora-preview.vercel.app" in cfg.CORS_ORIGINS
