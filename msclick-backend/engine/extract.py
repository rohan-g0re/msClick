"""Commitment extraction: one OpenAI call per sent email -> commitment JSON or None.

LLM output is UNTRUSTED — we strip code fences, try/except the JSON parse, validate
against the expected shape, and discard on any failure (a bad parse must never break
the board).
"""
from __future__ import annotations

import json
import re
from typing import Any, Optional

from openai import OpenAI

import config

_client: Optional[OpenAI] = None

_SYSTEM_PROMPT = """You analyze an email the user SENT. Decide whether the user made a concrete commitment \
to do a future action for the recipient.

Return ONLY a JSON object. If there is a commitment:
{"is_commitment": true, "what": "<short description of what the user promised to do>", "recipient": "<who it is for>", "due_date_iso": "<YYYY-MM-DD or null>", "stakes": "high" or "normal"}
If there is no commitment:
{"is_commitment": false}

Rules:
- A commitment is the SENDER promising to do something ("I'll send...", "I will follow up...", "let me get you...", "I'll loop in..."). Pleasantries, questions, FYIs, and the RECIPIENT's obligations are NOT commitments.
- "what" is concise (e.g. "send the Q3 deck"); do not prefix with "I will".
- due_date_iso: set this ONLY when the email states an EXPLICIT deadline — a concrete calendar date ("June 10", "on the 15th"), a named day ("by Friday", "Monday"), or a clear deadline phrase ("tomorrow", "end of the week", "end of day", "by next Tuesday", "within 3 days"). Resolve such relative phrases to an absolute YYYY-MM-DD using the email's sent date as the reference point. If the email gives NO explicit temporal deadline — or only vague language like "soon", "shortly", "later", "when I can", "in the near future", or nothing at all — return null. Do NOT invent or guess a deadline.
- stakes is "high" when the recipient or matter is client / customer / executive / leadership / legal / partner / vendor-facing, OR involves money, a contract, a hard deadline, a deliverable others depend on, or the language conveys real urgency or importance ("ASAP", "critical", "the board", "by close of business"). stakes is "normal" for routine internal or peer notes with no such weight. Stakes should genuinely VARY across emails — do not default everything to one value.
Return only the JSON object. No prose, no markdown, no code fences."""


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI(api_key=config.OPENAI_API_KEY)
    return _client


def recipients_str(message: dict[str, Any]) -> str:
    """Human-readable recipient list from a Graph message."""
    names: list[str] = []
    for r in message.get("toRecipients") or []:
        ea = (r or {}).get("emailAddress") or {}
        name = ea.get("name") or ea.get("address")
        if name:
            names.append(name)
    return ", ".join(names) if names else "unknown"


def _strip_fences(text: str) -> str:
    text = text.strip()
    # remove ```json ... ``` or ``` ... ``` wrappers if present
    fence = re.match(r"^```[a-zA-Z]*\s*(.*?)\s*```$", text, re.DOTALL)
    if fence:
        return fence.group(1).strip()
    return text


def _safe_json(text: Optional[str]) -> Optional[dict[str, Any]]:
    if not text:
        return None
    try:
        data = json.loads(_strip_fences(text))
        return data if isinstance(data, dict) else None
    except (json.JSONDecodeError, ValueError):
        return None


def extract_commitment(message: dict[str, Any]) -> Optional[dict[str, Any]]:
    """Return {what, recipient, due_date_iso, stakes} for a commitment, else None."""
    if not config.openai_ready():
        return None

    subject = message.get("subject") or ""
    body = ((message.get("body") or {}).get("content")) or message.get("bodyPreview") or ""
    recips = recipients_str(message)
    sent = message.get("sentDateTime") or ""
    user_content = (
        f"Email sent date: {sent}\n"
        f"Subject: {subject}\n"
        f"To: {recips}\n"
        f"Body:\n{body[:4000]}"
    )

    try:
        resp = _get_client().chat.completions.create(
            model=config.OPENAI_MODEL,
            messages=[
                {"role": "system", "content": _SYSTEM_PROMPT},
                {"role": "user", "content": user_content},
            ],
            temperature=0,
            response_format={"type": "json_object"},
        )
        raw = resp.choices[0].message.content
    except Exception:
        return None

    data = _safe_json(raw)
    if not data or not data.get("is_commitment"):
        return None

    what = str(data.get("what") or "").strip()
    if not what:
        return None

    due = data.get("due_date_iso")
    due = due if isinstance(due, str) and due.lower() != "null" else None

    return {
        "what": what,
        "recipient": str(data.get("recipient") or recips).strip() or recips,
        "due_date_iso": due,
        "stakes": "high" if str(data.get("stakes", "")).lower() == "high" else "normal",
    }
