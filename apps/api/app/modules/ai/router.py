from typing import List, Literal, Optional
import uuid

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.exceptions import NotFoundError
from app.modules.ai.langgraph_workflows import run_ai_assistant_chat, run_ai_property_search
from app.modules.ai.listing_assistant import ListingAnalyzeRequest, analyze_listing_draft
from app.modules.ai.models import AIConversation, AIUsageLog
from app.modules.ai.valuation import ValuationRequest, compute_property_valuation
from app.modules.auth.dependencies import CurrentUserContext, get_current_user, get_optional_user, require_roles

router = APIRouter(prefix="/ai", tags=["AI Engine"])


class AISearchRequest(BaseModel):
    query: str = Field(min_length=3, max_length=600)
    locale: Literal["en", "ar"] = "en"


class AIChatRequest(BaseModel):
    message: str = Field(min_length=2, max_length=1500)
    conversation_id: Optional[uuid.UUID] = None
    property_id: Optional[uuid.UUID] = None
    compare_ids: Optional[List[uuid.UUID]] = None
    locale: Literal["en", "ar"] = "en"


class AIFeedbackRequest(BaseModel):
    score: int = Field(ge=1, le=5)


@router.post("/search")
def ai_search(
    payload: AISearchRequest,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    return run_ai_property_search(
        db,
        query=payload.query,
        locale=payload.locale,
        user_id=ctx.user.id if ctx else None,
    )


@router.post("/assistant/chat")
def ai_assistant_chat(
    payload: AIChatRequest,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    return run_ai_assistant_chat(
        db,
        message=payload.message,
        conversation_id=payload.conversation_id,
        property_id=payload.property_id,
        compare_ids=payload.compare_ids,
        locale=payload.locale,
        user_id=ctx.user.id if ctx else None,
    )


@router.get("/conversations")
def list_my_ai_conversations(
    ctx: CurrentUserContext = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    convos = (
        db.query(AIConversation)
        .filter(AIConversation.user_id == ctx.user.id, AIConversation.deleted_at.is_(None))
        .order_by(AIConversation.updated_at.desc())
        .all()
    )
    return [
        {
            "id": str(c.id),
            "title": c.title,
            "locale": c.locale,
            "created_at": c.created_at.isoformat(),
            "messages": [
                {
                    "id": str(m.id),
                    "role": m.role,
                    "content": m.content,
                    "citations": m.citations,
                    "created_at": m.created_at.isoformat(),
                }
                for m in c.messages
            ],
        }
        for c in convos
    ]


@router.post("/valuation")
def ai_valuation(
    payload: ValuationRequest,
    ctx: Optional[CurrentUserContext] = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    return compute_property_valuation(db, payload, user_id=ctx.user.id if ctx else None)


@router.post("/listing-assistant/analyze")
def ai_listing_analyze(
    payload: ListingAnalyzeRequest,
    ctx: CurrentUserContext = Depends(require_roles("agent", "agency", "developer", "admin")),
    db: Session = Depends(get_db),
) -> dict:
    return analyze_listing_draft(db, payload, user_id=ctx.user.id)


@router.post("/feedback/{usage_log_id}")
def submit_ai_feedback(
    usage_log_id: uuid.UUID,
    payload: AIFeedbackRequest,
    db: Session = Depends(get_db),
) -> dict:
    log = db.query(AIUsageLog).filter(AIUsageLog.id == usage_log_id).first()
    if not log:
        raise NotFoundError("AIUsageLog")
    log.user_feedback_score = payload.score
    db.commit()
    return {"id": str(log.id), "score": log.user_feedback_score}
