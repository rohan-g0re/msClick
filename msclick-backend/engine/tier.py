"""Tiering + board assembly.

assign_tier is a pure function (deadline + stakes -> P0..P3). build_board orchestrates
the whole engine: fetch sent mail -> extract -> check for an existing follow-up -> tier
-> upsert into the in-memory store (idempotent, preserves user overrides).
"""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Optional

import config
import store
from engine import extract, graph_client
from models import Commitment, make_commitment_id


def assign_tier(due_date: Optional[date], stakes: str) -> str:
    """Engine-default tier. User can override later by dragging (UI patches tier)."""
    today = date.today()
    if due_date is not None:
        if due_date <= today:
            return "P0"                       # due today or overdue
        if (due_date - today).days <= 7:
            return "P1"                       # due within a week
        return "P2" if stakes == "high" else "P3"   # due later
    # no deadline
    return "P2" if stakes == "high" else "P3"


def _parse_due(iso: Optional[str]) -> Optional[date]:
    if not iso:
        return None
    try:
        return date.fromisoformat(iso[:10])
    except (ValueError, TypeError):
        return None


def _parse_dt(iso: Optional[str]) -> datetime:
    if not iso:
        return datetime.now(timezone.utc)
    try:
        return datetime.fromisoformat(iso.replace("Z", "+00:00"))
    except (ValueError, TypeError):
        return datetime.now(timezone.utc)


async def build_board(token: str) -> list[Commitment]:
    """Run the full pipeline and return all commitments in the store."""
    me = await graph_client.get_me(token)
    my_address = (me.get("mail") or me.get("userPrincipalName") or "").lower()

    messages = await graph_client.list_sent(
        token, config.SENT_MAIL_LOOKBACK_DAYS, config.SENT_MAIL_MAX_MESSAGES
    )

    # --- TEMP DIAGNOSTICS (remove once sign-in/mining is verified) ---
    print(f"[build_board] me={my_address!r} "
          f"lookback={config.SENT_MAIL_LOOKBACK_DAYS}d "
          f"fetched={len(messages)} sent messages", flush=True)
    for m in messages:
        print(f"[build_board]   - {m.get('sentDateTime')} | "
              f"subj={m.get('subject')!r} | "
              f"preview={(m.get('bodyPreview') or '')[:80]!r}", flush=True)
    # ----------------------------------------------------------------

    for msg in messages:
        data = extract.extract_commitment(msg)
        print(f"[build_board]   extract({msg.get('subject')!r}) -> {data}", flush=True)
        if not data:
            continue

        conversation_id = msg.get("conversationId") or ""
        # Derive the id from the stable Graph message id (falling back to the
        # conversation id) so re-runs dedupe and preserve user overrides, rather
        # than from a positional index that shifts as new mail arrives.
        commitment_id = make_commitment_id(msg.get("id") or conversation_id, 0)
        due = _parse_due(data["due_date_iso"])
        sent_iso = msg.get("sentDateTime") or ""

        status = "open"
        if await graph_client.has_later_reply(token, conversation_id, sent_iso, my_address):
            status = "done"

        commitment = Commitment(
            id=commitment_id,
            what=data["what"],
            recipient=data["recipient"],
            conversation_id=conversation_id,
            source_message_id=msg.get("id", ""),
            source_subject=msg.get("subject", "") or "(no subject)",
            source_snippet=(msg.get("bodyPreview") or "")[:280],
            sent_at=_parse_dt(sent_iso),
            due_date=due,
            stakes=data["stakes"],
            tier=assign_tier(due, data["stakes"]),
            status=status,
            draft=None,
        )
        store.upsert(commitment)

    store.set_last_refresh(datetime.now(timezone.utc).timestamp())
    return store.all_commitments()
