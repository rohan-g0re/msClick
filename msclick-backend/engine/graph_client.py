"""Microsoft Graph access via raw httpx (delegated token, used as-is).

All functions take the SPA-supplied delegated Graph access token and call Graph
as the signed-in user. Endpoints grounded in Microsoft Learn:
- read sent mail:  GET /me/mailFolders/sentitems/messages
- threaded reply:  POST /me/messages/{id}/reply
- proactive nudge: POST /me/sendMail
- calendar event:  POST /me/events (needs the Calendars.ReadWrite delegated scope)
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

import config

_TIMEOUT = httpx.Timeout(30.0)


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


async def get_me(token: str) -> dict[str, Any]:
    """Identify the signed-in user (for the nudge recipient + follow-up detection)."""
    url = f"{config.GRAPH_BASE_URL}/me"
    params = {"$select": "displayName,mail,userPrincipalName"}
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        r = await client.get(url, headers=_headers(token), params=params)
        r.raise_for_status()
        return r.json()


async def list_sent(token: str, lookback_days: int, max_messages: int) -> list[dict[str, Any]]:
    """Most recent Sent-Items messages, narrowed to the lookback window client-side.

    We avoid combining $filter(sentDateTime) with $orderby(sentDateTime) because
    personal mailboxes reject some such combinations (InefficientFilter); instead
    we $orderby+$top and filter the window in Python (cheap for <=50 messages).
    """
    since = (datetime.now(timezone.utc) - timedelta(days=lookback_days)).strftime("%Y-%m-%dT%H:%M:%SZ")
    url = f"{config.GRAPH_BASE_URL}/me/mailFolders/sentitems/messages"
    params = {
        "$select": "id,subject,bodyPreview,body,toRecipients,sentDateTime,conversationId",
        "$top": str(max_messages),
        "$orderby": "sentDateTime desc",
    }
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        r = await client.get(url, headers=_headers(token), params=params)
        r.raise_for_status()
        messages = r.json().get("value", [])
    return [m for m in messages if (m.get("sentDateTime") or "") >= since]


async def has_later_reply(token: str, conversation_id: str, after_iso: str, my_address: str) -> bool:
    """True if the user sent a later message in this conversation (follow-up already done).

    Filters by conversationId only (no $orderby, to avoid InefficientFilter), then
    evaluates timestamps + sender in Python. On any Graph error, returns False so the
    board still builds (treat as "not yet followed up").
    """
    if not conversation_id:
        return False
    url = f"{config.GRAPH_BASE_URL}/me/messages"
    params = {
        "$select": "sentDateTime,from",
        "$filter": f"conversationId eq '{conversation_id}'",
        "$top": "50",
    }
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            r = await client.get(url, headers=_headers(token), params=params)
            r.raise_for_status()
            messages = r.json().get("value", [])
    except httpx.HTTPError:
        return False

    target = (my_address or "").lower()
    for m in messages:
        sent = m.get("sentDateTime") or ""
        sender = ((m.get("from") or {}).get("emailAddress") or {}).get("address", "").lower()
        if sent > after_iso and sender == target:
            return True
    return False


async def get_thread(token: str, conversation_id: str, max_messages: int = 20) -> list[dict[str, Any]]:
    """All messages in a conversation (inbox + sent), oldest->newest, for draft grounding.

    Filters by conversationId only (no $orderby, to avoid InefficientFilter on personal
    mailboxes), then sorts in Python. On any Graph error, returns [] so draft generation
    still falls back to the single-message snippet rather than failing.
    """
    if not conversation_id:
        return []
    url = f"{config.GRAPH_BASE_URL}/me/messages"
    params = {
        "$select": "subject,from,toRecipients,sentDateTime,bodyPreview,body",
        "$filter": f"conversationId eq '{conversation_id}'",
        "$top": str(max_messages),
    }
    try:
        async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
            r = await client.get(url, headers=_headers(token), params=params)
            r.raise_for_status()
            messages = r.json().get("value", [])
    except httpx.HTTPError:
        return []
    messages.sort(key=lambda m: m.get("sentDateTime") or "")
    return messages


async def send_reply(token: str, message_id: str, comment: str) -> None:
    """Reply to the original message on its thread (saves to Sent Items). Graph returns 202."""
    url = f"{config.GRAPH_BASE_URL}/me/messages/{message_id}/reply"
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        r = await client.post(url, headers=_headers(token), json={"comment": comment})
        r.raise_for_status()


async def create_event(
    token: str,
    *,
    subject: str,
    body: str,
    start_dt: datetime,
    end_dt: datetime,
    timezone: str = "UTC",
    reminder_minutes: int = 30,
) -> dict[str, Any]:
    """Create a calendar event on the user's default calendar. Returns the event JSON (incl. webLink).

    Grounded in Microsoft Learn (Create event):
    https://learn.microsoft.com/graph/api/user-post-events?view=graph-rest-1.0
    POST /me/events with start/end as dateTimeTimeZone objects ({dateTime, timeZone}); the
    dateTime is a local (offset-less) ISO string and timeZone is a named zone (e.g. "UTC").
    Requires the delegated Calendars.ReadWrite scope — Graph returns 403 if it is missing.
    """
    url = f"{config.GRAPH_BASE_URL}/me/events"
    payload = {
        "subject": subject,
        "body": {"contentType": "HTML", "content": body},
        "start": {"dateTime": start_dt.strftime("%Y-%m-%dT%H:%M:%S"), "timeZone": timezone},
        "end": {"dateTime": end_dt.strftime("%Y-%m-%dT%H:%M:%S"), "timeZone": timezone},
        "isReminderOn": True,
        "reminderMinutesBeforeStart": reminder_minutes,
    }
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        r = await client.post(url, headers=_headers(token), json=payload)
    if r.status_code == 403:
        raise PermissionError(
            "Graph rejected event creation (403). The token is missing the "
            "Calendars.ReadWrite delegated scope; re-consent with that scope."
        )
    if r.status_code >= 400:
        raise RuntimeError(f"Graph create_event failed ({r.status_code}): {r.text}")
    return r.json()


async def send_nudge(token: str, to_address: str, subject: str, body_html: str) -> None:
    """Send the proactive summary email to the user themselves. Graph returns 202."""
    url = f"{config.GRAPH_BASE_URL}/me/sendMail"
    payload = {
        "message": {
            "subject": subject,
            "body": {"contentType": "HTML", "content": body_html},
            "toRecipients": [{"emailAddress": {"address": to_address}}],
        },
        "saveToSentItems": True,
    }
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        r = await client.post(url, headers=_headers(token), json=payload)
        r.raise_for_status()
