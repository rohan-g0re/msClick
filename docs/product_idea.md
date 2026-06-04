# msClick — Product Idea

> **Working codename:** msClick
> **One-line pitch:** msClick reads the promises you made in your own sent email, tells you which ones you're about to drop, and drafts the follow-up so you can close the loop in one click.
> **Surface:** A **web app** — a "sign in with Microsoft" dashboard (Kanban board) that mines your **sent mail** via Microsoft Graph and sends approved follow-ups straight from your own mailbox.
> **Status:** Finalized hackathon concept (MVP scope). *Originally designed as a Microsoft Teams app; revised to a standalone web app — see §9 for why.*

---

## 1. The problem (stated precisely)

Knowledge workers make dozens of small commitments by email every week — *"I'll send you the deck by Friday,"* *"Let me get back to you on pricing,"* *"I'll loop in legal."* These are scattered across hundreds of outbound messages. There is no system that tracks them, because the commitment lives in **your sent folder**, not in any task manager. The result:

- Promises silently expire. The cost is trust and follow-through, not a missed calendar event.
- The mental load of "what did I say I'd do?" is carried entirely in the user's head.
- Existing tools (To Do, Planner) only track tasks you *explicitly* write down. They never see the implicit promise buried in an email you sent at 11pm.

This is a real, unglamorous, universal gap. It is **not** "summarize my inbox" — that is a read-only, incoming-mail problem that everyone demos. msClick inverts it: it mines **outgoing** mail for obligations and is **action-oriented**, not summary-oriented.

## 2. What msClick actually is

msClick is a web assistant that does three things:

1. **Detects commitments.** It scans the user's sent mail, and for each message asks a model: *did the sender promise to do something? what, to whom, and by when?* It extracts a structured commitment record.
2. **Tracks and tiers them.** It checks whether a follow-up was ever sent on that thread, assigns an urgency tier (P0–P3) from the deadline and the stakes, and keeps the open ones in a board.
3. **Closes the loop.** For any commitment, it generates a ready-to-send follow-up draft. The user approves; msClick sends it via Graph from the user's own mailbox. The commitment moves to "done."

It is deliberately **agentic in the meaningful sense** — it acts, it is proactive, and it owns its own orchestration logic — rather than a thin wrapper that prints a summary.

## 3. Why this is differentiated (and not stale)

The generic "inbox briefer / meeting prep agent" is the single most-demoed Copilot scenario; Microsoft demos it in keynotes. msClick is differentiated on three axes that judges can see in a 3-minute demo:

| Axis | Typical hackathon agent | msClick |
|---|---|---|
| Direction of data | Reads **incoming** mail | Mines **outgoing** mail (unobvious inversion) |
| Behavior | **Summarizes** (read-only) | **Acts** — drafts and sends, with approval |
| Trigger | **Reactive** (waits for a query) | **Proactive** (nudges you first) |

The edge is the *angle plus polish*, not the surface. The product runs on your **real mailbox** through Microsoft Graph — it reads what you actually sent and sends real mail back — so the moment that wins is *"it caught a promise I forgot and drafted the reply."*

## 4. The surface (one workspace + a proactive nudge)

msClick is a single **web dashboard** the user signs into with their Microsoft account:

- **The board (dashboard).** A Kanban / tiered board of all open commitments — the workspace. Filter by tier, drag a card to re-prioritize, click a card to read the AI draft, hit send. This is where the user *manages*.
- **The proactive nudge.** msClick does **not** wait to be asked. Once per cycle it sends the user a short **email** to their own inbox — *"You have 2 P0 commitments expiring today — open msClick to review."* This preserves the product's proactive inversion (it pings you first) without requiring a chat platform. This is the *alarm*; the board is where you do the work.

Mental model: **the email nudge gets your attention; the dashboard is where you close the loop.**

## 5. How we leverage each connected service

Every service earns its place by doing one specific job. Nothing is included for buzzword value.

| Service | What it does for msClick | Why it's necessary |
|---|---|---|
| **Microsoft Graph** | Reads the user's **sent mail** (`/me/messages` filtered to Sent Items); reads thread state to check for follow-ups; **sends** the approved follow-up (`/me/sendMail`); sends the proactive nudge email | This is the entire data substrate. The whole premise — mining outgoing mail and acting on it — only exists because Graph exposes sent mail + send in one API. |
| **OpenAI API** | The reasoning core: (a) classify whether a sent email contains a commitment and extract `{what, to whom, by when}`; (b) generate the follow-up draft | This is the "intelligence." Commitment detection is a language-understanding task, not a keyword match. |
| **Microsoft Entra ID (OAuth / MSAL)** | Signs the user in with their Microsoft account and issues a **delegated Graph token** scoped to *their* mail | Gives user-scoped Graph access with no admin and no organization tenant. We only ever touch the signed-in user's own mailbox. |
| **Azure App Service** *(optional for MVP)* | Hosts the backend API + serves the built web bundle | One simple hosting target; the app also runs locally for the demo. |

**The data flow in one sentence:** the web app signs you in (Entra/MSAL) → gets a Graph token → our backend pulls your sent mail via Graph → OpenAI extracts/tiers commitments → the board is shown → you approve a draft → Graph sends it from your mailbox.

## 6. MVP scope discipline (what we are deliberately NOT building)

Using more services does not solve the problem better. For the hackathon MVP we draw hard lines:

**In scope (the demo-critical spine):**
- Sign in with a Microsoft account (MSAL) and read sent mail via Graph (last ~7 days, capped to a sane number of messages).
- One OpenAI pass per email for commitment extraction; one pass per draft.
- In-memory or lightweight store of commitment records (no database unless time permits).
- The Kanban dashboard with P0–P3 tiers, manual drag-to-reprioritize, filtering.
- One-click approve-and-send via Graph.
- A proactive **email** nudge for P0/P1 commitments.

**Explicitly out of scope (resist the temptation):**
- ❌ **No Microsoft Teams app, bot, or tab** — see §9. The web dashboard is the whole surface for v1.
- ❌ No persistent database (Cosmos / SQL) — an in-memory or JSON store is enough to demo.
- ❌ No multi-agent orchestration — one reasoning loop.
- ❌ No calendar, Planner, To Do integration — mail is the whole story; extra Graph scopes dilute the demo.
- ❌ No fine-tuning / local models — straight OpenAI API calls.
- ❌ No "learning" of user preferences, no analytics dashboard, no settings sprawl.

The discipline rule: **if a feature doesn't show up in the 3-minute demo, it's not in the MVP.**

## 7. What "done" looks like (demo definition)

The judges watch this, live:

1. Open msClick in a browser and **sign in with Microsoft**. A Kanban board populates with real commitments mined from the presenter's actual sent mail, sorted into P0–P3 columns.
2. Presenter drags a commitment from P2 up to P0 — the board reorders instantly. (Shows user control over tiers.)
3. Presenter clicks a P0 card — it expands to show the original promise, the deadline, and an **AI-drafted follow-up**.
4. Presenter hits **Send** — the card moves to "Done"; the mail goes out via Graph from the presenter's own mailbox.
5. Cut to the presenter's **inbox**: msClick had already emailed *"2 P0 commitments expiring today."* (Shows the proactive inversion.)

If those five beats land cleanly, the MVP is a success. Everything in the build plan exists to make those five beats real and reliable.

## 8. Stretch goals (only if the spine is rock-solid)

- Deadline inference confidence + "snooze" on a card.
- Light persistence so the board survives a restart.
- A scheduled/automatic nudge instead of a manual trigger.
- **Re-wrap into Microsoft Teams** (embed the dashboard as a Teams tab + add a proactive bot) once a Teams-capable tenant is available — the web app is a strict foundation for this, so nothing is wasted.

These are upside. The spine in §7 is the product.

## 9. Why a web app and not Microsoft Teams (the pivot)

msClick was originally designed as a Microsoft Teams custom-engine agent (an embedded Kanban **tab** + a proactive **bot** chat, like a Slack/Telegram bot). That required a Microsoft 365 tenant where we could sideload a custom Teams app, register an Entra app, and grant admin consent.

In practice that tenant was the blocker: the **M365 Developer Program free sandbox now requires a Visual Studio Professional/Enterprise subscription**, and a self-serve business trial can't be created under an organization-owned domain (e.g. a university `.edu`), while a personal email routes to the consumer product (no tenant, no admin center).

The decision: **drop the Teams dependency and ship a standalone web app.** Crucially, this changes only the *surface*, not the *substance* — the full engine (mine sent mail → detect commitments → tier → draft → send) and the Microsoft Graph integration are identical. We lose the in-Teams chrome and the bot chat; we keep 100% of the actual product, and we keep the proactive behavior via an email nudge. If a Teams tenant becomes available later, the web app wraps back into a Teams tab with minimal change (§8).
