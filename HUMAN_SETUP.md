# msClick — Human setup (the only manual steps left)

The app is fully built. These are the steps only a human can do (accounts, secrets,
registration). Once these are done, msClick runs end-to-end locally.

## 1. Mailbox — DONE
An Outlook mailbox with ~5 seeded "commitment" emails in Sent Items. ✅

## 2. Register the Entra app (→ client ID)
1. Free Azure account if you don't have one: https://azure.microsoft.com/free
2. https://entra.microsoft.com → **App registrations → New registration**
   - **Supported account types:** *Accounts in any organizational directory and personal Microsoft accounts.*
   - **Platform → Single-page application (SPA)**, Redirect URI: `http://localhost:5173`
   - **No client secret** (SPA = public client / PKCE).
3. **API permissions → Microsoft Graph → Delegated:** `Mail.Read`, `Mail.Send`, `User.Read`, `offline_access`. (User-consentable — you click Accept at first sign-in. No admin consent.)
4. Copy the **Application (client) ID**.

## 3. OpenAI API key
https://platform.openai.com/api-keys

## 4. Fill the two env files (copy the `.example` files, never commit the real ones)

**`msclick-backend/.env`** (copy from `.env.example`):
```
OPENAI_API_KEY=sk-...your key...
OPENAI_MODEL=gpt-4o
SENT_MAIL_LOOKBACK_DAYS=7
SENT_MAIL_MAX_MESSAGES=50
CORS_ORIGINS=http://localhost:5173
```

**`msclick-tab/.env.local`** (copy from `.env.local.example`):
```
VITE_AAD_CLIENT_ID=...your client ID from step 2...
VITE_AAD_AUTHORITY=https://login.microsoftonline.com/common
VITE_GRAPH_SCOPES=Mail.Read Mail.Send User.Read offline_access
VITE_API_BASE_URL=http://localhost:8000
```

## 5. Run it

**Backend (WSL Ubuntu):**
```powershell
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'source .venv/bin/activate && uvicorn app:app --reload --port 8000'
```

**Frontend (Windows):**
```powershell
cd D:\STUFF\Projects\msClick\msclick-tab; npm run dev
```
Open http://localhost:5173 → Sign in with Microsoft → the board populates from your sent mail.

## Optional — verify the engine alone first (Phase 1 gate)
Grab a token (sign in to the SPA and copy it from devtools, or use Graph Explorer), then:
```powershell
wsl -d Ubuntu --cd /mnt/d/STUFF/Projects/msClick/msclick-backend -e bash -lic 'source .venv/bin/activate && GRAPH_TOKEN="<paste>" python run_engine.py'
```
You should see your commitments printed under P0–P3.
