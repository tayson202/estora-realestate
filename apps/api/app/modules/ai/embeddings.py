import hashlib
import math
import re
from typing import List


EMBEDDING_DIM = 384

# Domain-aligned semantic concepts for Egyptian luxury real estate
_CONCEPT_GROUPS: list[list[str]] = [
    ["new cairo", "fifth settlement", "tagamoa", "mivida", "villette", "cairo", "التجمع", "القاهرة الجديدة"],
    ["sheikh zayed", "zayed", "beverly", "sodic", "october", "6th of october", "الشيخ زايد", "أكتوبر"],
    ["north coast", "sahel", "sidi abdel rahman", "marassi", "hacienda", "ras el hekma", "sea", "beach", "الساحل الشمالي", "بحر"],
    ["new capital", "administrative capital", "r7", "r8", "diplomatic", "العاصمة الإدارية"],
    ["zamalek", "nile", "river", "corniche", "maadi", "garden city", "الزمالك", "النيل"],
    ["mostakbal", "mostakbal city", "madinaty", "shorouk", "المستقبل"],
    ["villa", "standalone", "townhouse", "twin house", "courtyard", "garden", "pool", "فيلا", "حديقة", "مسبح"],
    ["penthouse", "duplex", "roof", "terrace", "skyline", "panoramic", "بنتهاوس", "دوبلكس"],
    ["apartment", "residence", "flat", "suite", "studio", "شقة"],
    ["chalet", "coastal", "lagoon", "resort", "cabana", "شاليه"],
    ["commercial", "office", "retail", "clinic", "administrative", "تجاري", "مكتب"],
    ["school", "international school", "university", "auc", "family", "kids", "مدارس", "جامعة"],
    ["golf", "clubhouse", "spa", "gym", "wellness", "concierge", "security", "نادي", "جولف"],
    ["installment", "payment plan", "down payment", "years", "delivery", "ready", "أقساط", "تقسيط"],
    ["furnished", "finished", "travertine", "marble", "luxury", "modern", "minimalist", "مفروش", "تشطيب"],
]


def compute_text_embedding(text: str) -> List[float]:
    """
    Computes a normalized 384-d semantic embedding vector.
    Combines concept-bucket activations with hashed n-gram projections so
    pgvector cosine similarity and local fallback search both rank meaningfully
    even without an external embedding API key.
    """
    lowered = text.lower()
    vec = [0.0] * EMBEDDING_DIM

    # 1. Concept cluster dimensions (first 60 dims, 4 dims per cluster)
    for idx, keywords in enumerate(_CONCEPT_GROUPS):
        score = sum(1.0 for kw in keywords if kw in lowered)
        if score > 0:
            base = idx * 4
            for offset in range(4):
                vec[base + offset] += score * (1.2 - 0.1 * offset)

    # 2. Deterministic feature hashing for fine-grained token overlap (dims 60..383)
    tokens = re.findall(r"[a-z0-9\u0600-\u06ff]{2,}", lowered)
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        bucket = 60 + (int.from_bytes(digest[:4], "big") % (EMBEDDING_DIM - 60))
        sign = 1.0 if digest[4] % 2 == 0 else -1.0
        vec[bucket] += sign * 0.6

    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0.0:
        vec[0] = 1.0
        return vec
    return [v / norm for v in vec]


def cosine_similarity(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)
