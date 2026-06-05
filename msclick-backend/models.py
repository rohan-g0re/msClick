"""Data model for msClick (MVP).

A Commitment is one promise mined from a sent email. The store is an in-memory
dict keyed by `id`; `id` is derived from the conversation so re-running the
engine dedupes rather than duplicating cards.
"""
from __future__ import annotations

import hashlib
from dataclasses import asdict, dataclass, field
from datetime import date, datetime
from typing import Any, Optional

VALID_TIERS = ("P0", "P1", "P2", "P3")
VALID_STATUS = ("open", "done")


@dataclass
class Commitment:
    id: str                          # hash of conversationId + index — idempotent
    what: str                        # "send the Q3 deck"
    recipient: str                   # display name / email
    conversation_id: str             # Graph conversationId — for dedupe + thread scan
    source_message_id: str           # Graph message id — needed to POST .../reply
    source_subject: str
    source_snippet: str              # short quote of the promise
    sent_at: datetime
    due_date: Optional[date] = None
    stakes: str = "normal"           # "high" | "normal"
    tier: str = "P3"                 # "P0".."P3" (engine default, user-overridable)
    tier_overridden: bool = False    # True once the user drags — engine stops re-tiering it
    status: str = "open"             # "open" | "done"
    draft: Optional[str] = None      # generated on demand

    def to_dict(self) -> dict[str, Any]:
        """JSON-serializable view for the API (dates as ISO strings)."""
        d = asdict(self)
        d["sent_at"] = self.sent_at.isoformat() if self.sent_at else None
        d["due_date"] = self.due_date.isoformat() if self.due_date else None
        return d


def make_commitment_id(conversation_id: str, index: int = 0) -> str:
    """Stable id from conversationId (+ index for multiple promises per thread)."""
    raw = f"{conversation_id}:{index}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:16]
