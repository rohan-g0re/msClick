"""End-to-end integration test of the full API flow.

Stubs ONLY the two external network boundaries (Microsoft Graph + the OpenAI
client) and drives the real FastAPI app through the entire user journey:
refresh board -> extract+tier -> override tier -> generate draft -> send -> nudge.
Everything between (auth dependency, build_board orchestration, real defensive
JSON parsing, real tiering, real draft assembly, store caching, status updates)
is the actual production code.
"""
from __future__ import annotations

from fastapi.testclient import TestClient

import config
from engine import draft, extract, graph_client

# --- 1. Make the engine think OpenAI is configured ---
config.OPENAI_API_KEY = "test-key"

failures: list[str] = []


def check(name: str, cond: bool) -> None:
    print(f"{'PASS' if cond else 'FAIL'}  {name}")
    if not cond:
        failures.append(name)


# --- 2. Fake OpenAI client (distinguish extraction vs draft by response_format) ---
class _FakeChoiceMsg:
    def __init__(self, content: str):
        self.message = type("M", (), {"content": content})


class _FakeResp:
    def __init__(self, content: str):
        self.choices = [_FakeChoiceMsg(content)]


class _FakeCompletions:
    def create(self, **kwargs):
        if kwargs.get("response_format"):  # extraction call
            content = kwargs["messages"][-1]["content"].lower()
            if "deck" in content:
                return _FakeResp('```json\n{"is_commitment": true, "what": "send the Q3 deck", '
                                 '"recipient": "Dana (client)", "due_date_iso": "2020-01-01", "stakes": "high"}\n```')
            if "pricing" in content:
                return _FakeResp('{"is_commitment": true, "what": "follow up on pricing", '
                                 '"recipient": "Sam", "due_date_iso": null, "stakes": "normal"}')
            return _FakeResp('{"is_commitment": false}')
        # draft call
        return _FakeResp("Hi Dana,\n\nQuick follow-up to close the loop on the Q3 deck — sending it your way today.\n\nBest,")


class _FakeChat:
    completions = _FakeCompletions()


class _FakeClient:
    chat = _FakeChat()


extract._client = _FakeClient()      # type: ignore[assignment]
draft._client = _FakeClient()        # type: ignore[assignment]

# --- 3. Fake Graph boundary ---
MSGS = [
    {"id": "m1", "conversationId": "c1", "subject": "Q3 deck",
     "bodyPreview": "I'll send the Q3 deck by Friday", "body": {"content": "I'll send the Q3 deck by Friday"},
     "toRecipients": [{"emailAddress": {"name": "Dana", "address": "dana@client.com"}}],
     "sentDateTime": "2026-06-01T10:00:00Z"},
    {"id": "m2", "conversationId": "c2", "subject": "Lunch",
     "bodyPreview": "Great seeing you!", "body": {"content": "Great seeing you!"},
     "toRecipients": [{"emailAddress": {"name": "Pat", "address": "pat@x.com"}}],
     "sentDateTime": "2026-06-02T10:00:00Z"},
    {"id": "m3", "conversationId": "c3", "subject": "Pricing",
     "bodyPreview": "I'll follow up on pricing next week", "body": {"content": "I'll follow up on pricing next week"},
     "toRecipients": [{"emailAddress": {"name": "Sam", "address": "sam@y.com"}}],
     "sentDateTime": "2026-06-03T10:00:00Z"},
]
sent_replies: list[tuple] = []
nudges: list[tuple] = []


async def fake_get_me(token):
    return {"displayName": "Me", "mail": "me@outlook.com"}


async def fake_list_sent(token, days, maxn):
    return list(MSGS)


async def fake_has_later_reply(token, cid, after, addr):
    return False


async def fake_get_thread(token, conversation_id, max_messages=20):
    return [m for m in MSGS if m.get("conversationId") == conversation_id]


async def fake_send_reply(token, message_id, comment):
    sent_replies.append((message_id, comment))


async def fake_send_nudge(token, to_address, subject, body_html):
    nudges.append((to_address, subject, body_html))


graph_client.get_me = fake_get_me                # type: ignore[assignment]
graph_client.list_sent = fake_list_sent          # type: ignore[assignment]
graph_client.has_later_reply = fake_has_later_reply  # type: ignore[assignment]
graph_client.get_thread = fake_get_thread        # type: ignore[assignment]
graph_client.send_reply = fake_send_reply        # type: ignore[assignment]
graph_client.send_nudge = fake_send_nudge        # type: ignore[assignment]

# Import app AFTER patching so its references resolve to the fakes at call time.
import app  # noqa: E402

client = TestClient(app.app)
H = {"Authorization": "Bearer faketoken"}

# --- 4. Drive the full journey ---
r = client.get("/api/commitments?refresh=true", headers=H)
check("GET commitments 200", r.status_code == 200)
body = r.json()
commitments = body["commitments"]
check("openai_ready flag true", body["openai_ready"] is True)
check("2 commitments extracted (1 non-commitment discarded)", len(commitments) == 2)

deck = next((c for c in commitments if "deck" in c["what"]), None)
pricing = next((c for c in commitments if "pricing" in c["what"]), None)
check("deck commitment present", deck is not None)
check("pricing commitment present", pricing is not None)
check("overdue deck tiered P0", deck and deck["tier"] == "P0")
check("deck high stakes", deck and deck["stakes"] == "high")
check("no-deadline normal pricing tiered P3", pricing and pricing["tier"] == "P3")
check("code fences stripped from extraction", deck and deck["what"] == "send the Q3 deck")

# Override tier (drag P0 -> P2)
r = client.post(f"/api/commitments/{deck['id']}/tier", json={"tier": "P2"}, headers=H)
check("tier override 200 + applied", r.status_code == 200 and r.json()["tier"] == "P2")
r = client.post(f"/api/commitments/{deck['id']}/tier", json={"tier": "ZZZ"}, headers=H)
check("invalid tier rejected 400", r.status_code == 400)

# Generate draft on demand
r = client.post(f"/api/commitments/{deck['id']}/draft", headers=H)
check("draft 200 + non-empty", r.status_code == 200 and len(r.json()["draft"]) > 0)

# Send (with an edited draft)
r = client.post(f"/api/commitments/{deck['id']}/send", json={"draft": "Edited follow-up text"}, headers=H)
check("send 200 -> done", r.status_code == 200 and r.json()["status"] == "done")
check("Graph send_reply called with edited text", sent_replies and sent_replies[-1][1] == "Edited follow-up text")
check("send used correct source message id", sent_replies and sent_replies[-1][0] == "m1")

# Board now reflects done (cached, no refresh)
r = client.get("/api/commitments", headers=H)
deck_after = next(c for c in r.json()["commitments"] if c["id"] == deck["id"])
check("sent commitment now status=done", deck_after["status"] == "done")
check("tier override survived (P2)", deck_after["tier"] == "P2")

# Nudge: only the still-open pricing one is P0/P1? It's P3, so count of urgent open = 0.
# Re-tier pricing to P1 to exercise a real nudge.
client.post(f"/api/commitments/{pricing['id']}/tier", json={"tier": "P1"}, headers=H)
r = client.post("/api/run-nudge", headers=H)
check("run-nudge 200", r.status_code == 200)
check("nudge sent for the P1 commitment", r.json()["sent"] is True and r.json()["count"] == 1)
check("Graph send_nudge called to the user", nudges and nudges[-1][0] == "me@outlook.com")

print()
if failures:
    print(f"*** {len(failures)} FAILURE(S): {failures}")
    raise SystemExit(1)
print("ALL INTEGRATION CHECKS PASSED")
