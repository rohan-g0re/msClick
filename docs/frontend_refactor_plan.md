# Frontend refactor — plan of execution

> Working plan for the msClick dashboard redesign. This is a transient planning doc, **not** a principle doc — `AGENTS.md` / `CLAUDE.md` stay principle-only and do not carry this content. Delete or archive this file once the refactor ships.

## Guiding rule

**Do not rebuild the SPA from scratch.** Two phases, in order:

1. **Recalibrate** the existing code so the Microsoft plumbing (MSAL sign-in, Graph token, backend API contracts) keeps working — fix only what is genuinely broken/stale, grounding any Microsoft package/method change in the Microsoft Learn MCP first.
2. **Refactor** the complete frontend design on top of that intact plumbing.

**Preserve as-is (touch only to recalibrate):** `auth/msalConfig.ts`, `auth/useGraphToken.ts`, `App.tsx` MSAL wiring, `api/client.ts` contracts.

## Locked decisions

- **Visual direction:** full-bleed **dark** board, reference-style (slick dark surface, accent color, large per-column counts), Trello-style card interactions.
- **"Add to calendar":** **Outlook deep link** (`outlook.office.com/.../calendar/.../deeplink/compose?...`) opened in a new tab — **no new Graph scope, no re-consent.** Stays within the delegated-scopes non-negotiable.
- **Deployment posture:** backend on **Azure** (long-running FastAPI → in-memory store survives), frontend on **Vercel** (static SPA). Keep `VITE_API_BASE_URL` env-driven and CORS origins configurable; no serverless persistence rewrite needed.

---

## Bucket 1 — Recalibration & bug fixes (surgical, keep MS utilities intact)

These unblock the demo without a rebuild. None of them touch MSAL/Graph wiring.

1. **Tiering freeze bug (everything lands in P1).** Root cause: `store.upsert()` (`store.py:18`) copies the *existing* tier onto every re-run, so it can never re-tier — it can't tell the engine default from a user drag. A card first seen as P1 stays P1 even after its deadline passes.
   - Fix: track whether the tier was user-overridden (e.g. a `tier_overridden: bool` on `Commitment`, set `True` only in the `POST /tier` endpoint). In `upsert`, preserve the tier **only** when `existing.tier_overridden`; otherwise recompute from `assign_tier`.
   - Also verify the **timezone** of `assign_tier`'s `date.today()` vs. the user's local date (WSL UTC can be a day off, flipping P0↔P1).

2. **Card detail labels look identical on every card.** Mostly a symptom of #1 (frozen tier) — fixing the tier freeze fixes the tier badge. The "Normal" stakes badge is genuinely "normal" for most casual test mail; leave the extraction prompt as-is for now.

3. **Full-screen / "4:3" layout.** Root cause: leftover Vite starter CSS in `index.css` — `#root { width: 1126px; margin: 0 auto; border-inline: 1px solid ... }`. Replace with a full-bleed root (`width: 100%`, no centering border).

4. **Draft textarea "won't let me type" + looks old.** The current Fluent `Textarea` in `CardDetail.tsx`. Make editing reliable and restyle. (Folded into Bucket 2's card-detail rebuild, but the editability fix is non-negotiable regardless of styling.)

---

## Bucket 2 — Full frontend refactor (the redesign)

Built on top of the recalibrated, still-working plumbing.

1. **Theme:** switch `FluentProvider` to `webDarkTheme` (`main.tsx`, `App.tsx`); add a full-bleed dark app shell. Restyle the top bar.

2. **Board (`Board.tsx`):** full-width dark columns, uppercase column headers with large count numbers, accent top-border per card, reference-style spacing. Keep existing drag-to-tier and filtering behavior.

3. **Card (`CommitmentCard.tsx`):** dark restyle, tier accent, cleaner meta row.

4. **Card detail — new two-step flow (`CardDetail.tsx`), the biggest change:**
   - **Step 1 (on open):** show subject, recipient, tier/stakes badges, the **Original promise** snippet, and **two actions**: `Add to calendar` and `Reply`.
   - `Add to calendar` → build an Outlook deep-link URL (subject = `Follow up: <what>`, start = `due_date` if present, body = snippet) and `window.open` it. No backend, no new scope.
   - `Reply` → *then* reveal the draft editor (load draft on demand, fully editable, Send / Back). The draft is not shown until Reply is clicked.

5. **FilterBar (`FilterBar.tsx`):** dark restyle.

---

## Out of scope (unchanged non-negotiables)

- No new Graph scopes (calendar via deep link only — no `Calendars.ReadWrite`).
- No change to auth flow, token handling, or the backend API surface (beyond the `tier_overridden` field).
- No persistent DB (in-memory store stays; Azure long-running host keeps it alive).

## Verification

- Tiering: seed an overdue + a due-today + a due-next-week + a no-deadline commitment → confirm they land in P0/P0/P1/P3 respectively, and that a re-run/refresh does **not** re-flatten them into P1.
- Drag a card across columns → confirm the override sticks across a refresh.
- Card open → two buttons; `Add to calendar` opens a pre-filled Outlook event; `Reply` reveals an editable draft that sends via Graph.
- Full-bleed dark layout fills the viewport at multiple widths.
- Sign-in, refresh, send, and nudge still work end-to-end (MS plumbing not regressed).
- Drive the live app via the `agent-browser` skill against `localhost:5173` to confirm visually.
