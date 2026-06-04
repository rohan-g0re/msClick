"""Environment configuration for msClick backend.

The backend holds the OpenAI key only. There is NO Entra client secret here —
the SPA sends a delegated Graph token that the backend uses as-is.
"""
from __future__ import annotations

import os

from dotenv import load_dotenv

load_dotenv()


def _int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except (TypeError, ValueError):
        return default


OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o")

SENT_MAIL_LOOKBACK_DAYS: int = _int("SENT_MAIL_LOOKBACK_DAYS", 7)
SENT_MAIL_MAX_MESSAGES: int = _int("SENT_MAIL_MAX_MESSAGES", 50)

CORS_ORIGINS: list[str] = [
    o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()
]

GRAPH_BASE_URL: str = "https://graph.microsoft.com/v1.0"


def openai_ready() -> bool:
    """True when an OpenAI key is configured (the engine's reasoning steps need it)."""
    return bool(OPENAI_API_KEY)
