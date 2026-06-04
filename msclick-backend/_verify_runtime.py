"""Offline backend verification — runtime + pure logic, no network/OpenAI needed."""
from datetime import date, timedelta

from fastapi.testclient import TestClient

import app
from engine import extract, tier
from models import Commitment, make_commitment_id
from datetime import datetime, timezone

client = TestClient(app.app)
failures = []


def check(name, cond):
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        failures.append(name)


# --- API surface (no live token needed) ---
r = client.get("/healthz")
check("healthz 200 + body", r.status_code == 200 and r.json() == {"status": "ok"})

r = client.get("/api/commitments")
check("commitments without token -> 401", r.status_code == 401)

r = client.post("/api/run-nudge")
check("run-nudge without token -> 401", r.status_code == 401)

r = client.post("/api/commitments/nope/tier", json={"tier": "P0"}, headers={"Authorization": "Bearer x"})
check("tier on missing commitment -> 404", r.status_code == 404)

# --- Tiering logic ---
today = date.today()
check("overdue -> P0", tier.assign_tier(today - timedelta(days=1), "normal") == "P0")
check("due today -> P0", tier.assign_tier(today, "normal") == "P0")
check("due in 3d -> P1", tier.assign_tier(today + timedelta(days=3), "normal") == "P1")
check("due in 30d high -> P2", tier.assign_tier(today + timedelta(days=30), "high") == "P2")
check("due in 30d normal -> P3", tier.assign_tier(today + timedelta(days=30), "normal") == "P3")
check("no deadline high -> P2", tier.assign_tier(None, "high") == "P2")
check("no deadline normal -> P3", tier.assign_tier(None, "normal") == "P3")

# --- Defensive JSON parsing ---
check("strip ```json fences", extract._safe_json('```json\n{"a":1}\n```') == {"a": 1})
check("plain json", extract._safe_json('{"is_commitment": false}') == {"is_commitment": False})
check("garbage -> None", extract._safe_json("not json at all") is None)
check("empty -> None", extract._safe_json("") is None)
check("non-dict json -> None", extract._safe_json("[1,2,3]") is None)

# --- Idempotent id ---
check("stable id", make_commitment_id("AAA", 0) == make_commitment_id("AAA", 0))
check("different convo -> different id", make_commitment_id("AAA", 0) != make_commitment_id("BBB", 0))

# --- Commitment serialization ---
c = Commitment(
    id="x", what="send deck", recipient="Sam", conversation_id="c1",
    source_message_id="m1", source_subject="Deck", source_snippet="I'll send the deck",
    sent_at=datetime.now(timezone.utc), due_date=today, stakes="high", tier="P1", status="open",
)
d = c.to_dict()
check("to_dict due_date is ISO str", d["due_date"] == today.isoformat())
check("to_dict sent_at is str", isinstance(d["sent_at"], str))

print()
if failures:
    print(f"*** {len(failures)} FAILURE(S): {failures}")
    raise SystemExit(1)
print("ALL BACKEND CHECKS PASSED")
