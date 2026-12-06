from datetime import datetime, timedelta, timezone


def _login(client, email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_health_and_seeded_discovery(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"

    props = client.get("/api/v1/properties?city=New Cairo&purpose=buy")
    assert props.status_code == 200
    data = props.json()
    assert data["total"] >= 2
    assert all(item["city"] == "New Cairo" for item in data["items"])

    locs = client.get("/api/v1/locations")
    assert locs.status_code == 200
    assert len(locs.json()) >= 6


def test_geospatial_radius_filter(client):
    resp = client.get("/api/v1/properties?lat=30.0259&lng=31.4913&radius_km=15")
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert len(items) >= 2
    assert all(i["city"] == "New Cairo" for i in items)


def test_buyer_cannot_access_agent_or_admin_endpoints(client):
    buyer_token = _login(client, "buyer@estora.eg", "EstoraBuyer!2026")
    headers = {"Authorization": f"Bearer {buyer_token}"}

    res1 = client.get("/api/v1/properties/mine", headers=headers)
    assert res1.status_code == 403

    res2 = client.post(
        "/api/v1/properties",
        headers=headers,
        json={
            "title": "Unauthorized Villa Test",
            "description": "This should be rejected by backend RBAC checks.",
            "purpose": "buy",
            "property_type": "villa",
            "price_egp": 15000000,
            "area_sqm": 320,
            "bedrooms": 4,
            "bathrooms": 4,
            "city": "New Cairo",
            "area_name": "Fifth Settlement",
        },
    )
    assert res2.status_code == 403

    res3 = client.get("/api/v1/admin/platform", headers=headers)
    assert res3.status_code in (403, 404)

    res4 = client.get("/api/v1/analytics/platform", headers=headers)
    assert res4.status_code == 403


def test_agent_cannot_edit_another_organizations_property(client):
    agency1_token = _login(client, "agency@nileatelier.eg", "EstoraAgency!2026")
    other_token = _login(client, "other@cairoestates.eg", "EstoraOther!2026")

    created = client.post(
        "/api/v1/properties",
        headers={"Authorization": f"Bearer {agency1_token}"},
        json={
            "title": "Atelier Private Courtyard Villa",
            "description": "Architectural courtyard villa with private heated pool and garden.",
            "purpose": "buy",
            "property_type": "villa",
            "price_egp": 32000000,
            "area_sqm": 420,
            "bedrooms": 4,
            "bathrooms": 5,
            "city": "New Cairo",
            "area_name": "Fifth Settlement",
        },
    )
    assert created.status_code == 201
    prop_id = created.json()["id"]

    forbidden_edit = client.patch(
        f"/api/v1/properties/{prop_id}",
        headers={"Authorization": f"Bearer {other_token}"},
        json={"price_egp": 1000000},
    )
    assert forbidden_edit.status_code == 403


def test_unverified_listing_cannot_be_published_by_unapproved_org(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "newagent@estora.eg",
            "password": "StrongPassword!123",
            "full_name": "Hassan New Agent",
            "role": "agent",
            "organization_name": "Unverified Boutique",
        },
    )
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    created = client.post(
        "/api/v1/properties",
        headers=headers,
        json={
            "title": "Unverified Agent Draft Villa",
            "description": "Draft villa created by newly registered unverified agent.",
            "purpose": "buy",
            "property_type": "villa",
            "price_egp": 19500000,
            "area_sqm": 350,
            "bedrooms": 4,
            "bathrooms": 4,
            "city": "Sheikh Zayed",
            "area_name": "Allegria",
        },
    )
    assert created.status_code == 201
    prop_id = created.json()["id"]

    # Attempting direct publish without admin moderation must be forbidden
    pub_resp = client.post(f"/api/v1/properties/{prop_id}/publish", headers=headers)
    assert pub_resp.status_code == 403


def test_invalid_price_and_payment_data_rejected(client):
    agency_token = _login(client, "agency@nileatelier.eg", "EstoraAgency!2026")
    headers = {"Authorization": f"Bearer {agency_token}"}

    bad_price = client.post(
        "/api/v1/properties",
        headers=headers,
        json={
            "title": "Invalid Negative Price Property",
            "description": "Testing server-side validation for negative prices and invalid plans.",
            "purpose": "buy",
            "property_type": "apartment",
            "price_egp": -500000,
            "area_sqm": 160,
            "bedrooms": 3,
            "bathrooms": 2,
            "city": "New Cairo",
            "area_name": "Fifth Settlement",
            "payment_plan": {"down_payment_percent": 150, "installment_years": 5},
        },
    )
    assert bad_price.status_code == 422


def test_appointment_conflict_detection(client):
    buyer_token = _login(client, "buyer@estora.eg", "EstoraBuyer!2026")
    headers = {"Authorization": f"Bearer {buyer_token}"}

    props = client.get("/api/v1/properties?city=New Cairo").json()["items"]
    prop_id = props[0]["id"]
    slot = (datetime.now(timezone.utc) + timedelta(days=3)).replace(hour=14, minute=0, second=0, microsecond=0)

    first = client.post(
        "/api/v1/appointments",
        headers=headers,
        json={
            "property_id": prop_id,
            "client_name": "Nadia Hassan",
            "client_email": "buyer@estora.eg",
            "client_phone": "+201000000005",
            "scheduled_at": slot.isoformat(),
            "duration_minutes": 45,
            "viewing_type": "in_person",
        },
    )
    assert first.status_code == 201

    overlapping = client.post(
        "/api/v1/appointments",
        headers=headers,
        json={
            "property_id": prop_id,
            "client_name": "Another Buyer",
            "client_email": "otherbuyer@estora.eg",
            "client_phone": "+201000000099",
            "scheduled_at": (slot + timedelta(minutes=20)).isoformat(),
            "duration_minutes": 45,
            "viewing_type": "in_person",
        },
    )
    assert overlapping.status_code == 409


def test_ai_search_grounding_valuation_and_assistant(client):
    ai_resp = client.post(
        "/api/v1/ai/search",
        json={
            "query": "I need a 3-bedroom apartment in New Cairo under 7 million EGP, near international schools.",
            "locale": "en",
        },
    )
    assert ai_resp.status_code == 200
    body = ai_resp.json()
    assert body["extracted_filters"]["city"] == "New Cairo"
    assert body["extracted_filters"]["min_bedrooms"] == 3
    assert body["extracted_filters"]["max_price_egp"] == 7_000_000
    assert len(body["recommendations"]) >= 1

    # Verify every recommended property genuinely exists in DB and satisfies hard constraints
    for rec in body["recommendations"]:
        p = rec["property"]
        assert p["city"] == "New Cairo"
        assert p["bedrooms"] >= 3
        assert p["price_egp"] <= 7_000_000
        detail = client.get(f"/api/v1/properties/{p['id']}")
        assert detail.status_code == 200

    # AI Valuation
    val = client.post(
        "/api/v1/ai/valuation",
        json={
            "city": "New Cairo",
            "property_type": "villa",
            "area_sqm": 450,
            "bedrooms": 4,
            "finishing_status": "fully_finished",
        },
    )
    assert val.status_code == 200
    vdata = val.json()
    assert vdata["estimated_min_egp"] < vdata["estimated_mid_egp"] < vdata["estimated_max_egp"]
    assert vdata["comparable_count"] >= 1

    # AI Assistant Chat
    prop_id = body["recommendations"][0]["property"]["id"]
    chat = client.post(
        "/api/v1/ai/assistant/chat",
        json={
            "message": "Explain the payment plan and delivery timeline for this residence.",
            "property_id": prop_id,
            "locale": "en",
        },
    )
    assert chat.status_code == 200
    cdata = chat.json()
    assert len(cdata["citations"]) >= 1
    assert cdata["citations"][0]["property_id"] == prop_id
