from abc import ABC, abstractmethod
import time
from typing import Optional
import uuid

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import get_logger
from app.modules.ai.models import AIUsageLog

logger = get_logger("estora.ai.provider")


class LLMResponse:
    def __init__(
        self,
        text: str,
        model: str,
        provider: str,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        latency_ms: int = 0,
    ) -> None:
        self.text = text
        self.model = model
        self.provider = provider
        self.prompt_tokens = prompt_tokens
        self.completion_tokens = completion_tokens
        self.latency_ms = latency_ms


class BaseLLMProvider(ABC):
    @abstractmethod
    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        raise NotImplementedError


class OpenAIProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        start = time.perf_counter()
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "temperature": 0.2,
                },
            )
            resp.raise_for_status()
            data = resp.json()
        latency = int((time.perf_counter() - start) * 1000)
        usage = data.get("usage", {})
        return LLMResponse(
            text=data["choices"][0]["message"]["content"],
            model=self.model,
            provider="openai",
            prompt_tokens=usage.get("prompt_tokens", 0),
            completion_tokens=usage.get("completion_tokens", 0),
            latency_ms=latency,
        )


class AnthropicProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        start = time.perf_counter()
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                "https://api.anthropic.com/v1/messages",
                headers={
                    "x-api-key": self.api_key,
                    "anthropic-version": "2023-06-01",
                },
                json={
                    "model": self.model,
                    "max_tokens": 900,
                    "system": system_prompt,
                    "messages": [{"role": "user", "content": user_prompt}],
                },
            )
            resp.raise_for_status()
            data = resp.json()
        latency = int((time.perf_counter() - start) * 1000)
        usage = data.get("usage", {})
        return LLMResponse(
            text=data["content"][0]["text"],
            model=self.model,
            provider="anthropic",
            prompt_tokens=usage.get("input_tokens", 0),
            completion_tokens=usage.get("output_tokens", 0),
            latency_ms=latency,
        )


class GeminiProvider(BaseLLMProvider):
    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        start = time.perf_counter()
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent?key={self.api_key}"
        with httpx.Client(timeout=25.0) as client:
            resp = client.post(
                url,
                json={
                    "systemInstruction": {"parts": [{"text": system_prompt}]},
                    "contents": [{"parts": [{"text": user_prompt}]}],
                },
            )
            resp.raise_for_status()
            data = resp.json()
        latency = int((time.perf_counter() - start) * 1000)
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        return LLMResponse(
            text=text,
            model=self.model,
            provider="gemini",
            prompt_tokens=len(system_prompt.split()) + len(user_prompt.split()),
            completion_tokens=len(text.split()),
            latency_ms=latency,
        )


class DeterministicFallbackProvider(BaseLLMProvider):
    """Grounded deterministic synthesizer when external LLM keys are not configured."""

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        start = time.perf_counter()
        latency = max(12, int((time.perf_counter() - start) * 1000))
        return LLMResponse(
            text="",
            model="estora-grounded-v1",
            provider="deterministic_fallback",
            prompt_tokens=len(user_prompt.split()),
            completion_tokens=80,
            latency_ms=latency,
        )


def get_llm_provider() -> BaseLLMProvider:
    settings = get_settings()
    if settings.AI_PROVIDER == "openai" and settings.OPENAI_API_KEY:
        return OpenAIProvider(settings.OPENAI_API_KEY, settings.AI_MODEL)
    if settings.AI_PROVIDER == "anthropic" and settings.ANTHROPIC_API_KEY:
        return AnthropicProvider(settings.ANTHROPIC_API_KEY, settings.AI_MODEL)
    if settings.AI_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
        return GeminiProvider(settings.GEMINI_API_KEY, settings.AI_MODEL)
    return DeterministicFallbackProvider()


def record_ai_usage(
    db: Session,
    *,
    user_id: Optional[uuid.UUID],
    workflow_name: str,
    provider: str,
    model: str,
    latency_ms: int,
    prompt_tokens: int,
    completion_tokens: int,
    status: str = "success",
) -> AIUsageLog:
    cost_usd = round((prompt_tokens * 0.0000005) + (completion_tokens * 0.0000015), 6)
    log = AIUsageLog(
        user_id=user_id,
        workflow_name=workflow_name,
        provider=provider,
        model=model,
        prompt_version="v1",
        latency_ms=latency_ms,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        estimated_cost_usd=cost_usd,
        status=status,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    logger.info(
        "ai_workflow_executed",
        workflow=workflow_name,
        provider=provider,
        model=model,
        latency_ms=latency_ms,
    )
    return log
