"""msClick backend — FastAPI REST API the dashboard calls.

Every /api/* endpoint expects the SPA's delegated Graph token as
`Authorization: Bearer <token>`; the backend uses it as-is for Graph and calls
OpenAI with the server-side key. No Entra secret, no token exchange.
"""
from __future__ import annotations

import html
from datetime import date, datetime, time, timedelta

import httpx
from fastapi import Body, Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

import config
import store
from engine import draft, graph_client, tier
from models import VALID_TIERS

app = FastAPI(title="msClick", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)


async def get_token(authorization: str = Header(default="")) -> str:
    """Extract the delegated Graph bearer token; 401 if missing/malformed."""
    if not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing or malformed Authorization header")
    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Empty bearer token")
    return token


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/commitments")
async def get_commitments(
    refresh: bool = Query(default=False),
    token: str = Depends(get_token),
) -> dict[str, object]:
    """Cached board. Recompute when refresh=true or the store is empty."""
    if refresh or store.is_empty():
        await tier.build_board(token)
    return {
        "commitments": [c.to_dict() for c in store.all_commitments()],
        "last_refresh": store.last_refresh(),
        "openai_ready": config.openai_ready(),
    }


@app.post("/api/commitments/{commitment_id}/tier")
async def set_tier(
    commitment_id: str,
    payload: dict = Body(...),
    token: str = Depends(get_token),
) -> dict[str, object]:
    """User re-prioritize (drag)."""
    commitment = store.get(commitment_id)
    if commitment is None:
        raise HTTPException(status_code=404, detail="Commitment not found")
    new_tier = payload.get("tier")
    if new_tier not in VALID_TIERS:
        raise HTTPException(status_code=400, detail=f"tier must be one of {VALID_TIERS}")
    commitment.tier = new_tier
    commitment.tier_overridden = True  # engine stops re-tiering once the user drags
    return commitment.to_dict()


@app.post("/api/commitments/{commitment_id}/draft")
async def generate_draft(
    commitment_id: str,
    token: str = Depends(get_token),
) -> dict[str, object]:
    """Generate (and cache) a follow-up draft on demand."""
    commitment = store.get(commitment_id)
    if commitment is None:
        raise HTTPException(status_code=404, detail="Commitment not found")
    if not commitment.draft:
        # Ground the draft in the full thread + the user's identity so it reads as a
        # real reply (and signs with the user's name, not a [Your Name] placeholder).
        me = await graph_client.get_me(token)
        my_address = me.get("mail") or me.get("userPrincipalName") or ""
        sender_name = me.get("displayName") or ""
        thread = await graph_client.get_thread(token, commitment.conversation_id)
        commitment.draft = draft.generate_draft(
            commitment, thread=thread, my_address=my_address, sender_name=sender_name
        )
    return {"draft": commitment.draft}


@app.post("/api/commitments/{commitment_id}/send")
async def send_commitment(
    commitment_id: str,
    payload: dict | None = Body(default=None),
    token: str = Depends(get_token),
) -> dict[str, str]:
    """Approve + send the follow-up via Graph (threaded reply), then mark done."""
    commitment = store.get(commitment_id)
    if commitment is None:
        raise HTTPException(status_code=404, detail="Commitment not found")
    body = (payload or {}).get("draft") or commitment.draft or draft.generate_draft(commitment)
    if not commitment.source_message_id:
        raise HTTPException(status_code=409, detail="Missing source message id; cannot reply")
    await graph_client.send_reply(token, commitment.source_message_id, body)
    commitment.status = "done"
    commitment.draft = body
    return {"status": "done"}


@app.post("/api/commitments/{commitment_id}/calendar")
async def add_to_calendar(
    commitment_id: str,
    token: str = Depends(get_token),
) -> dict[str, object]:
    """Create a calendar follow-up event for the commitment (needs Calendars.ReadWrite)."""
    commitment = store.get(commitment_id)
    if commitment is None:
        raise HTTPException(status_code=404, detail="Commitment not found")

    # Start at 09:00 on the due date; default to tomorrow 09:00 when there's no deadline.
    event_date = commitment.due_date or (date.today() + timedelta(days=1))
    start = datetime.combine(event_date, time(hour=9, minute=0))
    end = start + timedelta(minutes=30)

    try:
        event = await graph_client.create_event(
            token,
            subject=f"Follow up: {commitment.what}",
            body=commitment.source_snippet,
            start_dt=start,
            end_dt=end,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except (RuntimeError, httpx.HTTPError) as exc:
        raise HTTPException(status_code=502, detail=f"Calendar event creation failed: {exc}")

    return {"created": True, "web_link": event.get("webLink")}


@app.post("/api/run-nudge")
async def run_nudge(token: str = Depends(get_token)) -> dict[str, object]:
    """Count open P0/P1 commitments and email the user a summary."""
    me = await graph_client.get_me(token)
    address = me.get("mail") or me.get("userPrincipalName")
    urgent = [
        c for c in store.all_commitments()
        if c.status == "open" and c.tier in ("P0", "P1")
    ]
    count = len(urgent)
    if count and address:
        items = "".join(
            f"<li><b>{html.escape(c.tier)}</b> — {html.escape(c.what)} "
            f"(for {html.escape(c.recipient)})</li>"
            for c in urgent
        )
        body_html = (
            f"<p>You have <b>{count}</b> urgent commitment(s) that need attention:</p>"
            f"<ul>{items}</ul>"
            f"<p>Open msClick to review and send your follow-ups.</p>"
        )
        subject = f"msClick: {count} urgent commitment(s) need attention"
        await graph_client.send_nudge(token, address, subject, body_html)
    return {"sent": bool(count and address), "count": count}
