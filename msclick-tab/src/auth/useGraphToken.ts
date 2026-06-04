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
        const result = await instance.acquireTokenPopup({ scopes: graphScopes });
        return result.accessToken;
      }
      throw err;
    }
  };

  return { getToken };
}
