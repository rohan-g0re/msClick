# AGENTS.md — msClick

> Canonical agent guide for this repository. Tool-agnostic; read natively by Cursor, Claude Code, GitHub Copilot, and Codex. **This is the source of truth** — `CLAUDE.md` and `.cursor/rules/msclick.mdc` defer to it.
>
> Full context lives in `docs/`: [`product_idea.md`](docs/product_idea.md) (what & why, including §9 for why Teams was dropped), [`technical_plan.md`](docs/technical_plan.md) (architecture & build blueprint), [`setup.md`](docs/setup.md) (environment grounding, links, MCP). Read those before non-trivial work.

---

## What we're building

**msClick** is a standalone web app that mines your **sent** mail for promises you made ("I'll send the deck Friday"), tiers them by urgency (P0–P3), and one-click drafts + sends the follow-up. It inverts the stale "summarize my inbox" demo: it reads *outgoing* mail and *acts* (drafts/sends with approval) rather than summarizing.

One surface, one backend:
- **Dashboard** (`msclick-tab/`) — a React + Fluent UI Kanban board (P0–P3 columns) opened in a normal browser. This is where the user manages commitments.
- **Proactive nudge** — an **email** the backend sends to the user's own inbox ("2 P0 commitments expiring today — open msClick"). No chat platform required.

**Data flow:** browser (MSAL sign-in) → delegated Graph token → backend API → Graph pulls sent mail → OpenAI extracts + tiers commitments → board shown in browser → user approves draft → Graph sends it.

---

## Non-negotiables (read before writing any code)

1. **Ground Microsoft-API code in the Microsoft Learn MCP** (`https://learn.microsoft.com/api/mcp`, no auth) before writing Graph or MSAL code. Do not guess package names or method signatures — look them up. This is the #1 staleness trap.
2. **Delegated Graph scopes only** (`Mail.Read`, `Mail.Send`, `User.Read`, `offline_access`). We act *as the signed-in user* and only ever touch that user's own mail. No application-wide mailbox access. No admin consent needed.
3. **Secrets stay server-side.** The SPA calls only our backend — never OpenAI directly. The backend holds the OpenAI key. The backend holds **no Entra client secret** (public client / PKCE — there is none). Never commit `.env` files.
4. **Defensive LLM parsing.** Model output is untrusted — strip code fences, `try/except` JSON parse, validate against the schema, discard on failure.
5. **Respect MVP scope.** See [§ MVP scope discipline](#mvp-scope-discipline). If a feature doesn't show up in the 3-minute demo, it's not in the MVP.

---

## Tech stack

| Layer | Choice | Notes |
|---|---|---|
| Backend language | **Python 3.12** | Runs in **WSL (Ubuntu)** — never Windows Python |
| Web framework | **FastAPI** + `uvicorn[standard]` | Serves the tab REST API |
| Orchestration | **Plain Python + direct OpenAI calls** | No Semantic Kernel / LangChain for MVP |
| Reasoning | **OpenAI API** (`openai`), `OPENAI_MODEL` (default `gpt-4o`) | Commitment extraction + draft generation |
| Graph access | **`msgraph-sdk`** or raw **`httpx`** | Read sent mail, send mail, send nudge email |
| Auth | **MSAL.js** (`@azure/msal-browser`, PKCE, public client) in the SPA | Signs in with personal or work Microsoft account; issues a delegated Graph token; no client secret; no admin consent |
| Frontend | **React + Vite + Fluent UI** (`@fluentui/react-components`) + `@azure/msal-browser` | Kanban dashboard; MSAL handles the PKCE dance |
| Hosting | **Local for the demo** (uvicorn + vite); optionally Azure App Service | "It's just a web app" |

**Component count (MVP sanity check):** 1 backend, 1 React SPA, 2 external services (Graph, OpenAI), 1 identity provider (Entra).

---

## Project structure

```
msClick/
  docs/                        # product_idea.md, technical_plan.md, setup.md
  docs/solutions/              # documented solutions to past problems (bugs, best practices), by category with YAML frontmatter (module, tags, problem_type)
  msclick-backend/
    app.py                     # FastAPI app — mounts /api/* REST endpoints
    engine/
      extract.py               # OpenAI: email -> commitment JSON (or "none")
      tier.py                  # deadline + stakes -> P0..P3
      draft.py                 # commitment -> follow-up draft
      graph_client.py          # Graph: list_sent, check_thread, send_reply, send_nudge
    store.py                   # in-memory store: dict[str, Commitment]
    models.py                  # Commitment dataclass / pydantic model
    config.py                  # env vars
    requirements.txt
    .env                       # NEVER commit
  msclick-tab/                 # Vite + React + Fluent UI SPA
    .env.local                 # NEVER commit
```

There is **no `agent.py`** — there is no bot.

---

## The Commitment Engine

Each step is a pure function. Verify the engine in the console **before** touching UI.

1. **Fetch** (`graph_client.list_sent`) — GET `/me/messages` (Sent Items), last `SENT_MAIL_LOOKBACK_DAYS` days, capped at `SENT_MAIL_MAX_MESSAGES`. Pull `subject`, `bodyPreview`/`body`, `toRecipients`, `sentDateTime`, `conversationId`.
2. **Extract** (`engine/extract.py`) — one OpenAI call per email, strict JSON-only system prompt: `{is_commitment, what, recipient, due_date_iso_or_null, stakes: high|normal}` or `{is_commitment: false}`. Parse defensively (strip code fences, `try/except`). Discard non-commitments.
3. **Check + tier** (`engine/tier.py`) — for each commitment, scan its `conversationId` for a later user message (follow-up already sent → mark `done`). Tier open ones:
   - **P0** — due today or overdue, no follow-up
   - **P1** — due within 7 days, no follow-up
   - **P2** — due later / open-ended but high-stakes recipient
   - **P3** — no deadline, normal stakes
   Tiers are engine defaults; the user overrides by dragging (UI patches `tier`).
4. **Draft on demand** (`engine/draft.py`) — when a card opens, one OpenAI call generates an editable follow-up in the user's voice. Never auto-send.
5. **Send** (`graph_client.send_reply`) — on approval, POST `/me/sendMail` (reply on the original `conversationId`). Move record to `done`.
6. **Nudge** (`graph_client.send_nudge`) — count P0/P1 commitments and `sendMail` a summary email to the user themselves.

**Caching is mandatory for demo snappiness:** run fetch+extract+tier once per session (or on a timer) and store in `store.py`. Do not re-hit OpenAI on every tab refresh.

---

## API surface

- `GET /api/commitments` — returns cached/computed board (expects `Authorization: Bearer <graph-token>`).
- `POST /api/commitments/{id}/tier` — user re-prioritize (drag).
- `POST /api/commitments/{id}/draft` — generate draft on demand.
- `POST /api/commitments/{id}/send` — approve + send via Graph.
- `POST /api/run-nudge` — count P0/P1 and send the proactive email nudge.
- `GET /healthz` — liveness.

---

## Data model (MVP)

```python
@dataclass
class Commitment:
    id: str                 # hash of conversationId + index
    what: str               # "send the Q3 deck"
    recipient: str          # display name / email
    conversation_id: str    # Graph conversationId — for reply + dedupe
    source_subject: str
    source_snippet: str     # short quote of the promise
    sent_at: datetime
    due_date: date | None
    stakes: str             # "high" | "normal"
    tier: str               # "P0".."P3" (engine default, user-overridable)
    status: str             # "open" | "done"
    draft: str | None       # generated on demand
```

Store: `dict[str, Commitment]` in memory. Swap to a JSON file or Cosmos only as a stretch goal.

---

## Auth flow

```
SPA (browser) --MSAL.js PKCE sign-in, scopes: Mail.Read Mail.Send User.Read offline_access-->
  Entra issues a delegated Graph access token (audience = Microsoft Graph)
SPA --> Bearer token to backend API
Backend uses the token directly for Graph calls (no token exchange) + calls OpenAI with server-side key
```

- Authority: `https://login.microsoftonline.com/common` (personal and work/school accounts).
- No token exchange, no admin consent, no client secret — the token is already Graph-scoped, so the backend uses it as-is.
- The fiddly bits that remain: register the Entra app as a **SPA / public client** with the correct **redirect URI**, and request the Graph scopes (not just the default `User.Read`) in the MSAL token request.
- Mailbox must be `@outlook.com` / `@hotmail.com` or a work/school account. A Microsoft account created from a Gmail address has no Outlook mailbox and cannot be mined.

---

## Environment variables

**Backend** `msclick-backend/.env` — never commit. The backend holds **no Entra secret**.
```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o
SENT_MAIL_LOOKBACK_DAYS=7
SENT_MAIL_MAX_MESSAGES=50
```

**Frontend** `msclick-tab/.env.local` — never commit. Vite exposes only `VITE_*` to the browser; no secrets here.
```bash
VITE_AAD_CLIENT_ID=            # Application (client) ID from Entra registration
VITE_AAD_AUTHORITY=https://login.microsoftonline.com/common
VITE_GRAPH_SCOPES=Mail.Read Mail.Send User.Read offline_access
VITE_API_BASE_URL=http://localhost:8000
```

---

## Run / build commands

**Backend (WSL — Python must run in WSL Ubuntu, never Windows PowerShell):**
```powershell
# From PowerShell, drive WSL:
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'source .venv/bin/activate && uvicorn app:app --reload --port 8000'
```

**Frontend (Windows, Node/npm stay on Windows):**
```powershell
cd D:\STUFF\Projects\msClick\msclick-tab
npm run dev      # starts Vite dev server at http://localhost:5173
npm run build    # production build
```

**Install (first time):**
```powershell
# Backend — in WSL:
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'uv venv && uv pip install -r requirements.txt'
# Frontend — on Windows:
cd D:\STUFF\Projects\msClick\msclick-tab && npm install
```

---

## Build sequence & verification gates

Build in this order. Prove each gate before advancing.

- **Phase 0 — Foundations:** `@outlook.com` mailbox seeded with ~5 commitment emails; Entra SPA app registered (client ID in hand); minimal MSAL.js page signs in and prints a Graph token — auth de-risked.
- **Phase 1 — Spine, no UI:** `list_sent` returns real mail → `extract.py` produces commitment JSON → `tier.py` assigns P0–P3, printed to console. **Verify the brain before any UI.**
- **Phase 2 — Dashboard:** React + Fluent UI; MSAL sign-in end-to-end → Graph token → backend; `GET /api/commitments` renders Kanban; drag-to-tier + filtering; card detail → draft → send. *(Five demo beats now possible.)*
- **Phase 3 — Proactive + polish:** `POST /api/run-nudge` sends the P0/P1 email; caching; empty/loading/error states.
- **Phase 4 — Demo hardening:** rehearse the five beats; pre-seed P0 cards; record a fallback. (Optional: deploy to Azure App Service.)

**Cut-line:** if Phase 3 is at risk, ship Phases 0–2. A working Kanban that mines real sent mail and sends a real follow-up nails 4 of 5 demo beats.

---

## MVP scope discipline

**In scope:** sign in with Microsoft (MSAL PKCE); read sent mail (last ~7 days, capped); one OpenAI pass per email for extraction + one per draft; in-memory store; Kanban with P0–P3 + drag + filter; one-click approve-and-send; proactive email nudge for P0/P1.

**Explicitly OUT — do not build:**
- No chat-platform surface or bot of any kind — the standalone web app is the entire v1 surface, and the proactive nudge is an email. (The original chat-platform design was dropped; see `product_idea.md` §9. Re-wrapping is a post-MVP stretch, §8.)
- No server-side identity broker or token exchange — the backend uses the delegated Graph token the SPA sends, unchanged.
- No persistent database — in-memory / JSON is enough to demo.
- No multi-agent orchestration — one reasoning loop.
- No calendar / Planner / To Do, and no `Calendars.ReadWrite` — sent mail is the whole story; extra scopes dilute the demo.
- No fine-tuning / local models — straight OpenAI API calls.
- No preference learning, analytics dashboard, or settings sprawl.

---

## Demo definition of done

Five beats judges watch live:
1. Open msClick in a browser, sign in with Microsoft. Kanban populates with real commitments mined from actual sent mail, sorted into P0–P3 columns.
2. Drag a card P2→P0 — board reorders instantly.
3. Click a P0 card — shows original promise, deadline, and AI-drafted follow-up.
4. Hit **Send** — card moves to Done, mail goes out via Graph from the presenter's mailbox.
5. Cut to the presenter's **inbox**: msClick had already emailed *"2 P0 commitments expiring today."*

---

## Conventions & gotchas

- **Python in WSL only.** Run all Python and venv work inside WSL (Ubuntu). The backend venv is a Linux venv at `msclick-backend/.venv` (`.venv/bin/`, Python 3.12 + `uv`). Drive it from Windows tooling via `wsl -d Ubuntu --cd <linux-path> -e bash -lic '...'`. The "Bash" tool is Git Bash/MSYS and mangles `/mnt` paths — use the PowerShell tool to invoke `wsl`.
- **Node/npm stay on Windows.** Do not run `npm` inside WSL.
- **Idempotent IDs.** `Commitment.id` is derived from `conversationId` so re-running the engine dedupes rather than duplicating cards.
- **MCP servers.** Microsoft Learn MCP (`https://learn.microsoft.com/api/mcp`, no auth) is HIGHEST PRIORITY for grounding Graph/MSAL code. Azure MCP (`npx -y @azure/mcp@latest server start`) acts under your `az login` RBAC — review before approving destructive ops.
- **Backend is plain FastAPI + engine modules.** No bot endpoint, no `agent.py` — the standalone web app is the whole surface (see "What we're building").
