import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MsalProvider } from "@azure/msal-react";
import { FluentProvider, webDarkTheme } from "@fluentui/react-components";
import { msalInstance, isMsalConfigured } from "./auth/msalConfig";
import App from "./App.tsx";
import { SetupNeeded } from "./components/SetupNeeded";
import "./index.css";

const root = createRoot(document.getElementById("root")!);

if (!isMsalConfigured || !msalInstance) {
  root.render(
    <StrictMode>
      <FluentProvider theme={webDarkTheme}>
        <SetupNeeded />
      </FluentProvider>
    </StrictMode>
  );
} else {
  const instance = msalInstance; // narrowed to non-null for the closure below
  // MSAL v5 requires initialize() before first render.
  instance.initialize().then(() => {
    root.render(
      <StrictMode>
        <MsalProvider instance={instance}>
          <FluentProvider
            theme={webDarkTheme}
            style={{
              height: "100%",
              width: "100%",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <App />
          </FluentProvider>
        </MsalProvider>
      </StrictMode>
    );
  });
}
