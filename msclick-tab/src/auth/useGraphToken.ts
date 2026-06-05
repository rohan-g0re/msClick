import { InteractionRequiredAuthError } from "@azure/msal-browser";
import { useMsal } from "@azure/msal-react";
import { graphScopes } from "./msalConfig";

export function useGraphToken(): { getToken: () => Promise<string> } {
  const { instance, accounts } = useMsal();

  const getToken = async (): Promise<string> => {
    const account = accounts[0];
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
        // nested-popup jam. Rarely triggers: the silent call normally succeeds
        // right after login since we hold offline_access.
        await instance.acquireTokenRedirect({ scopes: graphScopes });
        // acquireTokenRedirect navigates away; this line is unreachable, but
        // satisfies the Promise<string> return contract.
        throw err;
      }
      throw err;
    }
  };

  return { getToken };
}
