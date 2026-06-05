import { makeStyles, Spinner } from "@fluentui/react-components";
import { ArrowClockwiseRegular } from "@fluentui/react-icons";

interface TopMetricsStripProps {
  open: number;
  dueNow: number;
  done: number;
  displayName: string;
  nudging: boolean;
  onRefresh: () => void;
  onNudge: () => void;
  onSignOut: () => void;
}

const useStyles = makeStyles({
  strip: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "16px 28px",
    borderBottom: "1px solid var(--grid-line)",
    flexShrink: 0,
  },
  left: { display: "flex", alignItems: "flex-end", gap: "52px" },
  wordmark: {
    fontSize: "22px",
    fontWeight: 700,
    letterSpacing: "-0.5px",
    color: "var(--text-primary)",
  },
  metric: { display: "flex", flexDirection: "column", gap: "5px" },
  metricLabel: {
    fontSize: "10px",
    letterSpacing: "1.5px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
  },
  metricValue: {
    fontSize: "22px",
    fontWeight: 600,
    lineHeight: "1",
    color: "var(--text-primary)",
  },
  accent: { color: "var(--accent)" },
  right: { display: "flex", alignItems: "center", gap: "20px" },
  user: { fontSize: "12px", color: "var(--text-muted)" },
  link: {
    fontSize: "11px",
    letterSpacing: "1px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: "4px 2px",
    fontFamily: "var(--sans)",
    ":hover": { color: "var(--text-primary)" },
  },
  pill: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "var(--pill-bg)",
    color: "var(--pill-text)",
    border: "none",
    borderRadius: "24px",
    padding: "10px 20px",
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "1px",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "var(--sans)",
    ":hover": { opacity: 0.88 },
  },
});

export function TopMetricsStrip({
  open,
  dueNow,
  done,
  displayName,
  nudging,
  onRefresh,
  onNudge,
  onSignOut,
}: TopMetricsStripProps) {
  const styles = useStyles();
  return (
    <div className={styles.strip}>
      <div className={styles.left}>
        <span className={styles.wordmark}>msClick</span>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Open</span>
          <span className={styles.metricValue}>{open}</span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Due Now</span>
          <span className={`${styles.metricValue} ${styles.accent}`}>
            {dueNow}
          </span>
        </div>
        <div className={styles.metric}>
          <span className={styles.metricLabel}>Done</span>
          <span className={styles.metricValue}>{done}</span>
        </div>
      </div>
      <div className={styles.right}>
        <span className={styles.user}>{displayName}</span>
        <button className={styles.link} onClick={onNudge} disabled={nudging}>
          {nudging ? <Spinner size="tiny" /> : "Send Nudge"}
        </button>
        <button className={styles.link} onClick={onSignOut}>
          Sign Out
        </button>
        <button className={styles.pill} onClick={onRefresh}>
          <ArrowClockwiseRegular fontSize={16} />
          Refresh
        </button>
      </div>
    </div>
  );
}
