import {
  AuthenticatedTemplate,
  UnauthenticatedTemplate,
  useMsal,
} from "@azure/msal-react";
import {
  Button,
  Text,
  Toaster,
  Toast,
  ToastTitle,
  makeStyles,
  useId,
  useToastController,
} from "@fluentui/react-components";

import { useCallback, useState } from "react";
import { loginRequest } from "./auth/msalConfig";
import { useGraphToken } from "./auth/useGraphToken";
import { Board, type BoardStats } from "./components/Board";
import { TopMetricsStrip } from "./components/TopMetricsStrip";
import { StatusBar } from "./components/StatusBar";
import { runNudge } from "./api/client";

const useStyles = makeStyles({
  app: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    width: "100%",
    backgroundColor: "var(--bg)",
    overflow: "hidden",
  },
  boardWrapper: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    overflow: "hidden",
  },
  signInScreen: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    gap: "20px",
    backgroundColor: "var(--bg)",
  },
  signInCard: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "16px",
    padding: "48px",
    backgroundColor: "var(--panel)",
    border: "1px solid var(--grid-line)",
    borderRadius: "12px",
    minWidth: "340px",
  },
  signInTitle: {
    fontWeight: 700,
    fontSize: "32px",
    letterSpacing: "-1px",
    color: "var(--text-primary)",
  },
  signInSubtitle: {
    fontSize: "14px",
    color: "var(--text-muted)",
    textAlign: "center",
    maxWidth: "280px",
  },
});

const INITIAL_STATS: BoardStats = {
  open: 0,
  dueNow: 0,
  done: 0,
  lastRefresh: null,
};

function AuthenticatedApp() {
  const styles = useStyles();
  const { instance, accounts } = useMsal();
  const { getToken } = useGraphToken();
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [nudging, setNudging] = useState(false);
  const [stats, setStats] = useState<BoardStats>(INITIAL_STATS);
  const toasterId = useId("toaster");
  const { dispatchToast } = useToastController(toasterId);

  const account = accounts[0];
  const displayName = account?.name ?? account?.username ?? "Signed in";

  const handleStats = useCallback((s: BoardStats) => setStats(s), []);
  const handleRefresh = () => setRefreshSignal((s) => s + 1);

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
      <TopMetricsStrip
        open={stats.open}
        dueNow={stats.dueNow}
        done={stats.done}
        displayName={displayName}
        nudging={nudging}
        onRefresh={handleRefresh}
        onNudge={() => void handleNudge()}
        onSignOut={() => void instance.logoutRedirect()}
      />
      <div className={styles.boardWrapper}>
        <Board
          getToken={getToken}
          refreshSignal={refreshSignal}
          onStats={handleStats}
        />
      </div>
      <StatusBar lastRefresh={stats.lastRefresh} />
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
      await instance.loginRedirect(loginRequest);
    } catch (err) {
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
                color: "var(--accent)",
                fontSize: "12px",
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
  // The FluentProvider lives in main.tsx (wrapping App), so we don't nest a
  // second one here.
  return (
    <>
      <AuthenticatedTemplate>
        <AuthenticatedApp />
      </AuthenticatedTemplate>
      <UnauthenticatedTemplate>
        <SignInScreen />
      </UnauthenticatedTemplate>
    </>
  );
}

export default App;
