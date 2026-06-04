# CLAUDE.md

Read `AGENTS.md` first — it is the canonical project guide (architecture, auth, engine, API, env vars, build sequence, scope). This file adds only Claude Code-specific operational notes; it does not repeat AGENTS.md.

@AGENTS.md

---

## Load-bearing non-negotiables

1. **Standalone web app only.** msClick is NOT a Teams app — Teams was dropped (see `product_idea.md` §9). No Agents SDK, no Bot Service, no Teams manifest, no Teams SSO, no On-Behalf-Of, no `agent.py`.
2. **Ground all Microsoft-API code in the Microsoft Learn MCP** before writing it — verify exact Graph / MSAL package and method names there, do not guess from training data.
3. **Secrets server-side.** `OPENAI_API_KEY` lives in backend `.env` only; the SPA calls only our backend (never Graph or OpenAI directly). The backend holds no Entra secret (public client / PKCE).
4. **Defensive LLM parsing** in `extract.py` and `draft.py`: strip code fences, `try/except` the JSON parse, validate against the schema, discard on failure.

(Auth flow, Graph scopes, env-var contract, and MVP scope are all in AGENTS.md — follow them there.)

---

## Running the project

**Backend — WSL only, never Windows Python.** Drive WSL from the PowerShell tool (the Bash tool is Git Bash/MSYS and mangles `/mnt` paths):
```powershell
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'source .venv/bin/activate && uvicorn app:app --reload --port 8000'
```
The backend venv is a Linux venv (`msclick-backend/.venv/bin/`). To recreate:
```powershell
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'uv venv && uv pip install -r requirements.txt'
```

**Frontend — Windows (Node/npm stay on Windows, never WSL):**
```powershell
cd D:\STUFF\Projects\msClick\msclick-tab; npm run dev
```

---

## MCP setup

Microsoft Learn MCP (highest priority — use before writing any MS API code):
```
claude mcp add --transport http microsoft-learn https://learn.microsoft.com/api/mcp
```
Azure MCP is also configured; it acts under your `az login` RBAC, so review destructive operations before approving.

---

## Project status

Backend skeleton (`app.py`, `engine/`, `store.py`, `models.py`, `config.py`) and frontend scaffold (`msclick-tab/`) are in place; `GET /healthz` is live. WSL venv has `fastapi`, `uvicorn`, `openai`, `msgraph-sdk`, `httpx`, `python-dotenv`. Next: wire MSAL sign-in in the SPA, implement `graph_client.list_sent`, verify the engine prints P0–P3 to console (Phase 1 gate), then build the Kanban dashboard.
