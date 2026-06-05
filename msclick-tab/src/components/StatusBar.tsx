import { makeStyles } from "@fluentui/react-components";
import { relativeTime } from "../utils/date";

interface StatusBarProps {
  lastRefresh: number | null;
}

const useStyles = makeStyles({
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 28px",
    borderTop: "1px solid var(--grid-line)",
    flexShrink: 0,
    fontSize: "11px",
    letterSpacing: "1.2px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
  },
  group: { display: "flex", alignItems: "center", gap: "24px" },
  handle: {
    width: "84px",
    height: "5px",
    borderRadius: "3px",
    background: "#3a3a3a",
  },
  live: { display: "flex", alignItems: "center", gap: "8px", color: "var(--accent)" },
  dot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    background: "var(--accent)",
  },
  mono: { fontFamily: "var(--mono)", color: "var(--text-muted)" },
});

export function StatusBar({ lastRefresh }: StatusBarProps) {
  const styles = useStyles();
  return (
    <div className={styles.bar}>
      <div className={styles.group}>
        <span>Connection: Stable</span>
        <span>Sync: {relativeTime(lastRefresh)}</span>
      </div>
      <div className={styles.handle} />
      <div className={styles.group}>
        <span className={styles.live}>
          <span className={styles.dot} />
          Live
        </span>
        <span className={styles.mono}>v.0.1.0-MVP</span>
      </div>
    </div>
  );
}
