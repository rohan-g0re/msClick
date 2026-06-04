import { type Configuration, PublicClientApplication } from "@azure/msal-browser";

export const msalConfig: Configuration = {
  auth: {
    clientId: import.meta.env.VITE_AAD_CLIENT_ID as string,
    authority:
      (import.meta.env.VITE_AAD_AUTHORITY as string) ||
      "https://login.microsoftonline.com/common",
    redirectUri: window.location.origin,
  },
  cache: {
    cacheLocation: "localStorage",
  },
};

export const msalInstance = new PublicClientApplication(msalConfig);

// MSAL adds openid/profile/offline_access automatically — including them in a
// token request throws. Keep only the Graph scopes.
const RESERVED_SCOPES = new Set(["openid", "profile", "offline_access"]);

const rawScopes: string =
  (import.meta.env.VITE_GRAPH_SCOPES as string) ||
  "Mail.Read Mail.Send User.Read offline_access";

export const graphScopes: string[] = rawScopes
  .split(" ")
  .map((s) => s.trim())
  .filter((s) => s.length > 0 && !RESERVED_SCOPES.has(s));

export const loginRequest = { scopes: graphScopes };
