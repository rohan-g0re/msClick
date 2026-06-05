# Graph Report - msClick  (2026-06-04)

## Corpus Check
- Corpus is ~18,878 words - fits in a single context window. You may not need a graph.

## Summary
- 262 nodes · 313 edges · 33 communities (20 shown, 13 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 23 edges (avg confidence: 0.87)
- Token cost: 217,573 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Backend API Endpoints|Backend API Endpoints]]
- [[_COMMUNITY_Engine & Auth Concepts|Engine & Auth Concepts]]
- [[_COMMUNITY_Frontend API Client|Frontend API Client]]
- [[_COMMUNITY_Kanban UI Components|Kanban UI Components]]
- [[_COMMUNITY_Test Fakes & Stubs|Test Fakes & Stubs]]
- [[_COMMUNITY_Backend Endpoint Handlers|Backend Endpoint Handlers]]
- [[_COMMUNITY_Tiering & Data Model|Tiering & Data Model]]
- [[_COMMUNITY_MSAL App Bootstrap|MSAL App Bootstrap]]
- [[_COMMUNITY_Graph Client (httpx)|Graph Client (httpx)]]
- [[_COMMUNITY_Architecture Overview|Architecture Overview]]
- [[_COMMUNITY_In-Memory Store|In-Memory Store]]
- [[_COMMUNITY_Product Vision & Teams Pivot|Product Vision & Teams Pivot]]
- [[_COMMUNITY_Commitment Extraction|Commitment Extraction]]
- [[_COMMUNITY_Draft Generation|Draft Generation]]
- [[_COMMUNITY_Data Model & MVP Scope|Data Model & MVP Scope]]
- [[_COMMUNITY_Backend Config|Backend Config]]
- [[_COMMUNITY_Hero Illustration|Hero Illustration]]
- [[_COMMUNITY_Engine Console Verifier|Engine Console Verifier]]
- [[_COMMUNITY_Offline Backend Tests|Offline Backend Tests]]
- [[_COMMUNITY_Build & Verification Gates|Build & Verification Gates]]
- [[_COMMUNITY_Engine Package Init|Engine Package Init]]
- [[_COMMUNITY_App Icons & Branding|App Icons & Branding]]
- [[_COMMUNITY_Health Check Endpoint|Health Check Endpoint]]
- [[_COMMUNITY_Vite Build Config|Vite Build Config]]
- [[_COMMUNITY_ESLint Config (TS)|ESLint Config (TS)]]
- [[_COMMUNITY_Stretch Goals|Stretch Goals]]
- [[_COMMUNITY_Uvicorn Server|Uvicorn Server]]
- [[_COMMUNITY_Dotenv Dependency|Dotenv Dependency]]
- [[_COMMUNITY_Frontend README|Frontend README]]
- [[_COMMUNITY_React Logo|React Logo]]
- [[_COMMUNITY_Vite Logo|Vite Logo]]

## God Nodes (most connected - your core abstractions)
1. `tier.build_board (pipeline orchestrator)` - 12 edges
2. `Board (Kanban board component — P0/P1/P2/P3 columns with drag-drop)` - 9 edges
3. `build_board()` - 7 edges
4. `draft.generate_draft (OpenAI on demand, fallback template)` - 7 edges
5. `Commitment (TypeScript interface)` - 7 edges
6. `_headers()` - 6 edges
7. `request()` - 6 edges
8. `in-memory commitment store` - 6 edges
9. `_verify_integration.py (end-to-end integration test)` - 6 edges
10. `Commitment Engine` - 6 edges

## Surprising Connections (you probably didn't know these)
- `Variant Design Tool Reference (frontend_reff.html)` --semantically_similar_to--> `Kanban UI (P0-P3 columns, drag-to-tier, card detail, send button)`  [INFERRED] [semantically similar]
  frontend_reff.html → docs/technical_plan.md
- `CLAUDE.md Non-Negotiables (standalone, MCP, secrets, defensive parsing)` --references--> `Standalone Web App (not Teams)`  [EXTRACTED]
  CLAUDE.md → AGENTS.md
- `Teams Pivot Rationale (M365 tenant blocker, dropped Teams dependency)` --rationale_for--> `Standalone Web App (not Teams)`  [EXTRACTED]
  docs/product_idea.md → AGENTS.md
- `Architecture Overview (SPA + backend + Graph + OpenAI + Entra)` --references--> `Standalone Web App (not Teams)`  [EXTRACTED]
  docs/technical_plan.md → AGENTS.md
- `Data Flow (browser -> MSAL -> Graph token -> backend -> OpenAI -> board)` --references--> `Commitment Engine`  [EXTRACTED]
  docs/product_idea.md → AGENTS.md

## Hyperedges (group relationships)
- **Commitment Engine Pipeline: fetch->extract->check_reply->tier->upsert** — graph_client_list_sent, extract_extract_commitment, graph_client_has_later_reply, tier_assign_tier, store_upsert [INFERRED 0.95]
- **OpenAI-backed engine functions sharing config and Commitment model** — extract_extract_commitment, draft_generate_draft, config_openai_ready [INFERRED 0.95]
- **Graph write operations: send reply and send nudge (both POST, delegated token)** — graph_client_send_reply, graph_client_send_nudge, app_send_commitment, app_run_nudge [INFERRED 0.85]
- **Kanban dashboard surface: Board + CommitmentCard + CardDetail + FilterBar form the complete interactive UI** — Board_Board, CommitmentCard_CommitmentCard, CardDetail_CardDetail, FilterBar_FilterBar [INFERRED 0.95]
- **MSAL token acquisition pipeline: msalConfig -> useGraphToken -> App (getToken prop) -> Board/CardDetail** — msalConfig_msalInstance, useGraphToken_useGraphToken, App_AuthenticatedApp, Board_Board [INFERRED 0.95]
- **API client bridges SPA to backend: getCommitments, setTier, getDraft, sendCommitment, runNudge all route through request() with Bearer token** — client_request, client_getCommitments, client_setTier, client_getDraft [EXTRACTED 1.00]
- **Commitment Engine Pipeline (Fetch -> Extract -> Tier -> Draft -> Send -> Nudge)** — AGENTS_graph_client_py, AGENTS_extract_py, AGENTS_tier_py, AGENTS_draft_py [EXTRACTED 1.00]
- **Five Demo Beats (sign-in, drag, card detail, send, nudge inbox)** — AGENTS_msal_pkce_auth, technical_plan_kanban_ui, AGENTS_draft_py, AGENTS_graph_client_py, AGENTS_proactive_email_nudge [EXTRACTED 1.00]
- **Auth Token Flow (SPA MSAL PKCE -> Entra -> delegated Graph token -> backend)** — AGENTS_react_spa, AGENTS_msal_pkce_auth, AGENTS_entra_id, AGENTS_delegated_graph_token [EXTRACTED 1.00]

## Communities (33 total, 13 thin omitted)

### Community 0 - "Backend API Endpoints"
Cohesion: 0.09
Nodes (36): FastAPI app (msClick), POST /api/commitments/{id}/draft endpoint, GET /api/commitments endpoint, get_token (auth dependency), POST /api/run-nudge endpoint, POST /api/commitments/{id}/send endpoint, POST /api/commitments/{id}/tier endpoint, config module (env vars) (+28 more)

### Community 1 - "Engine & Auth Concepts"
Cohesion: 0.09
Nodes (26): Commitment Engine, Defensive LLM Parsing, Delegated Graph Token, Delegated Graph Scopes (Mail.Read, Mail.Send, User.Read, offline_access), draft.py (commitment -> follow-up draft), Microsoft Entra ID (OAuth / MSAL identity provider), extract.py (OpenAI commitment extractor), graph_client.py (Graph: list_sent, send_reply, send_nudge) (+18 more)

### Community 2 - "Frontend API Client"
Cohesion: 0.17
Nodes (10): getCommitments(), getDraft(), request(), runNudge(), sendCommitment(), setTier(), useGraphToken(), handleSend() (+2 more)

### Community 3 - "Kanban UI Components"
Cohesion: 0.18
Nodes (17): Board (Kanban board component — P0/P1/P2/P3 columns with drag-drop), BoardState (discriminated union: loading | error | ready), handleDrop — optimistic tier update with rollback on error, Rationale: refreshSignal prop lets parent (App) trigger hard Graph refresh without prop-drilling a callback, Rationale: optimistic UI update on drag-drop tier change — rollback by reloading on API failure, CardDetail (Fluent Dialog — shows commitment details, generates and edits draft, sends follow-up), Rationale: draft is fetched on dialog open (not on card render) to avoid unnecessary OpenAI calls, CommitmentCard (draggable card — opens CardDetail on click) (+9 more)

### Community 4 - "Test Fakes & Stubs"
Cohesion: 0.14
Nodes (6): _FakeChat, _FakeChoiceMsg, _FakeClient, _FakeCompletions, _FakeResp, End-to-end integration test of the full API flow.  Stubs ONLY the two external n

### Community 5 - "Backend Endpoint Handlers"
Cohesion: 0.14
Nodes (13): generate_draft(), get_commitments(), get_token(), msClick backend — FastAPI REST API the dashboard calls.  Every /api/* endpoint e, Count open P0/P1 commitments and email the user a summary., Extract the delegated Graph bearer token; 401 if missing/malformed., Cached board. Recompute when refresh=true or the store is empty., User re-prioritize (drag). (+5 more)

### Community 6 - "Tiering & Data Model"
Cohesion: 0.17
Nodes (12): assign_tier(), build_board(), _parse_dt(), _parse_due(), Tiering + board assembly.  assign_tier is a pure function (deadline + stakes ->, Engine-default tier. User can override later by dragging (UI patches tier)., Run the full pipeline and return all commitments in the store., Commitment (+4 more)

### Community 7 - "MSAL App Bootstrap"
Cohesion: 0.18
Nodes (14): App (root component, MSAL-template switch), AuthenticatedApp (top-level authenticated shell), SignInScreen (unauthenticated landing with loginPopup), SetupNeeded (fallback UI when VITE_AAD_CLIENT_ID missing), runNudge(token), main.tsx (SPA bootstrap — MSAL initialize before first render), Rationale: MSAL v5 requires initialize() before first render — bootstrap defers render until promise resolves, graphScopes (filtered Graph scopes array) (+6 more)

### Community 8 - "Graph Client (httpx)"
Cohesion: 0.22
Nodes (12): get_me(), has_later_reply(), _headers(), list_sent(), Microsoft Graph access via raw httpx (delegated token, used as-is).  All functio, Identify the signed-in user (for the nudge recipient + follow-up detection)., Most recent Sent-Items messages, narrowed to the lookback window client-side., True if the user sent a later message in this conversation (follow-up already do (+4 more)

### Community 9 - "Architecture Overview"
Cohesion: 0.17
Nodes (12): REST API Surface (/api/*), app.py (FastAPI entrypoint), Azure App Service (optional hosting stretch goal), FastAPI Backend (Python 3.12, WSL Ubuntu), P0-P3 Tiering System, React SPA (Vite + Fluent UI Kanban dashboard), tier.py (deadline/stakes -> P0..P3), WSL-only Python (never Windows Python) (+4 more)

### Community 10 - "In-Memory Store"
Cohesion: 0.22
Nodes (4): get(), In-memory commitment store (MVP).  A process-global dict keyed by Commitment.id., Insert or update, preserving user overrides (tier/status/draft) on re-run., upsert()

### Community 11 - "Product Vision & Teams Pivot"
Cohesion: 0.2
Nodes (10): Five Demo Beats (definition of done), msClick, No agent.py (no bot, no Teams SDK), Standalone Web App (not Teams), Differentiation Axes (direction, behavior, trigger), Outgoing Mail Inversion (mines sent mail, not inbox), Problem: Implicit Email Commitments Silently Expire, Teams Pivot Rationale (M365 tenant blocker, dropped Teams dependency) (+2 more)

### Community 12 - "Commitment Extraction"
Cohesion: 0.33
Nodes (8): extract_commitment(), _get_client(), Commitment extraction: one OpenAI call per sent email -> commitment JSON or None, Human-readable recipient list from a Graph message., Return {what, recipient, due_date_iso, stakes} for a commitment, else None., recipients_str(), _safe_json(), _strip_fences()

### Community 13 - "Draft Generation"
Cohesion: 0.43
Nodes (6): _fallback_draft(), _first_name(), generate_draft(), _get_client(), On-demand follow-up draft generation (one OpenAI call per card open).  Returns e, Generate a follow-up draft; fall back to a template on any failure.

### Community 14 - "Data Model & MVP Scope"
Cohesion: 0.33
Nodes (6): Session Caching (mandatory for demo snappiness), Commitment Dataclass (data model), Idempotent IDs (conversationId-derived deduplication), In-Memory Store (no database for MVP), MVP Scope Discipline, store.py (in-memory commitment store)

### Community 15 - "Backend Config"
Cohesion: 0.4
Nodes (3): openai_ready(), Environment configuration for msClick backend.  The backend holds the OpenAI key, True when an OpenAI key is configured (the engine's reasoning steps need it).

### Community 16 - "Hero Illustration"
Cohesion: 0.5
Nodes (5): Bottom Tile — Solid Purple/Violet Isometric Slab, App Branding / Hero Asset for msClick SPA, Hero Illustration — Layered Isometric Tiles, Layering / Stacking Design Motif, Top Tile — Transparent/Outline Isometric Slab

### Community 19 - "Build & Verification Gates"
Cohesion: 0.67
Nodes (3): Build Sequence: Phase 0-4, Phase 1 Gate: Engine Console Verification, Verification Gates (toolchain, sign-in, graph, engine, dashboard, send, nudge)

## Knowledge Gaps
- **93 isolated node(s):** `msClick backend — FastAPI REST API the dashboard calls.  Every /api/* endpoint e`, `Extract the delegated Graph bearer token; 401 if missing/malformed.`, `Cached board. Recompute when refresh=true or the store is empty.`, `User re-prioritize (drag).`, `Generate (and cache) a follow-up draft on demand.` (+88 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MSAL PKCE Auth (public client)` connect `Engine & Auth Concepts` to `Architecture Overview`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Why does `Commitment Engine` connect `Engine & Auth Concepts` to `Architecture Overview`, `Product Vision & Teams Pivot`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Why does `React SPA (Vite + Fluent UI Kanban dashboard)` connect `Architecture Overview` to `Engine & Auth Concepts`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `build_board()` (e.g. with `make_commitment_id()` and `Commitment`) actually correct?**
  _`build_board()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Are the 2 inferred relationships involving `draft.generate_draft (OpenAI on demand, fallback template)` (e.g. with `Commitment dataclass` and `extract.extract_commitment (OpenAI per email)`) actually correct?**
  _`draft.generate_draft (OpenAI on demand, fallback template)` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `msClick backend — FastAPI REST API the dashboard calls.  Every /api/* endpoint e`, `Extract the delegated Graph bearer token; 401 if missing/malformed.`, `Cached board. Recompute when refresh=true or the store is empty.` to the rest of the system?**
  _93 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Backend API Endpoints` be split into smaller, more focused modules?**
  _Cohesion score 0.09 - nodes in this community are weakly interconnected._