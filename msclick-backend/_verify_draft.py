"""Live draft-quality check — exercises the new accountable, thread-grounded prompt."""
from datetime import date, datetime, timezone

from engine import draft
from models import Commitment

# A realistic overdue promise (sender owes the recipient), with a short thread.
c = Commitment(
    id="x", what="deliver the report to Liza", recipient="Liza",
    conversation_id="c1", source_message_id="m1",
    source_subject="Project report", source_snippet="I'll do it in the next 20 minutes.",
    sent_at=datetime.now(timezone.utc), due_date=date(2026, 6, 4),
    stakes="normal", tier="P1", status="open",
)
thread = [
    {"from": {"emailAddress": {"name": "Liza", "address": "liza@acme.com"}},
     "sentDateTime": "2026-06-01T09:00:00Z",
     "bodyPreview": "Hey, any update on the project report? I need it for the board deck."},
    {"from": {"emailAddress": {"name": "Me", "address": "me@outlook.com"}},
     "sentDateTime": "2026-06-03T18:00:00Z",
     "bodyPreview": "I know Liza should have gotten that by yesterday, but I forgot. I'll actually do it in the next 20 minutes. Sorry for being late."},
]

print("=== DRAFT (with thread + sender name) ===\n")
print(draft.generate_draft(c, thread=thread, my_address="me@outlook.com", sender_name="Rohan Gore"))
