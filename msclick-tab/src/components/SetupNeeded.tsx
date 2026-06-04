/** Shown on first run when VITE_AAD_CLIENT_ID is not yet set in .env.local. */
export function SetupNeeded() {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        gap: 12,
        fontFamily: "Segoe UI, system-ui, sans-serif",
        textAlign: "center",
        padding: 24,
      }}
    >
      <h1 style={{ margin: 0 }}>msClick</h1>
      <p style={{ maxWidth: 460, color: "#555" }}>
        Almost there. Set <code>VITE_AAD_CLIENT_ID</code> in{" "}
        <code>msclick-tab/.env.local</code> (copy it from{" "}
        <code>.env.local.example</code> and use the Application (client) ID from
        your Entra app registration), then restart <code>npm run dev</code>.
      </p>
      <p style={{ color: "#888", fontSize: 13 }}>
        See HUMAN_SETUP.md for the full checklist.
      </p>
    </div>
  );
}
