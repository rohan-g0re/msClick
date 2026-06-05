import {
  Card,
  CardHeader,
  Text,
  Badge,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { useState } from "react";
import { type Commitment } from "../api/client";
import { dueState, formatDueDate } from "../utils/date";
import { CardDetail } from "./CardDetail";

interface CommitmentCardProps {
  commitment: Commitment;
  getToken: () => Promise<string>;
  onDone: (id: string) => void;
  onDragStart: (id: string) => void;
}

const useStyles = makeStyles({
  card: {
    marginBottom: tokens.spacingVerticalS,
    cursor: "grab",
    "&:active": {
      cursor: "grabbing",
    },
  },
  meta: {
    display: "flex",
    gap: tokens.spacingHorizontalXS,
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: tokens.spacingVerticalXS,
  },
  what: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    display: "block",
    marginBottom: tokens.spacingVerticalXS,
  },
  recipient: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground2,
  },
  dueDate: {
    fontSize: tokens.fontSizeBase100,
    color: tokens.colorNeutralForeground3,
  },
});

export function CommitmentCard({
  commitment,
  getToken,
  onDone,
  onDragStart,
}: CommitmentCardProps) {
  const styles = useStyles();
  const [detailOpen, setDetailOpen] = useState(false);

  const formattedDate = commitment.due_date
    ? formatDueDate(commitment.due_date)
    : null;

  // Date-only, local: "due today" is NOT overdue.
  const state = commitment.due_date ? dueState(commitment.due_date) : null;

  return (
    <>
      <Card
        className={styles.card}
        onClick={() => setDetailOpen(true)}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData("commitmentId", commitment.id);
          onDragStart(commitment.id);
        }}
      >
        <CardHeader
          header={
            <div>
              <Text className={styles.what}>{commitment.what}</Text>
              <Text className={styles.recipient}>{commitment.recipient}</Text>
            </div>
          }
          description={
            <div className={styles.meta}>
              {commitment.stakes === "high" && (
                <Badge color="danger" shape="rounded" size="small">
                  High stakes
                </Badge>
              )}
              {formattedDate && (
                <Badge
                  color={
                    state === "overdue"
                      ? "danger"
                      : state === "today"
                      ? "warning"
                      : "subtle"
                  }
                  shape="rounded"
                  size="small"
                >
                  {state === "overdue"
                    ? `Overdue · ${formattedDate}`
                    : state === "today"
                    ? `Today · ${formattedDate}`
                    : formattedDate}
                </Badge>
              )}
            </div>
          }
        />
      </Card>
      <CardDetail
        commitment={commitment}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        getToken={getToken}
        onDone={onDone}
      />
    </>
  );
}
