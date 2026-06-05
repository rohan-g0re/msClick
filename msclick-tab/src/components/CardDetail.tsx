import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  Spinner,
  Text,
  makeStyles,
} from "@fluentui/react-components";
import {
  CalendarAddRegular,
  ArrowReplyRegular,
  ArrowLeftRegular,
  CheckmarkCircleFilled,
} from "@fluentui/react-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type Commitment,
  createCalendarEvent,
  getDraft,
  sendCommitment,
} from "../api/client";
import { formatDueDate } from "../utils/date";

interface CardDetailProps {
  commitment: Commitment;
  columnTitle: string;
  columnColor: string;
  open: boolean;
  onClose: () => void;
  getToken: () => Promise<string>;
  onDone: (id: string) => void;
}

type Step = "choose" | "reply";
type CalStatus = "idle" | "adding" | "added" | "error";

const useStyles = makeStyles({
  surface: { maxWidth: "560px" },
  metaRow: {
    display: "flex",
    gap: "10px",
    alignItems: "center",
    marginBottom: "16px",
    flexWrap: "wrap",
    fontSize: "12px",
    color: "var(--text-muted)",
  },
  chip: {
    fontSize: "10px",
    letterSpacing: "0.8px",
    textTransform: "uppercase",
    border: "1px solid var(--chip-border)",
    borderRadius: "3px",
    padding: "3px 8px",
    color: "var(--text-muted)",
  },
  label: {
    fontSize: "11px",
    letterSpacing: "1.2px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
    display: "block",
    marginBottom: "8px",
  },
  snippet: {
    backgroundColor: "var(--panel)",
    border: "1px solid var(--grid-line)",
    padding: "14px 16px",
    borderRadius: "8px",
    fontStyle: "italic",
    fontSize: "14px",
    lineHeight: "1.5",
    color: "var(--text-primary)",
    marginBottom: "22px",
  },
  actionsTwo: { display: "flex", gap: "12px" },
  bigBtn: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    padding: "20px",
    border: "1px solid var(--grid-line)",
    borderRadius: "10px",
    background: "var(--panel)",
    color: "var(--text-primary)",
    cursor: "pointer",
    fontSize: "13px",
    fontWeight: 500,
    fontFamily: "var(--sans)",
    ":hover": { border: "1px solid var(--accent)", color: "var(--accent)" },
    ":disabled": { opacity: 0.5, cursor: "default" },
  },
  bigBtnIcon: { fontSize: "26px" },
  calFeedback: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginTop: "16px",
    fontSize: "13px",
  },
  calAdded: { color: "var(--accent)" },
  textarea: {
    width: "100%",
    minHeight: "200px",
    maxHeight: "360px",
    resize: "vertical",
    backgroundColor: "var(--panel)",
    border: "1px solid var(--grid-line)",
    borderRadius: "8px",
    padding: "14px 16px",
    color: "var(--text-primary)",
    fontSize: "14px",
    lineHeight: "1.5",
    fontFamily: "var(--sans)",
    outline: "none",
    ":focus": { border: "1px solid var(--accent)" },
    "::placeholder": { color: "var(--text-dim)" },
  },
  generating: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    marginBottom: "8px",
    fontSize: "12px",
    color: "var(--text-muted)",
  },
  errorText: { color: "var(--accent)", fontSize: "12px", marginTop: "10px" },
});

export function CardDetail({
  commitment,
  columnTitle,
  columnColor,
  open,
  onClose,
  getToken,
  onDone,
}: CardDetailProps) {
  const styles = useStyles();
  const [step, setStep] = useState<Step>("choose");
  const [draft, setDraft] = useState<string>(commitment.draft ?? "");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [sending, setSending] = useState(false);
  const [calStatus, setCalStatus] = useState<CalStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  // Track whether the user has typed, so an in-flight draft fetch never
  // clobbers their edits.
  const userEditedRef = useRef(false);

  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setStep("choose");
      setDraft(commitment.draft ?? "");
      setCalStatus("idle");
      setError(null);
      userEditedRef.current = false;
      /* eslint-enable react-hooks/set-state-in-effect */
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDraft = useCallback(async () => {
    setLoadingDraft(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await getDraft(token, commitment.id);
      // Only fill if the user hasn't started editing.
      setDraft((prev) => (userEditedRef.current || prev ? prev : res.draft));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingDraft(false);
    }
  }, [commitment.id, getToken]);

  const handleReply = () => {
    setStep("reply");
    if (!draft) void loadDraft();
  };

  const handleAddCalendar = async () => {
    setCalStatus("adding");
    setError(null);
    try {
      const token = await getToken();
      await createCalendarEvent(token, commitment.id);
      setCalStatus("added");
    } catch (err) {
      setCalStatus("error");
      const msg = err instanceof Error ? err.message : String(err);
      setError(
        msg.includes("403")
          ? "Calendar permission needed — sign out and back in to grant calendar access."
          : msg
      );
    }
  };

  const handleSend = async () => {
    setSending(true);
    setError(null);
    try {
      const token = await getToken();
      await sendCommitment(token, commitment.id, draft || undefined);
      onDone(commitment.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };

  const formattedDate = commitment.due_date
    ? formatDueDate(commitment.due_date)
    : "No deadline";

  return (
    <Dialog
      open={open}
      onOpenChange={(_, d) => {
        if (!d.open) onClose();
      }}
    >
      <DialogSurface className={styles.surface}>
        <DialogBody>
          <DialogTitle>{commitment.source_subject}</DialogTitle>
          <DialogContent>
            <div className={styles.metaRow}>
              <Text weight="semibold" style={{ color: "var(--text-primary)" }}>
                {commitment.recipient}
              </Text>
              <span
                className={styles.chip}
                style={{ color: columnColor, border: `1px solid ${columnColor}` }}
              >
                {columnTitle}
              </span>
              <span>{formattedDate}</span>
            </div>

            <Text className={styles.label}>Original promise</Text>
            <div className={styles.snippet}>
              &ldquo;{commitment.source_snippet}&rdquo;
            </div>

            {step === "choose" ? (
              <>
                <div className={styles.actionsTwo}>
                  <button
                    className={styles.bigBtn}
                    onClick={() => void handleAddCalendar()}
                    disabled={calStatus === "adding" || calStatus === "added"}
                  >
                    <CalendarAddRegular className={styles.bigBtnIcon} />
                    Add to calendar
                  </button>
                  <button className={styles.bigBtn} onClick={handleReply}>
                    <ArrowReplyRegular className={styles.bigBtnIcon} />
                    Reply
                  </button>
                </div>
                {calStatus === "adding" && (
                  <div className={styles.calFeedback}>
                    <Spinner size="tiny" /> Adding to your calendar…
                  </div>
                )}
                {calStatus === "added" && (
                  <div className={`${styles.calFeedback} ${styles.calAdded}`}>
                    <CheckmarkCircleFilled /> Reminder added to your calendar.
                  </div>
                )}
              </>
            ) : (
              <>
                <Text className={styles.label}>Follow-up draft</Text>
                {loadingDraft && (
                  <div className={styles.generating}>
                    <Spinner size="tiny" /> Generating draft… (you can start
                    editing now)
                  </div>
                )}
                <textarea
                  className={styles.textarea}
                  value={draft}
                  onChange={(e) => {
                    userEditedRef.current = true;
                    setDraft(e.target.value);
                  }}
                  placeholder="Write your follow-up…"
                />
              </>
            )}

            {error && <div className={styles.errorText}>{error}</div>}
          </DialogContent>
          <DialogActions>
            {step === "choose" ? (
              <Button appearance="secondary" onClick={onClose}>
                Close
              </Button>
            ) : (
              <>
                <Button
                  appearance="secondary"
                  icon={<ArrowLeftRegular />}
                  onClick={() => setStep("choose")}
                >
                  Back
                </Button>
                <Button
                  appearance="primary"
                  onClick={() => void handleSend()}
                  disabled={sending || !draft}
                >
                  {sending ? <Spinner size="tiny" /> : "Send"}
                </Button>
              </>
            )}
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
