# msClick — Redesign + Bug-Fix Plan

> **Status:** approved to build. **Basis:** stay on **Vite + React** (no Next.js), rebuild the UI to match `target_frontend_in_nextjs.png`, fix the five reported issues, and add a real in-app **Add to calendar** via Graph. Supersedes `frontend_refactor_plan.md`.
>
> **Design source of truth:** `design/msclick-board.pen` (Pencil) — a pixel replica of the reference, from which the React dark-theme tokens are derived.

---

## 1. Context

The current SPA (Vite + React 19 + Fluent UI 9 + MSAL) works end-to-end against the FastAPI backend, but the user reported five problems from the live app at `localhost:5173`:

1. **Dated look + not full-screen.** A leftover Vite template style centers the app in a ~4:3 box instead of filling the viewport. The whole aesthetic needs to move to the dark, full-bleed reference design.
2. **Every commitment lands in P1 ("This Week")** regardless of urgency — a tiering bug.
3. **The "stakes" label shows "Normal" on every card** in the detail view — looks broken/identical across all cards.
4. **Card detail jumps straight into a draft editor.** Desired: a two-step flow — first show the *original promise* with two choices (**Add to calendar**, **Reply**); the draft appears only after choosing **Reply**.
5. **The draft textarea looks old and frequently can't be typed into** — editing is effectively broken.

Plus four standing instructions from the user:
- The persistent profiled **Playwright MCP** is configured — use it to view/test the live site in real time rather than writing throwaway test scripts.
- **Graph send rights are granted** — send test emails to **`rohan.atwork@outlook.com`** (self) to exercise the engine end-to-end.
- **Use subagents** generously (per `AGENTS.md` Subagent Spawning Law).
- (Originally "migrate to Next.js" — **withdrawn**, see Decision log.)

**Goal:** a slick dark board matching the reference, all five issues fixed, a real Outlook/Teams calendar event created on demand, verified live via Playwright + real test emails.

---

## 2. Decision log

| Decision | Choice | Rationale |
| --- | --- | --- |
| **Framework** | **Stay on Vite** (Next.js scrapped) | The app must be client-rendered anyway — the Graph PKCE token lives only in the browser, so Next's SSR/server-fetch features would go unused. The target design is pure layout/CSS; identical work under Vite. Migration would only add SSR-boundary friction (MSAL needs `window`; Griffel SSR setup) for zero visual/functional payoff. |
| **Add to calendar** | **Real Graph event** (`POST /me/events`) | User chose a true in-app create over an Outlook deep-link. Requires adding the **`Calendars.ReadWrite`** delegated scope and a one-time re-consent at next sign-in. Creates a real calendar entry that also surfaces in the Teams calendar. |
| **Design SoT** | Pencil `.pen` at `design/msclick-board.pen` | A faithful replica of the reference gives exact tokens (colors/spacing/type) to port into the React theme. |
| **Store/persistence** | Keep in-memory `store.py` | Out of scope to add a DB; MVP. |
| **Auth flow** | Unchanged (PKCE public client, delegated token passed straight to backend) | Only the scope *set* expands. No token exchange, no client secret. |

**Non-negotiables still in force (AGENTS.md / CLAUDE.md):** ground all Graph/MSAL code in the **Microsoft Learn MCP** before writing it; secrets stay server-side; defensive LLM JSON parsing; commits only — **no pushes**; review agents (code-quality + secret-scan) before any commit; do not add Claude as co-author.

---

## 3. Architecture (unchanged shape)

```
Browser (React SPA + MSAL.js PKCE)
  → delegated Graph token (now incl. Calendars.ReadWrite)
  → FastAPI backend (Bearer token used as-is for Graph; OpenAI key server-side)
    → Microsoft Graph (sent mail, send reply, send nudge, create event)
    → OpenAI (extract commitments, generate drafts)
  → in-memory store.py (dict[id → Commitment], cached per session)
```

Frontend modules to keep/port: `auth/msalConfig.ts`, `auth/useGraphToken.ts`, `api/client.ts`, `utils/date.ts`. Backend engine stays modular (`extract.py`, `tier.py`, `draft.py`, `graph_client.py`).

---

## 4. Deliverable 1 — Dark redesign (match `target_frontend_in_nextjs.png`)

### 4.1 Visual language (from the `.pen` replica)
- **Canvas:** near-black `#080808`, full-bleed `100vw × 100vh`. Faint grid texture; **thin `#222` vertical lines** divide columns; thin horizontal rules under the header row and above the status bar.
- **Accent:** vivid orange-red `#FF3D00` — used for column counts, the headline metric, the **left accent bar** on urgent cards, and the "● LIVE" dot.
- **Text:** primary `#FFFFFF`, muted `#8A8A8A`, dim/done `#5A5A5A`. Uppercase labels carry letter-spacing; IDs/version use a monospace feel.

### 4.2 Map the sprint-board content → msClick domain (keep P0–P3 semantics)
- **Columns (4):** `P0 "OVERDUE · TODAY"`, `P1 "THIS WEEK"`, `P2 "HIGH STAKES"`, `P3 "BACKLOG"`, each with a **large orange count** = number of cards in it.
- **Top metrics strip:** replace "Active Sprint / Velocity / Efficiency" with real stats — e.g. **"msClick" (app name)**, **Open** (total open commitments), **Due now** (P0 count, orange). Top-right white pill = **"Refresh"** (primary action). User name + Sign out live in this strip too.
- **Bottom status bar:** real state — **"CONNECTION: STABLE"**, **"SYNC: <relative last-refresh>"**, **"● LIVE"**, **version** string.
- **Card:** ticket-ID line = a short id or recipient handle; **title** = `commitment.what`; **tag chip** = recipient (or stakes); **avatar** = recipient initials; **orange left accent bar** on P0/overdue cards. Drag-to-re-tier (native HTML5 DnD) is preserved.

### 4.3 Full-screen fix (issue #1)
Remove the leftover Vite template CSS that constrains width (`width` / `max-width` / `margin: 0 auto` rules) in `App.css` and `index.css`; give the root a full-bleed dark shell (`width:100vw; height:100vh; overflow:hidden` with internal scroll per column).

### 4.4 Theme approach
Switch `FluentProvider` `webLightTheme → webDarkTheme` in `main.tsx`/`App.tsx`, then layer the custom dark tokens over it via Griffel `makeStyles`. Keep Fluent components where convenient; restyle to the spec.

### 4.5 Files
`msclick-tab/src/App.tsx`, `App.css`, `index.css`, `main.tsx`, `components/Board.tsx`, `components/CommitmentCard.tsx`, `components/FilterBar.tsx`, plus small new components: a **TopMetricsStrip** and a **StatusBar**. Tokens come from `design/msclick-board.pen`.

---

## 5. Deliverable 2 — Tier bug: everything dumps into P1 (issue #2)

### 5.1 Root causes (confirm both with seeded data)
1. **Tier freeze on re-run.** `store.upsert()` copies the previous `tier` every refresh, so the engine can never re-tier after the first run. `models.py` already carries a `tier_overridden: bool` flag — wire `upsert()` to **preserve tier only when `tier_overridden` is true** (the user dragged it); otherwise let `assign_tier()` recompute. *File:* `msclick-backend/store.py`.
2. **Over-eager due-date extraction.** `extract.py` may resolve vague relative phrases ("Friday", "next week", "soon") into a date inside the next 7 days, so `assign_tier()` files everything under P1. *Fix:* tighten the extraction prompt so `due_date_iso` is set **only when a concrete date/day is explicitly stated**, else `null` (→ P3, or P2 if high stakes). Re-check `tier.py` thresholds and `date.today()` usage for timezone sanity. *Files:* `engine/extract.py`, `engine/tier.py`.

### 5.2 Verify
Seed four sent emails to `rohan.atwork@outlook.com`: (a) overdue, (b) due today, (c) due in ~5 days, (d) no deadline. Refresh → expect **P0 / P0 / P1 / P3**. Refresh **again** → tiers must **not** re-flatten to P1. Drag one card → its override must persist across the next refresh.

---

## 6. Deliverable 3 — Stakes label always "Normal" (issue #3)

In `extract.py`, `stakes` defaults to `"normal"` for anything not exactly `"high"`, and the prompt's high-stakes criteria are too conservative, so nearly every email comes back normal. *Fix:* sharpen the prompt's definition of high stakes (client/customer/executive/legal/deadline-critical recipients or explicit urgency) and confirm the value actually varies per email. The card/detail badge already reads `commitment.stakes` correctly — the defect is upstream in extraction, not rendering. *Files:* `engine/extract.py`; verify rendering in `CommitmentCard.tsx` and the new `CardDetail`.

**Verify:** include ≥1 clearly high-stakes email in the seed set; confirm its badge differs from the normal ones in the live UI.

---

## 7. Deliverable 4 — Two-step card detail + real calendar event (issue #4)

### 7.1 Two-step flow (redesigned dark `CardDetail`)
- **Step 1 (on open):** subject, recipient, **tier + stakes badges**, the **original promise** snippet, and two buttons: **"Add to calendar"** and **"Reply"**.
- **Add to calendar →** calls a new backend endpoint (below) to create a real Graph event; show success/error inline (toast or status text). Pre-fill: title `Follow up: <what>`, start = `due_date` (default to tomorrow 9am if null), reminder on, body = the promise snippet.
- **Reply →** reveals **Step 2**: the editable draft area, loading the draft on demand from `POST /api/commitments/{id}/draft`, with **Send** and **Back** buttons.

### 7.2 Backend: create calendar event (ground in MS Learn MCP first)
- **New Graph method** `graph_client.create_event(token, subject, start_dt, end_dt, body, timezone)` → `POST https://graph.microsoft.com/v1.0/me/events` with body roughly:
  ```json
  {
    "subject": "Follow up: <what>",
    "body": { "contentType": "text", "content": "<snippet>" },
    "start": { "dateTime": "<ISO local>", "timeZone": "<IANA/Windows tz>" },
    "end":   { "dateTime": "<ISO local +30m>", "timeZone": "<tz>" },
    "isReminderOn": true,
    "reminderMinutesBeforeStart": 30
  }
  ```
  **Verify exact field names + timeZone format via Microsoft Learn MCP** (`microsoft_docs_search`/`fetch` on "create event" / "user: post events") before coding — do not guess.
- **New endpoint** `POST /api/commitments/{id}/calendar` in `app.py` — takes the bearer token, builds the event from the stored commitment, returns `{ "created": true, "web_link": <event webLink> }`. Defensive error handling if Graph rejects (e.g. missing consent).
- *Files:* `engine/graph_client.py`, `app.py` (+ tiny model/response shape).

### 7.3 Scope + consent change
- Add **`Calendars.ReadWrite`** to the delegated scope set:
  - Frontend default in `auth/msalConfig.ts` and the `VITE_GRAPH_SCOPES` env example.
  - The **Entra app registration** must include the new delegated permission; the user will be prompted to **re-consent** on the next sign-in (MSAL surfaces the consent automatically). Document this in `setup.md`.
- *Files:* `auth/msalConfig.ts`, `.env.local.example`, `docs/setup.md`.

### 7.4 Frontend wiring
- `api/client.ts`: add `createCalendarEvent(token, id)` calling the new endpoint.
- `CardDetail.tsx`: the two-step UI + the two action handlers.

### 7.5 Verify
Open a card → **Add to calendar** → confirm a real event appears in the `rohan.atwork@outlook.com` Outlook/Teams calendar with correct title/time/reminder. Open another card → **Reply** → draft loads and is editable.

---

## 8. Deliverable 5 — Draft textarea reliably editable + restyled (issue #5)

The current Fluent `Textarea` is hard to type into — likely it stays behind the loading spinner, or the controlled binding stalls when the draft fetch hangs (no timeout/error path, so the spinner never clears). *Fix:* ensure the textarea always renders once Step 2 is reached; use a plainly controlled, verified-editable input (a styled native `<textarea>` if Fluent's keeps misbehaving); restyle to the dark theme; show a clear, dismissible error if the draft fetch fails instead of an indefinite spinner; let the user edit immediately even while a draft is still generating (editable empty box + "generating…" hint). *File:* `CardDetail.tsx`.

**Verify:** open a card → Reply → type and edit freely → Send. Every keystroke must register.

---

## 9. Auth / env / scope summary

| Item | Before | After |
| --- | --- | --- |
| Delegated scopes | `Mail.Read Mail.Send User.Read offline_access` | **+ `Calendars.ReadWrite`** |
| `VITE_GRAPH_SCOPES` | as above | add `Calendars.ReadWrite` |
| Entra app reg | Mail + User scopes | add Calendars.ReadWrite delegated perm (re-consent on next sign-in) |
| Backend CORS | `localhost:5173` | unchanged (frontend stays on 5173) |
| Theme | `webLightTheme` | `webDarkTheme` + custom dark tokens |

---

## 10. Testing strategy

- **Live browser:** drive `localhost:5173` with the **persistent profiled Playwright MCP** (sign-in cached in the profile). Screenshot + compare against the reference after each redesign step; reproduce and then confirm each bug fix in the real UI. No throwaway scripts.
- **Real data:** seed scenarios by **sending test emails to `rohan.atwork@outlook.com`** via Graph, then refresh the board to run extract → tier → draft → send → calendar end-to-end.
- **Backend:** run in **WSL** per `CLAUDE.md` (`uvicorn app:app --reload --port 8000`). Frontend on **Windows** (`npm run dev`).
- **Regression checklist:** sign-in, refresh, drag-to-re-tier (persists), draft edit + send, send nudge, add-to-calendar all functional after the redesign.

---

## 11. Execution plan & subagent allocation

Order (verify the engine before touching UI, per project convention):

1. **Design** (in progress) — Opus Pencil agent builds `design/msclick-board.pen`. Yields the exact tokens for the React theme.
2. **Backend fixes** — one **Opus** subagent for the reasoning-heavy work: tier freeze (`store.py`), extraction prompt for due-dates + stakes (`extract.py`), tier thresholds (`tier.py`). Verify the engine in isolation where possible.
3. **Backend calendar** — **ground `POST /me/events` in Microsoft Learn MCP**, then add `graph_client.create_event` + the `/calendar` endpoint. (Can be the same backend agent or a focused one.)
4. **Frontend redesign** — **Sonnet** subagent(s) for the mechanical dark restyle of the shell/board/cards/filter bar + new metrics strip & status bar, using the `.pen` tokens.
5. **Card-detail flow + textarea** — the two-step `CardDetail`, calendar wiring, editable draft fix.
6. **Scope/env** — add `Calendars.ReadWrite`; update `setup.md`.
7. **End-to-end verification** — Playwright + seeded test emails.
8. **Pre-commit review** — spawn code-quality + secret-scan review agents; then **commit only (no push)**, no Claude co-author.

---

## 12. Risks & mitigations

- **Graph `POST /me/events` field/timezone mismatch** → ground in MS Learn MCP; test against the real mailbox; handle 4xx (esp. missing-consent) gracefully.
- **Re-consent friction** (new scope) → MSAL prompts automatically; document in `setup.md`; if silent token lacks the scope, `acquireTokenRedirect` re-consents.
- **Tier fix could surprise existing dragged cards** → `tier_overridden` preserves user intent; verify drag persistence explicitly.
- **Fluent dark theme vs custom tokens clashing** → prefer `makeStyles` overrides scoped to our components; keep the FluentProvider dark base for built-in widgets.
- **Redesign regressions** → Playwright regression checklist (§10) before commit.

---

## 13. Files touched (summary)

**Frontend** — `src/App.tsx`, `App.css`, `index.css`, `main.tsx`, `components/Board.tsx`, `CommitmentCard.tsx`, `CardDetail.tsx`, `FilterBar.tsx`, new `TopMetricsStrip` + `StatusBar`, `auth/msalConfig.ts`, `api/client.ts`, `utils/date.ts` (helpers), `.env.local.example`.

**Backend** — `engine/extract.py`, `engine/tier.py`, `store.py`, `engine/graph_client.py`, `app.py`.

**Docs/design** — `docs/setup.md` (new scope), `design/msclick-board.pen` (new, source of truth), this plan.
