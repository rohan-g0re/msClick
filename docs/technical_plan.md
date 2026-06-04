# msClick — Technical Implementation

> Companion to `product_idea.md`. This document is the build blueprint: architecture, the platform setup (Entra, Graph), the backend pipeline, the web dashboard, and the data model. Scope is **MVP** throughout — every choice favors the shortest path to the five demo beats in Product Idea §7.
>
> **Architecture note:** msClick is a **standalone web app** (see Product Idea §9). There is **no** Microsoft Teams, Agents SDK, Azure Bot Service, Teams SSO, or On-Behalf-Of flow. Auth is plain Entra/MSAL; the proactive nudge is an email.

---

## 1. Architecture at a glance

One web frontend, one backend, two external dependencies (Microsoft Graph, OpenAI). Entra issues the user's Graph token.

```mermaid
flowchart TD
    subgraph Browser["User's browser"]
        SPA["Web app: React Kanban dashboard\n(MSAL.js sign-in)"]
    end

    subgraph Server["Backend (local or Azure App Service)"]
        API["Backend API (Python)\nFastAPI"]
        Engine["Commitment Engine\n(extraction + tiering + drafting)"]
    end

    Entra["Microsoft Entra ID\n(OAuth / MSAL)"]
    Graph["Microsoft Graph\n(sent mail read + sendMail)"]
    OpenAI["OpenAI API\n(reasoning)"]

    SPA -- "1. sign in (PKCE)" --> Entra
    Entra -- "2. delegated Graph token" --> SPA
    SPA -- "3. REST calls + Graph token (Bearer)" --> API
    API --> Engine
    Engine -- "read sent mail / send reply / send nudge" --> Graph
    Engine -- "extract + draft" --> OpenAI
    Graph -- "user-scoped data" --> Entra
```

**Read this as:** the SPA signs the user in directly with MSAL.js (PKCE — no client secret in the browser) and receives a **delegated Graph access token**. It passes that token as a Bearer header to our backend. The backend uses the token **as-is** for Graph calls (no token exchange needed — it's already Graph-scoped) and calls OpenAI with the server-side key. The browser never sees the OpenAI key.

> **Why pass the Graph token to the backend instead of calling Graph from the browser?** So the OpenAI key stays server-side and the extraction/tiering logic lives in one place. The SPA only ever talks to **our** backend (plus Entra for sign-in).

## 2. The stack (and the reasoning for each pick)

| Layer | Choice | Why this and not the alternative |
|---|---|---|
| Backend language | **Python 3.11+** | Best ecosystem for the OpenAI calls and JSON wrangling; no compile step. **Runs in WSL (Ubuntu)** per project rule, not Windows Python. |
| Web framework | **FastAPI** + `uvicorn[standard]` | Light, async; serves the REST API the dashboard calls, and can serve the built web bundle. |
| Orchestration | **Plain Python + direct OpenAI calls** | For an MVP we do NOT need Semantic Kernel / LangChain. |
| Reasoning model | **OpenAI API** (e.g. `gpt-4o` / current default) | Cloud inference; the laptop only makes HTTP calls. |
| Graph access | **Raw REST via `httpx`** (or `msgraph-sdk`) | With a delegated token already in hand, a couple of HTTPS calls (`/me/messages`, `/me/sendMail`) is the shortest path. The SDK is fine too. |
| Auth | **Entra ID + MSAL** — MSAL.js in the SPA (PKCE, public client) for sign-in; the backend simply consumes the delegated Graph token | Standard, supported, gives user-scoped Graph access with **no admin, no organization tenant**. |
| Frontend | **React + Vite + Fluent UI** + `@azure/msal-browser` (+ `@azure/msal-react`) | Full control over the Kanban; MSAL.js handles the OAuth/PKCE dance in the browser. |
| Hosting | **Local for the demo**, optionally **Azure App Service** | "It's just a web app." Local `uvicorn` + `vite` is enough to demo; App Service is a stretch. |

**Component count check (MVP sanity):** 1 backend app, 1 React web app, 2 external services (Graph, OpenAI), 1 identity provider (Entra). Resist adding a database, a second model, Teams, or a bot.

> **What we removed from the original Teams design:** the Microsoft 365 Agents SDK, Azure Bot Service, the Teams manifest/sideloading, Teams SSO `getAuthToken`, and the On-Behalf-Of token exchange. None of them are needed for a web app.

---

## 3. Platform setup — what to do, where (the checklist)

Far less than the Teams version. No tenant, no admin consent, no Bot resource.

### 3.1 A mailbox with sent mail (prerequisite — do this first)
- You need a Microsoft account **with a real mailbox** to mine. A Microsoft account created from a Gmail/other address has **no Outlook mailbox** — so use an **`@outlook.com`** (or `@hotmail.com`) account, or any work/school account you can sign into.
- **Seed realistic sent mail** with commitments ("I'll send the deck Friday," "I'll follow up on pricing next week," "I'll loop in legal by Tuesday," etc.) so the board isn't empty.

### 3.2 Microsoft Entra ID — one app registration
You register this in **your own** Entra directory (the free "Default Directory" you get with a free Azure account). You are the admin of that directory, so there is no gatekeeping.
- **App registration**, supported account types: **"Accounts in any organizational directory and personal Microsoft accounts"** (so personal `@outlook.com` can sign in).
- **Platform: Single-page application (SPA)** with a **redirect URI** of `http://localhost:5173` (Vite dev) — add your deployed URL later if you host it.
- **Public client / PKCE** — **no client secret** (the SPA can't keep one).
- **API permissions (delegated, Microsoft Graph):** `Mail.Read`, `Mail.Send`, `User.Read`, `offline_access`. For personal accounts these are **user-consentable** — you click "Accept" on first sign-in; **no admin consent required**.
  - *Rationale:* delegated = act as the signed-in user, so we only ever touch your own mail.

### 3.3 Hosting (optional for MVP)
- For the demo, run the backend with `uvicorn` and the frontend with `vite` locally.
- If you want it online: **Azure App Service** (Linux, Python) for the backend; serve the built web bundle from it or any static host. Add the deployed origin to the Entra app's redirect URIs.

### 3.4 The wiring summary (so nothing is mysterious)
```
Entra app  ──── signs the user in (MSAL.js, PKCE) and issues a delegated Graph token
Backend    ──── takes that token (Bearer), calls Graph as the user, calls OpenAI (server-side key)
mailbox    ──── the @outlook.com (or work) account whose sent mail msClick mines
```
Get these right and the rest is application code.

---

## 4. The backend (Python / FastAPI)

### 4.1 Suggested project shape
```
msclick-backend/
  app.py                # FastAPI app: the tab REST API (/api/*)
  engine/
    extract.py          # OpenAI: email -> commitment record (or "none")
    tier.py             # deadline + stakes -> P0..P3
    draft.py            # commitment -> follow-up draft
    graph_client.py     # Graph: list sent mail, check thread, sendMail, send nudge
  store.py              # in-memory commitment store (dict keyed by id)
  models.py             # Commitment dataclass / pydantic model
  config.py             # env vars
  requirements.txt
```
*(The Teams `agent.py` from the original plan is gone — there is no bot.)*

### 4.2 The Commitment Engine — the actual logic
This is where the product's intelligence lives. Each step is a pure function:

1. **Fetch** (`graph_client.list_sent`): GET Sent-Items messages from the last N days, capped (e.g. 50), using the user's delegated Graph token. Pull `subject`, `bodyPreview`/`body`, `toRecipients`, `sentDateTime`, `conversationId`.

2. **Extract** (`engine/extract.py`): for each message, one OpenAI call with a strict JSON-only system prompt:
   > "Read this email the user sent. If the sender commits to a future action, return JSON `{is_commitment: true, what, recipient, due_date_iso_or_null, stakes: high|normal}`. Otherwise `{is_commitment: false}`. Return only JSON."
   Parse defensively (strip code fences, try/except). Discard non-commitments.

3. **Check + tier** (`engine/tier.py`): for each commitment, check `conversationId` for a later message from the user (a follow-up already sent → mark closed). Then tier the open ones:
   - **P0** — due today or overdue, no follow-up sent
   - **P1** — due within 7 days, no follow-up
   - **P2** — due later / open-ended **but** high-stakes recipient
   - **P3** — no deadline, normal stakes
   Tiers are a default; the user can override by dragging (the UI patches the record's tier).

4. **Draft on demand** (`engine/draft.py`): when the user opens a card, one OpenAI call generates a follow-up email in the user's voice, referencing the original promise. Returned as editable text, never auto-sent.

5. **Send** (`graph_client.send_reply`): on approval, POST `/me/sendMail` (reply on the original `conversationId`). Move the record to "done."

6. **Nudge** (`graph_client.send_nudge`): count P0/P1 commitments and `sendMail` a short summary email to the user themselves ("2 P0 commitments expiring today — open msClick").

> **Caching note:** run fetch+extract+tier once per session (or on a timer) and store results in `store.py`. Do not re-hit OpenAI on every dashboard refresh — it's slow and costs tokens. This also makes the demo snappy.

### 4.3 The REST API (what the dashboard calls)
Every endpoint expects the user's **delegated Graph token** as `Authorization: Bearer <token>`; the backend uses it for Graph and (optionally) calls `/me` to identify the user.
- **`GET /api/commitments`** — returns the cached/just-computed board.
- **`POST /api/commitments/{id}/tier`** — user re-prioritize (drag).
- **`POST /api/commitments/{id}/draft`** — generate a draft on demand.
- **`POST /api/commitments/{id}/send`** — approve + send via Graph.
- **`POST /api/run-nudge`** — send the proactive P0/P1 email (hit manually before the demo, or on a timer).
- **`GET /healthz`** — liveness.

> **Token handling (MVP):** the simplest correct approach is for the backend to *use* the Bearer Graph token directly for Graph calls. Hardening (validating the token signature/audience server-side) is a stretch, not MVP-critical.

---

## 5. The web dashboard (React Kanban)

### 5.1 What it is
A standalone React app (Vite + Fluent UI) opened in a normal browser. It is **just a web app**.

### 5.2 Sign-in + data
- Use **`@azure/msal-browser`** (optionally `@azure/msal-react`) configured with the Entra **client ID** and authority `https://login.microsoftonline.com/common` (so both personal and work accounts work).
- On "Sign in," MSAL runs the PKCE flow and acquires a **delegated Graph token** for scopes `Mail.Read Mail.Send User.Read offline_access`.
- Send that token as a Bearer header to the backend REST API. The backend uses it for Graph; the dashboard itself never calls OpenAI (keeps the key server-side).

### 5.3 UI structure
- **Board** with four columns P0–P3 (or a tiered list on narrow widths).
- **Card** = recipient · the promise · due date · status. Drag between columns → `POST .../tier`.
- **Card detail** (click/expand) = original email snippet + AI draft (editable) + **Send** button → `POST .../send`.
- **Filter bar** = by tier, by recipient, by "has deadline."
- A **"Sign in with Microsoft"** entry state, plus loading + empty states (Fluent has templates).

---

## 6. Data model (MVP)

```python
@dataclass
class Commitment:
    id: str                 # hash of conversationId + index
    what: str               # "send the Q3 deck"
    recipient: str          # display name / email
    conversation_id: str    # Graph conversationId, for reply + dedupe
    source_subject: str
    source_snippet: str     # short quote of the promise
    sent_at: datetime
    due_date: date | None
    stakes: str             # "high" | "normal"
    tier: str               # "P0".."P3"  (engine default, user-overridable)
    status: str             # "open" | "done"
    draft: str | None       # generated on demand
```
Store: a `dict[str, Commitment]` in memory for MVP. (Swap to a JSON file or Cosmos only as a stretch.)

---

## 7. Auth flow (the one genuinely fiddly part — but simpler now)

```
SPA (browser) --MSAL.js sign-in (PKCE, scopes: Mail.Read Mail.Send User.Read)-->
   Entra issues a delegated Graph access token (audience = Microsoft Graph)
SPA --> Bearer token to backend
Backend uses the token directly for Graph calls (Mail.Read / Mail.Send) as the user
```
No On-Behalf-Of exchange, no Teams SSO, no admin consent — the user consents to the delegated scopes themselves on first sign-in. The fiddly bits that remain: registering the Entra app as a **SPA / public client** with the right **redirect URI**, and requesting the Graph scopes (not the default `User.Read` only) in the MSAL token request.

---

## 8. Build sequence (hackathon plan)

Ordered so you always have something demoable, and the riskiest item (auth) is de-risked early.

**Phase 0 — Foundations**
1. Create/choose an `@outlook.com` mailbox; seed sent mail with commitments.
2. Register the Entra app (SPA, personal accounts, delegated Graph scopes).
3. Prove sign-in: a minimal MSAL.js page that logs in and prints a Graph token / `/me`. (Auth de-risked.)

**Phase 1 — The spine, no UI**
4. `graph_client.list_sent` returns real sent mail (using a token pasted from step 3 / Graph Explorer).
5. `extract.py` turns emails into commitment JSON (test on seeded mail).
6. `tier.py` assigns P0–P3. Print the board to console. **This is the product's brain working — verify it before touching UI.**

**Phase 2 — The dashboard**
7. React app + Fluent UI; MSAL sign-in working end-to-end → Graph token → backend.
8. `GET /api/commitments` → render the Kanban.
9. Drag-to-tier, filtering.
10. Card detail → `draft` → `send` via Graph. **Five demo beats now possible.**

**Phase 3 — Proactive + polish**
11. `run-nudge` sends the proactive P0/P1 **email** via Graph.
12. Caching so the demo is instant; empty/loading/error states.

**Phase 4 — Demo hardening**
13. (Optional) Deploy backend to Azure App Service; add the deployed origin to the Entra redirect URIs.
14. Rehearse the five beats; pre-seed so P0 cards exist; have a fallback recording.

**Cut-line reminder:** if Phase 3 is at risk, ship Phases 0–2. A working dashboard that mines real sent mail and sends a real follow-up already nails 4 of 5 demo beats.
