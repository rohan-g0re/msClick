"""Phase 1 console verifier — prove the engine's brain before any UI.

Paste a delegated Graph token (from the SPA sign-in or Graph Explorer) and see the
commitments mined from your sent mail, tiered P0-P3.

Run in WSL with the venv active and OPENAI_API_KEY set in .env:
    GRAPH_TOKEN="<paste-token>" python run_engine.py
  or
    python run_engine.py "<paste-token>"
"""
from __future__ import annotations

import asyncio
import os
import sys

import config
from engine import tier


async def main() -> None:
    token = (sys.argv[1] if len(sys.argv) > 1 else os.getenv("GRAPH_TOKEN", "")).strip()
    if not token:
        print("No Graph token. Pass it as an argument or set GRAPH_TOKEN.")
        return
    if not config.openai_ready():
        print("WARNING: OPENAI_API_KEY is not set — extraction is skipped, board will be empty.\n")

    commitments = await tier.build_board(token)
    open_commitments = [c for c in commitments if c.status == "open"]
    print(f"\n=== msClick board: {len(commitments)} commitment(s), {len(open_commitments)} open ===")

    for t in ("P0", "P1", "P2", "P3"):
        rows = [c for c in commitments if c.tier == t and c.status == "open"]
        print(f"\n[{t}]  {len(rows)} open")
        for c in rows:
            due = c.due_date.isoformat() if c.due_date else "no deadline"
            print(f"   - {c.what}  ->  {c.recipient}  ({due}, stakes={c.stakes})")

    done = [c for c in commitments if c.status == "done"]
    if done:
        print(f"\n[DONE]  {len(done)} (a follow-up was already sent on the thread)")
    print()


if __name__ == "__main__":
    asyncio.run(main())
