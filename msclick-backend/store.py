"""In-memory commitment store (MVP).

A process-global dict keyed by Commitment.id. Cache fetch+extract+tier results
here so the dashboard does not re-hit Graph/OpenAI on every refresh. Swap for a
JSON file or Cosmos only as a stretch goal.
"""
from __future__ import annotations

from typing import Optional

from models import Commitment

_commitments: dict[str, Commitment] = {}
# Epoch (UTC) of the last successful engine run; None until first run.
_last_refresh: Optional[float] = None


def upsert(commitment: Commitment) -> None:
    """Insert or update, preserving user overrides (tier/status/draft) on re-run."""
    existing = _commitments.get(commitment.id)
    if existing is not None:
        commitment.tier = existing.tier
        commitment.status = existing.status
        commitment.draft = commitment.draft or existing.draft
    _commitments[commitment.id] = commitment


def get(commitment_id: str) -> Optional[Commitment]:
    return _commitments.get(commitment_id)


def all_commitments() -> list[Commitment]:
    return list(_commitments.values())


def is_empty() -> bool:
    return not _commitments


def set_last_refresh(epoch: float) -> None:
    global _last_refresh
    _last_refresh = epoch


def last_refresh() -> Optional[float]:
    return _last_refresh


def clear() -> None:
    _commitments.clear()
