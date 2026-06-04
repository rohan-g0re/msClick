# msClick — Setup & Environment Grounding

> **Purpose.** The single grounding file for setting up the msClick dev environment. Written to be handed to a coding agent (Claude Code, Cursor, Codex, Copilot).
>
> **Architecture:** msClick is a **standalone web app** — a React/Fluent dashboard that signs in with a Microsoft account (MSAL), mines the user's **sent mail** via Microsoft Graph, and sends approved follow-ups. **No Microsoft Teams, no Agents SDK, no Azure Bot, no tenant, no admin consent.** See `product_idea.md` and `technical_plan.md` (and §9 of the product idea for *why* we moved off Teams).
>
> **Golden rules:**
> - **Python runs in WSL (Ubuntu), never Windows PowerShell.** Drive WSL from the PowerShell tool (`wsl -d Ubuntu --cd <linux-path> -e bash -lic '...'`). Node/npm for the web app stay on Windows.
> - **Ground Microsoft-API code in the Microsoft Learn MCP** — verify exact Graph / MSAL package and method names there, don't guess.
> - **Respect MVP scope** (`product_idea.md` §6): no database, no second agent/model, no Teams, no extra Graph scopes.

---

## 1. What's already done (by the coding agent) ✅

- **Agent config files:** `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/msclick.mdc`, `.gitignore`.
- **MCP servers** (registered in Claude Code, health ✓ Connected; also in `.vscode/mcp.json` + `.cursor/mcp.json`): **Microsoft Learn** and **Azure**.
- **Toolchain present:** Node v24, **WSL Ubuntu Python 3.12 + uv**, Git, Azure CLI v2.87.
- **Backend** (`msclick-backend/`): **Linux venv in WSL** (`.venv/bin/`, Python 3.12) with `fastapi`, `uvicorn`, `openai`, `msgraph-sdk`, `httpx`*, `python-dotenv`; skeleton laid out per `technical_plan.md` §4.1; `GET /healthz` live; imports verified.
- **Frontend** (`msclick-tab/`): Vite React-TS + `@fluentui/react-components` (0 vulns).

> \* **Pending code changes for Route B** (not yet applied — see §6): drop `microsoft-agents-*` and the Teams `agent.py` from the backend; add `@azure/msal-browser` to the frontend; update `config.py`/`.env.example` to the Route B env contract below.

---

## 2. Accounts & prerequisites — 👤 HUMAN (do these first)

| What | Why | Notes |
|---|---|---|
| **A Microsoft account *with a mailbox*** | The sent mail msClick mines | Must be `@outlook.com`/`@hotmail.com` (or a work/school account). A Microsoft account made from a Gmail address has **no Outlook mailbox** and won't work. |
| **Seed sent mail** | The board is empty otherwise | From that mailbox (outlook.com on the web), send ~5 emails containing promises: "I'll send the deck Friday," "I'll follow up on pricing next week," "I'll loop in legal by Tuesday," etc. |
| **Free Azure account** | Gives you a personal Entra "Default Directory" where **you are admin** and can register the app (registration is free) | https://azure.microsoft.com/free — needed only to host the Entra app registration; no paid resources required for the MVP. |
| **OpenAI API key** | Commitment extraction + drafting | https://platform.openai.com/api-keys |

---

## 3. Entra app registration — 👤 HUMAN (no admin consent, no tenant gymnastics)

In **your own** directory (entra.microsoft.com → App registrations → New registration):
1. **Supported account types:** *"Accounts in any organizational directory and personal Microsoft accounts."*
2. **Platform → Single-page application (SPA)**, Redirect URI `http://localhost:5173` (add your deployed URL later).
3. **No client secret** (SPA = public client / PKCE).
4. **API permissions → Microsoft Graph → Delegated:** `Mail.Read`, `Mail.Send`, `User.Read`, `offline_access`. These are **user-consentable** — you click "Accept" at first sign-in. **No admin consent needed.**
5. Copy the **Application (client) ID** → it goes in the frontend env (`VITE_AAD_CLIENT_ID`).

Test Graph calls interactively first in **Graph Explorer** (https://developer.microsoft.com/graph/graph-explorer) signed in as your mailbox account.

---

## 4. Environment variables — the contract

**Backend** `msclick-backend/.env` (never commit). The backend does **not** hold any Entra secret — it just consumes the Graph token the SPA sends.
```bash
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o
SENT_MAIL_LOOKBACK_DAYS=7
SENT_MAIL_MAX_MESSAGES=50
```

**Frontend** `msclick-tab/.env.local` (Vite exposes only `VITE_*` to the client — no secrets here):
```bash
VITE_AAD_CLIENT_ID=            # Application (client) ID from §3
VITE_AAD_AUTHORITY=https://login.microsoftonline.com/common
VITE_GRAPH_SCOPES=Mail.Read Mail.Send User.Read offline_access
VITE_API_BASE_URL=http://localhost:8000
```

---

## 5. Verification gates — prove each before moving on

1. **Toolchain:** `node -v`; in WSL `python3 --version`, `uv --version`. ✅ (done)
2. **MCP:** Claude can query Microsoft Learn MCP. ✅ (done)
3. **Sign-in:** the SPA's MSAL login returns a Graph token / `/me` succeeds. (Auth de-risked.)
4. **Graph read:** backend lists real sent mail using that token (verify the same query in Graph Explorer first).
5. **Engine:** extraction returns valid commitment JSON for seeded mail; tiering assigns P0–P3 (printed to console).
6. **Dashboard:** the board renders from `GET /api/commitments`.
7. **Send:** approving a draft triggers `POST /me/sendMail` and the mail arrives.
8. **Nudge:** `POST /api/run-nudge` emails a P0/P1 summary to the user.
9. **Deploy (optional):** backend on Azure App Service, deployed origin added to the Entra redirect URIs.

---

## 6. What's left for YOU (the human) — the short list

1. **Mailbox:** get/confirm an `@outlook.com` (or work/school) account and **seed ~5 commitment emails** in Sent Items. *(§2)*
2. **Free Azure account** so you have a directory to register the app in. *(§2)*
3. **Register the Entra app** (SPA, personal accounts, delegated Graph scopes) and copy the **client ID**. *(§3)*
4. **OpenAI API key.** *(§2)*
5. **Fill the env files:** `msclick-backend/.env` (OpenAI) and `msclick-tab/.env.local` (client ID + API URL). *(§4)*

Everything else (toolchain, MCP, scaffolds, WSL venv) is done. Once you hand over the **client ID** and an **OpenAI key**, the agent can wire up MSAL sign-in and write the engine end-to-end.

> **Agent-side code changes still pending for Route B** (the agent will do these — they don't need you): remove `microsoft-agents-*` + `agent.py` from the backend, add `@azure/msal-browser` to the frontend, and update `config.py`/`.env.example` to the §4 contract.

---

## 7. Link index (Route B)

**Accounts & portals**
- Azure free account: https://azure.microsoft.com/free
- Entra admin center: https://entra.microsoft.com
- Outlook (web mailbox): https://outlook.office.com
- OpenAI API keys: https://platform.openai.com/api-keys

**Docs**
- Microsoft Graph overview: https://learn.microsoft.com/graph/overview
- Graph permissions reference: https://learn.microsoft.com/graph/permissions-reference
- Graph Explorer: https://developer.microsoft.com/graph/graph-explorer
- List messages (`/me/messages`): https://learn.microsoft.com/graph/api/user-list-messages
- Send mail (`/me/sendMail`): https://learn.microsoft.com/graph/api/user-sendmail
- MSAL.js (browser): https://learn.microsoft.com/entra/identity-platform/tutorial-single-page-app-react-prepare-app
- MSAL React: https://github.com/AzureAD/microsoft-authentication-library-for-js/tree/dev/lib/msal-react
- Register a SPA app: https://learn.microsoft.com/entra/identity-platform/quickstart-register-app
- OpenAI Python SDK: https://github.com/openai/openai-python
- FastAPI: https://fastapi.tiangolo.com · Vite: https://vitejs.dev · Fluent UI: https://react.fluentui.dev

**MCP servers**
- Microsoft Learn MCP: https://github.com/MicrosoftDocs/mcp (endpoint `https://learn.microsoft.com/api/mcp`)
- Azure MCP: https://github.com/Azure/azure-mcp
