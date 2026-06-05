import {
  AuthenticatedTemplate,
  UnauthenticatedTemplate,
  useMsal,
} from "@azure/msal-react";
import {
  Button,
  FluentProvider,
  Spinner,
  Text,
  Toaster,
  Toast,
  ToastTitle,
  makeStyles,
  tokens,
  useId,
  useToastController,
  webLightTheme,
} from "@fluentui/react-components";

import { useState } from "react";
import { loginRequest } from "./auth/msalConfig";
import { useGraphToken } from "./auth/useGraphToken";
import { Board } from "./components/Board";
import { runNudge } from "./api/client";

const useStyles = makeStyles({
  app: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    backgroundColor: tokens.colorNeutralBackground3,
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalL}`,
    backgroundColor: tokens.colorBrandBackground,
    color: tokens.colorNeutralForegroundOnBrand,
    flexShrink: 0,
  },
  appTitle: {
    fontWeight: tokens.fontWeightBold,
    fontSize: tokens.fontSizeBase500,
    color: tokens.colorNeutralForegroundOnBrand,
    flex: 1,
  },
  userName: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForegroundOnBrand,
    opacity: 0.9,
  },
  signInScreen: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: tokens.spacingVerticalL,
    backgroundColor: tokens.colorNeutralBackground3,
  },
  signInCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalXXL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
    boxShadow: tokens.shadow16,
    minWidth: "320px",
  },
  signInTitle: {
    fontWeight: tokens.fontWeightBold,
    fontSize: tokens.fontSizeBase600,
    color: tokens.colorNeutralForeground1,
  },
  signInSubtitle: {
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground3,
    textAlign: "center",
    maxWidth: "280px",
  },
  boardWrapper: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    overflow: "hidden",
  },
});

function AuthenticatedApp() {
  const styles = useStyles();
  const { instance, accounts } = useMsal();
  const { getToken } = useGraphToken();
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [nudging, setNudging] = useState(false);
  const toasterId = useId("toaster");
  const { dispatchToast } = useToastController(toasterId);

  const account = accounts[0];
  const displayName = account?.name ?? account?.username ?? "Signed in";

  const handleRefresh = () => {
    setRefreshSignal((s) => s + 1);
  };

  const handleNudge = async () => {
    setNudging(true);
    try {
      const token = await getToken();
      const res = await runNudge(token);
      dispatchToast(
        <Toast>
          <ToastTitle>
            {res.sent
              ? `Nudge sent — ${res.count} commitment${res.count !== 1 ? "s" : ""} flagged.`
              : "No P0/P1 commitments right now — nudge skipped."}
          </ToastTitle>
        </Toast>,
        { intent: res.sent ? "success" : "info" }
      );
    } catch (err) {
      dispatchToast(
        <Toast>
          <ToastTitle>
            Nudge failed: {err instanceof Error ? err.message : String(err)}
          </ToastTitle>
        </Toast>,
        { intent: "error" }
      );
    } finally {
      setNudging(false);
    }
  };

  return (
    <div className={styles.app}>
      <Toaster toasterId={toasterId} />
      <div className={styles.topBar}>
        <Text className={styles.appTitle}>msClick</Text>
        <Text className={styles.userName}>{displayName}</Text>
        <Button
          appearance="subtle"
          size="small"
          onClick={handleRefresh}
          style={{ color: tokens.colorNeutralForegroundOnBrand }}
        >
          Refresh
        </Button>
        <Button
          appearance="subtle"
          size="small"
          onClick={() => void handleNudge()}
          disabled={nudging}
          style={{ color: tokens.colorNeutralForegroundOnBrand }}
        >
          {nudging ? <Spinner size="tiny" /> : "Send nudge"}
        </Button>
        <Button
          appearance="subtle"
          size="small"
          onClick={() => void instance.logoutRedirect()}
          style={{ color: tokens.colorNeutralForegroundOnBrand }}
        >
          Sign out
        </Button>
      </div>
      <div className={styles.boardWrapper}>
        <Board getToken={getToken} refreshSignal={refreshSignal} />
      </div>
    </div>
  );
}

function SignInScreen() {
  const styles = useStyles();
  const { instance } = useMsal();
  const [signInError, setSignInError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setSignInError(null);
    try {
      // Redirect flow (not popup): the popup flow reloads the whole SPA inside
      // the popup at our redirect URI, which jams the handshake
      // (block_nested_popups / interaction_in_progress). loginRedirect navigates
      // the top-level page to Entra and back; MsalProvider's handleRedirectPromise
      // completes sign-in on return. Reuses the same SPA redirect URI.
      await instance.loginRedirect(loginRequest);
    } catch (err) {
      // Surfaces only pre-navigation config errors; the redirect itself leaves
      // the page. Better than the old silent unhandled rejection.
      console.error("loginRedirect failed:", err);
      const name = err instanceof Error ? err.name : "Error";
      const message = err instanceof Error ? err.message : String(err);
      setSignInError(`${name}: ${message}`);
    }
  };

  return (
    <div className={styles.app}>
      <div className={styles.signInScreen}>
        <div className={styles.signInCard}>
          <Text className={styles.signInTitle}>msClick</Text>
          <Text className={styles.signInSubtitle}>
            Mine your sent mail for commitments. Never miss a follow-up.
          </Text>
          <Button
            appearance="primary"
            size="large"
            onClick={() => void handleSignIn()}
          >
            Sign in with Microsoft
          </Button>
          {signInError && (
            <Text
              style={{
                color: tokens.colorPaletteRedForeground1,
                fontSize: tokens.fontSizeBase200,
                maxWidth: "320px",
                textAlign: "center",
                wordBreak: "break-word",
              }}
            >
              {signInError}
            </Text>
          )}
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <FluentProvider theme={webLightTheme}>
      <AuthenticatedTemplate>
        <AuthenticatedApp />
      </AuthenticatedTemplate>
      <UnauthenticatedTemplate>
        <SignInScreen />
      </UnauthenticatedTemplate>
    </FluentProvider>
  );
}

export default App;
