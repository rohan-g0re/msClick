import { InteractionRequiredAuthError } from "@azure/msal-browser";
import { useMsal } from "@azure/msal-react";
import { useCallback } from "react";
import { graphScopes } from "./msalConfig";

export function useGraphToken(): { getToken: () => Promise<string> } {
  const { instance } = useMsal();

  // `instance` from useMsal is stable across renders, so this getToken keeps a
  // stable identity. (Reading the account via instance.getAllAccounts() instead
  // of the useMsal `accounts` array avoids depending on that array's identity,
  // which otherwise destabilized every consumer's useCallback/useEffect deps and
  // caused an infinite re-fetch loop in the Board.)
  const getToken = useCallback(async (): Promise<string> => {
    const account = instance.getAllAccounts()[0];
    if (!account) {
      throw new Error("No signed-in account found");
    }
    try {
      const result = await instance.acquireTokenSilent({
        scopes: graphScopes,
        account,
      });
      return result.accessToken;
    } catch (err) {
      if (err instanceof InteractionRequiredAuthError) {
        // Match the redirect login flow — popup acquisition hits the same
        // nested-popup jam. Triggers when a newly added scope (e.g. Calendars)
        // isn't yet in the cached token: a one-time redirect re-consents it.
        await instance.acquireTokenRedirect({ scopes: graphScopes });
        // acquireTokenRedirect navigates away; this line is unreachable, but
        // satisfies the Promise<string> return contract.
        throw err;
      }
      throw err;
    }
  }, [instance]);

  return { getToken };
}
