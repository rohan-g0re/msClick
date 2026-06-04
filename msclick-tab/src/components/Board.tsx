import {
  Spinner,
  Text,
  makeStyles,
  tokens,
  Badge,
} from "@fluentui/react-components";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type Commitment,
  getCommitments,
  setTier,
} from "../api/client";
import { CommitmentCard } from "./CommitmentCard";
import { FilterBar, type TierFilter } from "./FilterBar";

interface BoardProps {
  getToken: () => Promise<string>;
  refreshSignal: number; // increment to trigger a hard refresh
}

type BoardState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; commitments: Commitment[] };

const TIERS: ("P0" | "P1" | "P2" | "P3")[] = ["P0", "P1", "P2", "P3"];

const TIER_COLORS: Record<string, string> = {
  P0: "#C4314B",
  P1: "#D83B01",
  P2: "#0078D4",
  P3: "#6264A7",
};

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    overflow: "hidden",
  },
  columns: {
    display: "flex",
    flex: 1,
    gap: tokens.spacingHorizontalM,
    padding: tokens.spacingHorizontalL,
    overflowX: "auto",
    overflowY: "hidden",
  },
  column: {
    flex: "0 0 260px",
    display: "flex",
    flexDirection: "column",
    backgroundColor: tokens.colorNeutralBackground2,
    borderRadius: tokens.borderRadiusMedium,
    padding: tokens.spacingHorizontalM,
    overflowY: "auto",
    minHeight: "200px",
    transition: "background-color 0.15s",
  },
  columnOver: {
    backgroundColor: tokens.colorNeutralBackground3,
    outline: `2px dashed ${tokens.colorBrandStroke1}`,
  },
  columnHeader: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalXS,
    marginBottom: tokens.spacingVerticalM,
  },
  columnTitle: {
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase400,
  },
  center: {
    display: "flex",
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
  },
  errorText: {
    color: tokens.colorPaletteRedForeground1,
    textAlign: "center",
    maxWidth: "400px",
  },
  emptyCol: {
    color: tokens.colorNeutralForeground4,
    fontSize: tokens.fontSizeBase200,
    textAlign: "center",
    paddingTop: tokens.spacingVerticalL,
  },
});

export function Board({ getToken, refreshSignal }: BoardProps) {
  const styles = useStyles();
  const [state, setState] = useState<BoardState>({ kind: "loading" });
  const [tierFilter, setTierFilter] = useState<TierFilter>("All");
  const [searchText, setSearchText] = useState("");
  const [dragOverTier, setDragOverTier] = useState<string | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const isHardRefresh = useRef(false);

  const loadCommitments = useCallback(
    async (hard = false) => {
      setState((prev) =>
        prev.kind === "ready" ? prev : { kind: "loading" }
      );
      try {
        const token = await getToken();
        const res = await getCommitments(token, hard);
        setState({ kind: "ready", commitments: res.commitments });
      } catch (err) {
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      }
    },
    [getToken]
  );

  // Initial load (fetch-on-mount; setState happens after the await inside)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadCommitments(false);
  }, [loadCommitments]);

  // Hard refresh when signal increments
  useEffect(() => {
    if (isHardRefresh.current) {
      loadCommitments(true);
    } else {
      isHardRefresh.current = true; // skip the very first signal (it's 0 → init)
    }
  }, [refreshSignal, loadCommitments]);

  const handleDone = useCallback((id: string) => {
    setState((prev) => {
      if (prev.kind !== "ready") return prev;
      return {
        ...prev,
        commitments: prev.commitments.map((c) =>
          c.id === id ? { ...c, status: "done" as const } : c
        ),
      };
    });
  }, []);

  const handleDrop = useCallback(
    async (newTier: "P0" | "P1" | "P2" | "P3") => {
      const id = draggingIdRef.current;
      if (!id) return;
      // Optimistic update
      setState((prev) => {
        if (prev.kind !== "ready") return prev;
        return {
          ...prev,
          commitments: prev.commitments.map((c) =>
            c.id === id ? { ...c, tier: newTier } : c
          ),
        };
      });
      try {
        const token = await getToken();
        const updated = await setTier(token, id, newTier);
        setState((prev) => {
          if (prev.kind !== "ready") return prev;
          return {
            ...prev,
            commitments: prev.commitments.map((c) =>
              c.id === updated.id ? updated : c
            ),
          };
        });
      } catch {
        // Rollback: reload
        loadCommitments(false);
      }
    },
    [getToken, loadCommitments]
  );

  if (state.kind === "loading") {
    return (
      <div className={styles.center}>
        <Spinner label="Loading commitments..." />
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className={styles.center}>
        <Text className={styles.errorText}>{state.message}</Text>
      </div>
    );
  }

  const openCommitments = state.commitments.filter((c) => c.status === "open");

  const filtered = openCommitments.filter((c) => {
    if (tierFilter !== "All" && c.tier !== tierFilter) return false;
    if (searchText) {
      const q = searchText.toLowerCase();
      if (
        !c.what.toLowerCase().includes(q) &&
        !c.recipient.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const totalOpen = openCommitments.length;

  return (
    <div className={styles.root}>
      <FilterBar
        tierFilter={tierFilter}
        onTierFilterChange={setTierFilter}
        searchText={searchText}
        onSearchTextChange={setSearchText}
      />
      {totalOpen === 0 ? (
        <div className={styles.center}>
          <Text size={500}>No open commitments — you&apos;re all caught up!</Text>
        </div>
      ) : (
        <div className={styles.columns}>
          {TIERS.map((tier) => {
            const cards = filtered.filter((c) => c.tier === tier);
            const isOver = dragOverTier === tier;
            return (
              <div
                key={tier}
                className={`${styles.column} ${isOver ? styles.columnOver : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverTier(tier);
                }}
                onDragLeave={() => setDragOverTier(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverTier(null);
                  void handleDrop(tier);
                }}
              >
                <div className={styles.columnHeader}>
                  <Badge
                    style={{ backgroundColor: TIER_COLORS[tier], color: "#fff" }}
                    shape="rounded"
                  >
                    {tier}
                  </Badge>
                  <Text className={styles.columnTitle}>
                    {tier === "P0"
                      ? "Overdue / Today"
                      : tier === "P1"
                      ? "This Week"
                      : tier === "P2"
                      ? "High Stakes"
                      : "Backlog"}
                  </Text>
                  <Text size={200} style={{ marginLeft: "auto", color: tokens.colorNeutralForeground3 }}>
                    {cards.length}
                  </Text>
                </div>
                {cards.length === 0 ? (
                  <Text className={styles.emptyCol}>Drop cards here</Text>
                ) : (
                  cards.map((c) => (
                    <CommitmentCard
                      key={c.id}
                      commitment={c}
                      getToken={getToken}
                      onDone={handleDone}
                      onDragStart={(id) => {
                        draggingIdRef.current = id;
                      }}
                    />
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
