"""On-demand follow-up draft generation (one OpenAI call per card open).

Returns editable text — never auto-sent. Falls back to a simple template if OpenAI
is unavailable so the card always has something to send.

Framing that matters: the USER is the sender who PROMISED to do something and still
owes it to the recipient. The follow-up is the user proactively delivering or giving
an accountable status update on their OWN commitment — NOT nudging the recipient about
a task that is theirs. The draft is grounded in the full conversation thread when
available, so it reads as a real reply rather than boilerplate.
"""
from __future__ import annotations

import re
from typing import Any, Optional

from openai import OpenAI

import config
from models import Commitment

_client: OpenAI | None = None

_SYSTEM_PROMPT = """You help the USER write a follow-up email in their own voice. Read the framing carefully.

WHO IS WHO:
- The USER is the SENDER. Earlier, the user PROMISED to do something for the recipient. The user OWES this \
deliverable — it is the user's own task, not the recipient's.
- This follow-up is the user proactively reaching out TO the recipient to either deliver the item or give a \
concrete, accountable status update on the user's OWN promise.

DO:
- Write the email body in the user's voice, addressed to the recipient.
- Use the conversation thread to make it specific to what was actually discussed — reference the real subject/detail, not a generic "the task we discussed".
- Either deliver it, or give a concrete update with a clear new ETA. If it is overdue, open with a brief, genuine apology.
- Keep it short: 2-5 sentences, warm and professional.
- Sign with the user's name if one is provided; otherwise end with just "Best,". NEVER output a placeholder like "[Your Name]".

DO NOT:
- Ask the recipient what THEY need, or imply the deliverable is the recipient's responsibility.
- Ask the recipient for a status/update — the USER is the one accountable here.
- Add a subject line, "Subject:", markdown, or code fences.

Output ONLY the email body text."""


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=config.OPENAI_API_KEY)
    return _client


def _first_name(recipient: str) -> str:
    name = (recipient or "").split(",")[0].strip()
    first = name.split(" ")[0].strip()
    return first or "there"


def _strip_html(text: str) -> str:
    """Crudely flatten an HTML email body to plain text for the prompt."""
    if not text:
        return ""
    text = re.sub(r"(?is)<(script|style).*?</\1>", " ", text)
    text = re.sub(r"(?s)<[^>]+>", " ", text)
    text = (
        text.replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&#39;", "'")
        .replace("&quot;", '"')
    )
    return re.sub(r"\s+", " ", text).strip()


def _format_thread(thread: Optional[list[dict[str, Any]]], my_address: str) -> str:
    """Render the conversation chronologically, labelling the user's own messages 'Me'."""
    if not thread:
        return ""
    me = (my_address or "").lower()
    parts: list[str] = []
    for m in thread:
        ea = ((m.get("from") or {}).get("emailAddress") or {})
        addr = (ea.get("address") or "").lower()
        who = "Me" if addr and addr == me else (ea.get("name") or ea.get("address") or "Them")
        when = (m.get("sentDateTime") or "")[:10]
        raw = ((m.get("body") or {}).get("content")) or m.get("bodyPreview") or ""
        body = _strip_html(raw)
        if body:
            parts.append(f"[{when}] {who}: {body[:700]}")
    return "\n".join(parts)


def _fallback_draft(c: Commitment) -> str:
    due = f" by {c.due_date.isoformat()}" if c.due_date else " shortly"
    return (
        f"Hi {_first_name(c.recipient)},\n\n"
        f"Following up on what I promised — {c.what}. I'm on it and will get it to you{due}. "
        f"Apologies for the delay, and thank you for your patience.\n\n"
        f"Best,"
    )


def generate_draft(
    c: Commitment,
    thread: Optional[list[dict[str, Any]]] = None,
    my_address: str = "",
    sender_name: str = "",
) -> str:
    """Generate a follow-up draft; fall back to a template on any failure.

    thread: full conversation (oldest->newest) for grounding; optional.
    my_address / sender_name: identify the user so 'Me' is labelled and the email
    is signed correctly (no [Your Name] placeholder).
    """
    if not config.openai_ready():
        return _fallback_draft(c)

    transcript = _format_thread(thread, my_address)
    sign = (sender_name or "").strip()

    user_content = (
        "I am the SENDER. I earlier promised to do the following for the recipient, "
        "and I still owe it to them. Write my follow-up.\n\n"
        f"What I promised: {c.what}\n"
        f"Recipient: {c.recipient}\n"
        f"Original subject: {c.source_subject}\n"
        f"Due date: {c.due_date.isoformat() if c.due_date else 'none stated'}\n"
    )
    if transcript:
        user_content += (
            "\nFull email thread so far (oldest to newest; 'Me' = my own messages):\n"
            f"{transcript}\n"
        )
    else:
        user_content += f"\nOriginal note: {c.source_snippet}\n"
    if sign:
        user_content += f"\nSign the email as: {sign}\n"
    user_content += "\nWrite the follow-up email body I can send now to the recipient."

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
