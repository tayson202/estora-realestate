from celery import Celery
from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "estora_worker",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Africa/Cairo",
    enable_utc=True,
)


@celery_app.task(name="estora.recompute_property_embedding")
def recompute_property_embedding_task(property_id: str) -> dict:
    import uuid
    from app.core.db import SessionLocal
    from app.modules.ai.embeddings import compute_text_embedding
    from app.modules.properties.models import Property

    db = SessionLocal()
    try:
        prop = db.query(Property).filter(Property.id == uuid.UUID(property_id)).first()
        if not prop:
            return {"status": "not_found"}
        text = f"{prop.title} {prop.description} {prop.city} {prop.area_name} {prop.property_type}"
        prop.embedding = compute_text_embedding(text)
        db.commit()
        return {"status": "updated", "property_id": property_id}
    finally:
        db.close()


@celery_app.task(name="estora.send_saved_search_alerts")
def send_saved_search_alerts_task() -> dict:
    from app.core.db import SessionLocal
    from app.modules.favorites.models import SavedSearch

    db = SessionLocal()
    try:
        count = db.query(SavedSearch).filter(SavedSearch.alert_enabled.is_(True)).count()
        return {"processed_alerts": count}
    finally:
        db.close()
