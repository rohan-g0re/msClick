import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MsalProvider } from "@azure/msal-react";
import { FluentProvider, webLightTheme } from "@fluentui/react-components";
import { msalInstance, isMsalConfigured } from "./auth/msalConfig";
import App from "./App.tsx";
import { SetupNeeded } from "./components/SetupNeeded";
import "./index.css";

const root = createRoot(document.getElementById("root")!);

if (!isMsalConfigured || !msalInstance) {
  root.render(
    <StrictMode>
      <FluentProvider theme={webLightTheme}>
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
          <App />
        </MsalProvider>
      </StrictMode>
    );
  });
}
