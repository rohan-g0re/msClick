"""On-demand follow-up draft generation (one OpenAI call per card open).

Returns editable text — never auto-sent. Falls back to a simple template if OpenAI
is unavailable so the card always has something to send.
"""
from __future__ import annotations

from openai import OpenAI

import config
from models import Commitment

_client: OpenAI | None = None

_SYSTEM_PROMPT = """You write short, warm, professional follow-up emails in the user's own voice. \
Output ONLY the email body text — no subject line, no "Subject:", no markdown. Keep it 2-4 sentences: \
acknowledge the original promise, gently move it forward, and offer a concrete next step. End with a brief, \
friendly closing (e.g. "Best,")."""


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=config.OPENAI_API_KEY)
    return _client


def _first_name(recipient: str) -> str:
    name = (recipient or "").split(",")[0].strip()
    first = name.split(" ")[0].strip()
    return first or "there"


def _fallback_draft(c: Commitment) -> str:
    due = f" by {c.due_date.isoformat()}" if c.due_date else ""
    return (
        f"Hi {_first_name(c.recipient)},\n\n"
        f"I wanted to follow up and close the loop on {c.what}{due}. "
        f"I'm on it and will make sure it gets to you shortly — let me know if anything has changed on your end.\n\n"
        f"Best,"
    )


def generate_draft(c: Commitment) -> str:
    """Generate a follow-up draft; fall back to a template on any failure."""
    if not config.openai_ready():
        return _fallback_draft(c)

    user_content = (
        f"I previously promised: {c.what}\n"
        f"Recipient: {c.recipient}\n"
        f"Original subject: {c.source_subject}\n"
        f"Original note: {c.source_snippet}\n"
        f"Due date: {c.due_date.isoformat() if c.due_date else 'none stated'}\n"
        f"Write a brief follow-up email I can send now."
    )
    try:
        resp = _get_client().chat.completions.create(
            model=config.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
            temperature=0.5,
        )
        text = (resp.choices[0].message.content or "").strip()
        return text or _fallback_draft(c)
    except Exception:
        return _fallback_draft(c)
