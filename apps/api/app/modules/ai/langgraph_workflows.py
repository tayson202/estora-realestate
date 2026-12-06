import re
import time
from typing import Any, Dict, List, Optional, TypedDict
import uuid

from langgraph.graph import END, StateGraph
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.modules.ai.embeddings import compute_text_embedding, cosine_similarity
from app.modules.ai.models import AIConversation, AIMessage
from app.modules.ai.provider import get_llm_provider, record_ai_usage
from app.modules.properties.models import Property
from app.modules.properties.service import serialize_property_summary


class ExtractedSearchFilters(BaseModel):
    city: Optional[str] = None
    purpose: Optional[str] = None
    property_type: Optional[str] = None
    max_price_egp: Optional[float] = None
    min_price_egp: Optional[float] = None
    min_bedrooms: Optional[int] = None
    finishing_status: Optional[str] = None
    is_furnished: Optional[bool] = None
    soft_preferences: List[str] = []


_CITY_ALIASES = {
    "new cairo": "New Cairo",
    "fifth settlement": "New Cairo",
    "tagamoa": "New Cairo",
    "القاهرة الجديدة": "New Cairo",
    "التجمع": "New Cairo",
    "new administrative capital": "New Administrative Capital",
    "new capital": "New Administrative Capital",
    "capital": "New Administrative Capital",
    "العاصمة": "New Administrative Capital",
    "sheikh zayed": "Sheikh Zayed",
    "zayed": "Sheikh Zayed",
    "الشيخ زايد": "Sheikh Zayed",
    "6th of october": "6th of October",
    "october": "6th of October",
    "أكتوبر": "6th of October",
    "north coast": "North Coast",
    "sahel": "North Coast",
    "sidi abdel rahman": "North Coast",
    "marassi": "North Coast",
    "الساحل": "North Coast",
    "mostakbal": "Mostakbal City",
    "mostakbal city": "Mostakbal City",
    "المستقبل": "Mostakbal City",
    "zamalek": "Zamalek",
    "الزمالك": "Zamalek",
}

_TYPE_ALIASES = {
    "villa": "villa",
    "فيلا": "villa",
    "penthouse": "penthouse",
    "بنتهاوس": "penthouse",
    "apartment": "apartment",
    "شقة": "apartment",
    "duplex": "duplex",
    "دوبلكس": "duplex",
    "chalet": "chalet",
    "شاليه": "chalet",
    "commercial": "commercial_suite",
    "office": "office",
    "مكتب": "office",
}


def parse_natural_language_filters(query: str) -> ExtractedSearchFilters:
    lowered = query.lower()
    extracted = ExtractedSearchFilters()

    for alias, canonical in _CITY_ALIASES.items():
        if alias in lowered:
            extracted.city = canonical
            break

    for alias, ptype in _TYPE_ALIASES.items():
        if alias in lowered:
            extracted.property_type = ptype
            break

    if any(w in lowered for w in ["rent", "lease", "إيجار", "للايجار"]):
        extracted.purpose = "rent"
    elif any(w in lowered for w in ["commercial", "office", "retail", "تجاري", "إداري"]):
        extracted.purpose = "commercial"
    else:
        extracted.purpose = "buy"

    # Extract bedrooms: "3-bedroom", "3 bedrooms", "3 beds", "٣ غرف"
    bed_match = re.search(r"(\d+)\s*[-\s]?(?:bed|bedroom|bedrooms|br|غرف|غرفة)", lowered)
    if bed_match:
        extracted.min_bedrooms = int(bed_match.group(1))

    # Extract budget: "under 7 million", "below 15m", "max 45000000", "7 مليون"
    budget_m = re.search(
        r"(?:under|below|max|less than|up to|أقل من|تحت|بحد أقصى)?\s*(\d+(?:\.\d+)?)\s*(million|m|مليون)",
        lowered,
    )
    if budget_m:
        extracted.max_price_egp = float(budget_m.group(1)) * 1_000_000
    else:
        budget_num = re.search(r"(?:under|below|max|أقل من)\s*(\d{5,10})", lowered)
        if budget_num:
            extracted.max_price_egp = float(budget_num.group(1))

    if "furnished" in lowered or "مفروش" in lowered:
        extracted.is_furnished = True

    soft_terms = []
    for phrase in [
        "international school",
        "schools",
        "sea",
        "beach",
        "nile",
        "garden",
        "pool",
        "golf",
        "installment",
        "quiet",
        "courtyard",
        "مدارس",
        "نيل",
        "بحر",
        "حديقة",
    ]:
        if phrase in lowered:
            soft_terms.append(phrase)
    extracted.soft_preferences = soft_terms
    return extracted


class SearchGraphState(TypedDict):
    query: str
    locale: str
    filters: Dict[str, Any]
    candidates: List[Property]
    recommendations: List[Dict[str, Any]]
    summary: str


def run_ai_property_search(
    db: Session,
    query: str,
    locale: str = "en",
    user_id: Optional[uuid.UUID] = None,
) -> dict:
    start = time.perf_counter()
    provider = get_llm_provider()

    def parse_node(state: SearchGraphState) -> SearchGraphState:
        parsed = parse_natural_language_filters(state["query"])
        state["filters"] = parsed.model_dump()
        return state

    def query_db_node(state: SearchGraphState) -> SearchGraphState:
        f = state["filters"]
        q = db.query(Property).filter(
            Property.deleted_at.is_(None),
            Property.status == "published",
        )
        if f.get("city"):
            q = q.filter(Property.city == f["city"])
        if f.get("purpose"):
            q = q.filter(Property.purpose == f["purpose"])
        if f.get("property_type"):
            q = q.filter(Property.property_type == f["property_type"])
        if f.get("min_bedrooms") is not None:
            q = q.filter(Property.bedrooms >= f["min_bedrooms"])
        if f.get("max_price_egp") is not None:
            q = q.filter(Property.price_egp <= f["max_price_egp"])
        if f.get("min_price_egp") is not None:
            q = q.filter(Property.price_egp >= f["min_price_egp"])
        if f.get("is_furnished") is True:
            q = q.filter(Property.is_furnished.is_(True))

        state["candidates"] = q.limit(30).all()
        return state

    def rank_node(state: SearchGraphState) -> SearchGraphState:
        q_vec = compute_text_embedding(state["query"])
        f = state["filters"]
        soft = [s.lower() for s in f.get("soft_preferences", [])]
        scored = []

        for prop in state["candidates"]:
            prop_vec = prop.embedding or compute_text_embedding(
                f"{prop.title} {prop.description} {prop.city} {prop.area_name}"
            )
            sim = cosine_similarity(q_vec, prop_vec)
            searchable = " ".join(
                [
                    prop.title.lower(),
                    prop.description.lower(),
                    " ".join(t.lower() for t in (prop.tags or [])),
                    " ".join(lm.get("name", "").lower() for lm in (prop.nearby_landmarks or [])),
                    " ".join(feat.name.lower() for feat in prop.features),
                ]
            )
            soft_hits = [s for s in soft if s in searchable]
            score = round(min(0.99, max(0.35, 0.55 + sim * 0.35 + len(soft_hits) * 0.08)), 3)

            reasons: List[str] = []
            if f.get("city") and prop.city == f["city"]:
                reasons.append(f"Located in {prop.city} ({prop.area_name})")
            if f.get("max_price_egp"):
                reasons.append(f"Within budget at EGP {float(prop.price_egp):,.0f}")
            if f.get("min_bedrooms") is not None:
                reasons.append(f"Offers {prop.bedrooms} bedrooms & {prop.area_sqm:.0f} sqm")
            for hit in soft_hits[:2]:
                reasons.append(f"Matches preference for '{hit}'")
            if not reasons:
                reasons.append("Strong semantic alignment with your architectural brief")

            scored.append((score, prop, reasons))

        scored.sort(key=lambda item: item[0], reverse=True)
        recs = [
            {
                "property": serialize_property_summary(prop, db),
                "relevance_score": score,
                "match_reasons": reasons,
            }
            for score, prop, reasons in scored[:8]
        ]
        state["recommendations"] = recs
        if recs:
            state["summary"] = (
                f"Identified {len(recs)} verified ESTORA residence(s) matching your criteria."
                if state["locale"] == "en"
                else f"تم العثور على {len(recs)} عقاراً موثقاً يطابق متطلباتك."
            )
        else:
            state["summary"] = (
                "No verified residences strictly matched every constraint. Consider broadening your budget or city corridor."
                if state["locale"] == "en"
                else "لم يتم العثور على عقارات مطابقة تماماً لكل القيود. يمكنك توسيع نطاق الميزانية أو المنطقة."
            )
        return state

    graph = StateGraph(SearchGraphState)
    graph.add_node("parse", parse_node)
    graph.add_node("query_db", query_db_node)
    graph.add_node("rank", rank_node)
    graph.set_entry_point("parse")
    graph.add_edge("parse", "query_db")
    graph.add_edge("query_db", "rank")
    graph.add_edge("rank", END)
    compiled = graph.compile()

    result_state = compiled.invoke(
        {
            "query": query,
            "locale": locale,
            "filters": {},
            "candidates": [],
            "recommendations": [],
            "summary": "",
        }
    )

    latency_ms = max(5, int((time.perf_counter() - start) * 1000))
    model_name = "estora-langgraph-search-v1"
    record_ai_usage(
        db,
        user_id=user_id,
        workflow_name="ai_natural_language_search",
        provider=provider.__class__.__name__,
        model=model_name,
        latency_ms=latency_ms,
        prompt_tokens=len(query.split()),
        completion_tokens=len(result_state["recommendations"]) * 20,
    )

    return {
        "query": query,
        "extracted_filters": result_state["filters"],
        "summary": result_state["summary"],
        "recommendations": result_state["recommendations"],
        "model_used": model_name,
        "latency_ms": latency_ms,
    }


def run_ai_assistant_chat(
    db: Session,
    *,
    message: str,
    conversation_id: Optional[uuid.UUID] = None,
    property_id: Optional[uuid.UUID] = None,
    compare_ids: Optional[List[uuid.UUID]] = None,
    locale: str = "en",
    user_id: Optional[uuid.UUID] = None,
) -> dict:
    start = time.perf_counter()
    provider = get_llm_provider()

    convo = None
    if conversation_id:
        convo = db.query(AIConversation).filter(AIConversation.id == conversation_id).first()
    if not convo:
        convo = AIConversation(
            user_id=user_id,
            property_id=property_id,
            title=message[:80],
            locale=locale,
        )
        db.add(convo)
        db.flush()

    db.add(AIMessage(conversation_id=convo.id, role="user", content=message))

    # Grounded Retrieval (RAG from verified PostgreSQL/SQLite properties)
    grounded_props: List[Property] = []
    if property_id:
        p = db.query(Property).filter(Property.id == property_id, Property.status == "published").first()
        if p:
            grounded_props.append(p)
    if compare_ids:
        grounded_props.extend(
            db.query(Property)
            .filter(Property.id.in_(compare_ids), Property.status == "published")
            .all()
        )
    if not grounded_props:
        q_vec = compute_text_embedding(message)
        all_pub = db.query(Property).filter(Property.status == "published", Property.deleted_at.is_(None)).all()
        ranked = sorted(
            all_pub,
            key=lambda p: cosine_similarity(
                q_vec, p.embedding or compute_text_embedding(f"{p.title} {p.city} {p.description}")
            ),
            reverse=True,
        )
        grounded_props = ranked[:3]

    # Deduplicate while preserving order
    seen_ids = set()
    unique_props: List[Property] = []
    for gp in grounded_props:
        if gp.id not in seen_ids:
            seen_ids.add(gp.id)
            unique_props.append(gp)

    citations = [
        {
            "property_id": str(p.id),
            "slug": p.slug,
            "title": p.title_ar if locale == "ar" else p.title,
            "price_egp": float(p.price_egp),
            "url": f"/properties/{p.slug}",
        }
        for p in unique_props
    ]

    context_blocks = []
    for p in unique_props:
        pp = p.payment_plan or {}
        context_blocks.append(
            f"- {p.title} ({p.city}, {p.area_name}): Price EGP {float(p.price_egp):,.0f}, "
            f"{p.bedrooms} beds, {p.bathrooms} baths, {p.area_sqm:.0f} sqm, finishing={p.finishing_status}, "
            f"payment_plan={p.payment_plan_type} (down_payment={pp.get('down_payment_percent', 'N/A')}%, "
            f"years={pp.get('installment_years', 0)}, delivery={pp.get('delivery_date', p.delivery_year)})."
        )

    llm_reply = ""
    if provider.__class__.__name__ != "DeterministicFallbackProvider":
        try:
            resp = provider.generate(
                "You are ESTORA's Private Architectural Concierge for Egyptian luxury real estate. "
                "Answer ONLY using the verified property facts below. Never invent listings or prices. "
                "Cite specific figures cleanly in EGP and sqm.",
                "Verified Properties:\n" + "\n".join(context_blocks) + f"\n\nClient Question ({locale}): {message}",
            )
            llm_reply = resp.text
        except Exception:
            llm_reply = ""

    if not llm_reply:
        if not unique_props:
            llm_reply = (
                "I could not find a published residence matching that query. Could you share your preferred city (e.g., New Cairo, Sheikh Zayed, North Coast) and approximate budget in EGP?"
                if locale == "en"
                else "لم أتمكن من العثور على عقار منشور مطابق. هل يمكنك تحديد المدينة والميزانية التقريبية بالجنيه المصري؟"
            )
        elif len(unique_props) > 1 and any(w in message.lower() for w in ["compare", "difference", "vs", "مقارنة"]):
            lines = [
                f"Here is a verified architectural comparison across {len(unique_props)} ESTORA residences:"
                if locale == "en"
                else f"إليك مقارنة موثقة بين {len(unique_props)} عقارات على إستورا:"
            ]
            for p in unique_props:
                pp = p.payment_plan or {}
                ppsqm = float(p.price_egp) / max(1.0, float(p.area_sqm))
                lines.append(
                    f"• {p.title} — EGP {float(p.price_egp):,.0f} ({ppsqm:,.0f} EGP/sqm), "
                    f"{p.bedrooms} Beds / {p.area_sqm:.0f} sqm in {p.city}, "
                    f"{pp.get('installment_years', 0)} yr plan ({pp.get('down_payment_percent', 100)}% down)."
                )
            llm_reply = "\n".join(lines)
        else:
            p = unique_props[0]
            pp = p.payment_plan or {}
            if locale == "ar":
                llm_reply = (
                    f"بناءً على البيانات الموثقة لعقار «{p.title_ar}» في {p.city_ar} ({p.area_name_ar}):\n"
                    f"• السعر: {float(p.price_egp):,.0f} ج.م لمساحة {p.area_sqm:.0f} م² ({p.bedrooms} غرف نوم، {p.bathrooms} حمام).\n"
                    f"• خطة السداد: مقدم {pp.get('down_payment_percent', 100)}% وتقسيط حتى {pp.get('installment_years', 0)} سنوات.\n"
                    f"هل ترغب في حجز معاينة خاصة أو مقارنة هذا العقار ببدائل أخرى؟"
                )
            else:
                llm_reply = (
                    f"Based on verified ESTORA records for **{p.title}** in {p.city} ({p.area_name}):\n"
                    f"• Valuation & Area: EGP {float(p.price_egp):,.0f} across {p.area_sqm:.0f} sqm ({p.bedrooms} Beds · {p.bathrooms} Baths · {p.finishing_status.replace('_', ' ')}).\n"
                    f"• Payment Schedule: {p.payment_plan_type.title()} — {pp.get('down_payment_percent', 100)}% down payment with {pp.get('installment_years', 0)} years installment horizon (Delivery: {pp.get('delivery_date', p.delivery_year)}).\n"
                    f"Would you like to arrange a private viewing or compare payment schedules with another residence?"
                )

    model_used = "estora-rag-concierge-v1"
    db.add(
        AIMessage(
            conversation_id=convo.id,
            role="assistant",
            content=llm_reply,
            citations=citations,
            model_used=model_used,
        )
    )
    db.commit()

    latency_ms = max(8, int((time.perf_counter() - start) * 1000))
    usage_log = record_ai_usage(
        db,
        user_id=user_id,
        workflow_name="ai_property_assistant",
        provider=provider.__class__.__name__,
        model=model_used,
        latency_ms=latency_ms,
        prompt_tokens=len(message.split()) + 120,
        completion_tokens=len(llm_reply.split()),
    )

    return {
        "conversation_id": str(convo.id),
        "reply": llm_reply,
        "citations": citations,
        "model_used": model_used,
        "usage_log_id": str(usage_log.id),
        "latency_ms": latency_ms,
    }
