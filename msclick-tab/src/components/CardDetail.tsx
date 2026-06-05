import {
  Button,
  Dialog,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  DialogTrigger,
  Spinner,
  Textarea,
  Text,
  Badge,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { useCallback, useEffect, useState } from "react";
import { type Commitment, getDraft, sendCommitment } from "../api/client";
import { formatDueDate } from "../utils/date";

interface CardDetailProps {
  commitment: Commitment;
  open: boolean;
  onClose: () => void;
  getToken: () => Promise<string>;
  onDone: (id: string) => void;
}

const useStyles = makeStyles({
  metaRow: {
    display: "flex",
    gap: tokens.spacingHorizontalS,
    alignItems: "center",
    marginBottom: tokens.spacingVerticalS,
    flexWrap: "wrap",
  },
  snippet: {
    backgroundColor: tokens.colorNeutralBackground2,
    padding: tokens.spacingVerticalS,
    borderRadius: tokens.borderRadiusMedium,
    fontStyle: "italic",
    fontSize: tokens.fontSizeBase200,
    marginBottom: tokens.spacingVerticalM,
  },
  draftArea: {
    // The wrapper must stretch full-width; height belongs on the inner
    // <textarea> slot, not here (Fluent's Textarea root is just a container —
    // sizing it left the actual textarea tiny and most of the box unclickable).
    width: "100%",
  },
  draftTextarea: {
    minHeight: "180px",
    maxHeight: "340px",
  },
  label: {
    fontWeight: tokens.fontWeightSemibold,
    display: "block",
    marginBottom: tokens.spacingVerticalXS,
  },
  section: {
    marginBottom: tokens.spacingVerticalM,
  },
  errorText: {
    color: tokens.colorPaletteRedForeground1,
  },
});

export function CardDetail({
  commitment,
  open,
  onClose,
  getToken,
  onDone,
}: CardDetailProps) {
  const styles = useStyles();
  const [draft, setDraft] = useState<string>(commitment.draft ?? "");
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDraft = useCallback(async () => {
    if (draft) return; // already have one
    setLoadingDraft(true);
    setError(null);
    try {
      const token = await getToken();
      const res = await getDraft(token, commitment.id);
      setDraft(res.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingDraft(false);
    }
  }, [commitment.id, draft, getToken]);

  useEffect(() => {
    if (open) {
      /* eslint-disable react-hooks/set-state-in-effect */
      setDraft(commitment.draft ?? "");
      setError(null);
      /* eslint-enable react-hooks/set-state-in-effect */
      loadDraft();
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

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
    <Dialog open={open} onOpenChange={(_, d) => { if (!d.open) onClose(); }}>
      <DialogSurface>
        <DialogBody>
          <DialogTitle>{commitment.source_subject}</DialogTitle>
          <DialogContent>
            <div className={styles.metaRow}>
              <Text weight="semibold">{commitment.recipient}</Text>
              <Badge
                color={commitment.stakes === "high" ? "danger" : "informative"}
                shape="rounded"
              >
                {commitment.stakes === "high" ? "High stakes" : "Normal"}
              </Badge>
              <Badge color="warning" shape="rounded">
                {commitment.tier}
              </Badge>
              <Text size={200}>{formattedDate}</Text>
            </div>

            <div className={styles.section}>
              <Text className={styles.label}>Original promise</Text>
              <div className={styles.snippet}>&ldquo;{commitment.source_snippet}&rdquo;</div>
            </div>

            <div className={styles.section}>
              <Text className={styles.label}>Follow-up draft</Text>
              {loadingDraft ? (
                <Spinner size="small" label="Generating draft..." />
              ) : (
                <Textarea
                  className={styles.draftArea}
                  textarea={{ className: styles.draftTextarea }}
                  value={draft}
                  onChange={(_, d) => setDraft(d.value)}
                  placeholder="Draft will appear here..."
                  resize="vertical"
                />
              )}
            </div>

            {error && (
              <Text className={styles.errorText} size={200}>
                {error}
              </Text>
            )}
          </DialogContent>
          <DialogActions>
            <DialogTrigger disableButtonEnhancement>
              <Button appearance="secondary" onClick={onClose}>
                Cancel
              </Button>
            </DialogTrigger>
            <Button
              appearance="primary"
              onClick={handleSend}
              disabled={sending || loadingDraft || !draft}
            >
              {sending ? <Spinner size="tiny" /> : "Send"}
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </Dialog>
  );
}
