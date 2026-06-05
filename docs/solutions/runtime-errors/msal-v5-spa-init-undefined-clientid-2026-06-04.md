---
title: MSAL.js v5 SPA white-screens when clientId is unset or used before initialize()
date: 2026-06-04
category: docs/solutions/runtime-errors
module: msclick-tab (frontend auth)
problem_type: runtime_error
component: authentication
symptoms:
  - Blank white screen on first load with no rendered UI
  - "BrowserConfigurationAuthError: clientId is required" thrown from the PublicClientApplication constructor
  - App crashes before React renders when VITE_AAD_CLIENT_ID is empty
root_cause: config_error
resolution_type: code_fix
severity: medium
tags: [msal, msal-browser, vite, react, spa, authentication, pkce, entra]
---

# MSAL.js v5 SPA white-screens when clientId is unset or used before initialize()

## Problem
A Vite + React SPA using `@azure/msal-browser` v5 white-screens (renders nothing) before any
env credentials are configured, and a naive `try/catch` around startup does not catch the error.
Two distinct MSAL v5 lifecycle requirements cause this.

## Symptoms
- Blank white screen on first `npm run dev`, no UI rendered.
- Console: `BrowserConfigurationAuthError: clientId is required` thrown from `new PublicClientApplication(...)`.
- The throw happens **before** React mounts, so error boundaries / `try/catch` in the render entrypoint never fire.

## What Didn't Work
- **Wrapping `msalInstance.initialize()` in `try/catch` inside `main.tsx`.** The constructor
  `new PublicClientApplication(msalConfig)` runs at **module-evaluation time** when `msalConfig.ts`
  is imported — which is *before* `main.tsx`'s own statements execute. So the throw escapes any
  try/catch placed in the render entrypoint; you cannot catch a sibling module's import-time throw.
- **Relying on `initialize()` being implicit.** MSAL v5 (like v3+) requires an explicit
  `await msalInstance.initialize()` before any other MSAL API or before rendering `MsalProvider`;
  skipping it produces "uninitialized public client" errors at sign-in time.

## Solution
Gate the construction of the MSAL instance on the presence of the clientId, and only `initialize()`
+ render the real app when configured. Render a friendly setup screen otherwise.

`src/auth/msalConfig.ts` — construct only when configured:
```ts
export const isMsalConfigured: boolean = Boolean(import.meta.env.VITE_AAD_CLIENT_ID);

export const msalInstance: PublicClientApplication | null = isMsalConfigured
  ? new PublicClientApplication(msalConfig)
  : null;
```

`src/main.tsx` — branch on config; `initialize()` before render; narrow the nullable for the closure:
```tsx
const root = createRoot(document.getElementById("root")!);

if (!isMsalConfigured || !msalInstance) {
  root.render(<StrictMode><FluentProvider theme={webLightTheme}><SetupNeeded /></FluentProvider></StrictMode>);
} else {
  const instance = msalInstance; // narrowed to non-null; closures don't re-narrow an imported binding
  instance.initialize().then(() => {
    root.render(
      <StrictMode>
        <MsalProvider instance={instance}>
          <App />
        </MsalProvider>
      </StrictMode>
    );
  });
}
```

`SetupNeeded` is a tiny standalone component (kept in its own file to satisfy the
`react-refresh/only-export-components` lint rule) telling the user to set `VITE_AAD_CLIENT_ID`.

## Why This Works
- ES module top-level code executes at **import resolution**. `new PublicClientApplication(...)` at
  the top of `msalConfig.ts` therefore runs before the importing module's body — so the only reliable
  way to avoid the "clientId is required" throw is to **not construct the instance** when the clientId
  is absent, rather than trying to catch the throw downstream.
- Calling `await initialize()` before rendering `MsalProvider` satisfies MSAL v5's required
  initialization step, so token APIs (`acquireTokenSilent`, `loginPopup`) work once the user signs in.
- Capturing `const instance = msalInstance` inside the `else` branch gives TypeScript a non-null local
  the async `.then()` closure can use (an imported `PublicClientApplication | null` binding is not
  re-narrowed inside a closure).

## Prevention
- Treat any module-top-level `new SomeClient(envValue)` as a crash risk when `envValue` can be
  undefined — gate construction behind a configured-check and export a nullable.
- Always `await msalInstance.initialize()` before first render / first MSAL API call in v5.
- Provide an explicit "not configured" UI for missing required env so first-run is a helpful message,
  not a blank page. This also makes the app demoable before secrets are filled in.
- For popup flows you do **not** need `handleRedirectPromise()`; only redirect flows require it.

## Related Issues
- None yet (first learning in this repo). Future MSAL/Graph auth learnings should cross-link here.
