import { makeStyles } from "@fluentui/react-components";
import { useState } from "react";
import { type Commitment } from "../api/client";
import { dueState, formatDueDate, initials } from "../utils/date";
import { CardDetail } from "./CardDetail";

interface CommitmentCardProps {
  commitment: Commitment;
  columnTitle: string; // name of the owning column
  columnColor: string; // accent color of the owning column
  getToken: () => Promise<string>;
  onDone: (id: string) => void;
  onDragStart: (id: string) => void;
}

const useStyles = makeStyles({
  card: {
    position: "relative",
    padding: "16px 20px 16px 22px",
    borderBottom: "1px solid var(--divider)",
    cursor: "grab",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    ":hover": { backgroundColor: "rgba(255,255,255,0.025)" },
    ":active": { cursor: "grabbing" },
  },
  accent: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: "3px",
    backgroundColor: "var(--accent)",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  id: {
    fontSize: "11px",
    fontFamily: "var(--mono)",
    color: "var(--text-dim)",
    letterSpacing: "0.5px",
  },
  due: { fontSize: "11px", fontFamily: "var(--mono)", letterSpacing: "0.5px" },
  dueOverdue: { color: "var(--accent)" },
  dueToday: { color: "var(--accent)" },
  dueFuture: { color: "var(--text-muted)" },
  dueNone: { color: "var(--text-dim)" },
  title: {
    fontSize: "15px",
    fontWeight: 500,
    lineHeight: "1.35",
    color: "var(--text-primary)",
  },
  bottomRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  chips: { display: "flex", alignItems: "center", gap: "6px", minWidth: 0 },
  chip: {
    fontSize: "10px",
    letterSpacing: "0.8px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
    border: "1px solid var(--chip-border)",
    borderRadius: "3px",
    padding: "3px 8px",
    maxWidth: "150px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  chipHigh: {
    color: "var(--accent)",
    border: "1px solid var(--accent)",
  },
  avatar: {
    flexShrink: 0,
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    backgroundColor: "var(--avatar-bg)",
    color: "var(--text-muted)",
    fontSize: "10px",
    fontWeight: 600,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
});

export function CommitmentCard({
  commitment,
  columnTitle,
  columnColor,
  getToken,
  onDone,
  onDragStart,
}: CommitmentCardProps) {
  const accentColor = columnColor;
  const styles = useStyles();
  const [detailOpen, setDetailOpen] = useState(false);

  const state = commitment.due_date ? dueState(commitment.due_date) : null;
  const urgent = state === "overdue" || state === "today" || commitment.tier === "P0";

  const dueLabel =
    state === "overdue"
      ? "OVERDUE"
      : state === "today"
      ? "TODAY"
      : commitment.due_date
      ? formatDueDate(commitment.due_date)
      : "NO DEADLINE";
  const dueClass =
    state === "overdue"
      ? styles.dueOverdue
      : state === "today"
      ? styles.dueToday
      : commitment.due_date
      ? styles.dueFuture
      : styles.dueNone;

  return (
    <>
      <div
        className={styles.card}
        onClick={() => setDetailOpen(true)}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("commitmentId", commitment.id);
          onDragStart(commitment.id);
        }}
      >
        <div
          className={styles.accent}
          style={{ backgroundColor: accentColor, opacity: urgent ? 1 : 0.45 }}
        />
        <div className={styles.topRow}>
          <span className={styles.id}>#{commitment.id.slice(0, 6).toUpperCase()}</span>
          <span
            className={`${styles.due} ${dueClass}`}
            style={
              state === "overdue" || state === "today"
                ? { color: accentColor }
                : undefined
            }
          >
            {dueLabel}
          </span>
        </div>
        <div className={styles.title}>{commitment.what}</div>
        <div className={styles.bottomRow}>
          <div className={styles.chips}>
            <span className={styles.chip}>{commitment.recipient}</span>
            {commitment.stakes === "high" && (
              <span className={`${styles.chip} ${styles.chipHigh}`}>High</span>
            )}
          </div>
          <div className={styles.avatar}>{initials(commitment.recipient)}</div>
        </div>
      </div>
      <CardDetail
        commitment={commitment}
        columnTitle={columnTitle}
        columnColor={columnColor}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        getToken={getToken}
        onDone={onDone}
      />
    </>
  );
}
