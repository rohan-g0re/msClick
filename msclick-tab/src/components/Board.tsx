import { Spinner, Text, makeStyles } from "@fluentui/react-components";
import { AddRegular, DismissRegular } from "@fluentui/react-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Commitment, getCommitments, setTier } from "../api/client";
import {
  type BoardColumn,
  COLUMN_PALETTE,
  isTierId,
  loadColumns,
  loadPlacement,
  newColumnId,
  resolveColumnId,
  saveColumns,
  savePlacement,
} from "../board/boardConfig";
import { CommitmentCard } from "./CommitmentCard";
import { FilterBar, type TierFilter } from "./FilterBar";

export interface BoardStats {
  open: number;
  dueNow: number;
  done: number;
  lastRefresh: number | null;
}

interface BoardProps {
  getToken: () => Promise<string>;
  refreshSignal: number; // increment to trigger a hard refresh
  onStats: (s: BoardStats) => void;
  onRefreshingChange?: (refreshing: boolean) => void;
}

type BoardState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; commitments: Commitment[] };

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
    overflow: "hidden",
  },
  column: {
    flex: "1 1 0",
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    borderRight: "1px solid var(--grid-line)",
    transition: "background-color 0.15s",
    ":last-child": { borderRight: "none" },
  },
  columnOver: {
    backgroundColor: "rgba(255,255,255,0.02)",
    boxShadow: "inset 0 0 0 1px var(--accent)",
  },
  columnHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    padding: "16px 14px 12px 18px",
    borderBottom: "1px solid var(--grid-line)",
    borderTop: "2px solid transparent", // per-column accent applied inline
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    minWidth: 0,
    flex: 1,
  },
  swatch: {
    position: "relative",
    width: "12px",
    height: "12px",
    borderRadius: "50%",
    flexShrink: 0,
    cursor: "pointer",
    border: "none",
    padding: 0,
    ":hover": { boxShadow: "0 0 0 3px rgba(255,255,255,0.12)" },
  },
  colorInput: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    opacity: 0,
    cursor: "pointer",
    border: "none",
    padding: 0,
  },
  titleInput: {
    flex: 1,
    minWidth: 0,
    background: "none",
    border: "1px solid transparent",
    borderRadius: "4px",
    padding: "3px 6px",
    margin: "-3px 0",
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "1.2px",
    textTransform: "uppercase",
    color: "var(--text-primary)",
    fontFamily: "var(--sans)",
    outline: "none",
    textOverflow: "ellipsis",
    ":hover": { border: "1px solid var(--grid-line)" },
    ":focus": {
      border: "1px solid var(--accent)",
      background: "rgba(255,255,255,0.03)",
    },
  },
  headerRight: { display: "flex", alignItems: "center", gap: "8px" },
  count: { fontSize: "15px", fontWeight: 600, fontFamily: "var(--mono)" },
  deleteBtn: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    border: "none",
    background: "none",
    borderRadius: "4px",
    color: "var(--text-dim)",
    cursor: "pointer",
    opacity: 0,
    transition: "opacity 0.12s, color 0.12s",
    ":hover": { color: "var(--accent)", background: "rgba(255,255,255,0.05)" },
  },
  cardList: {
    flex: 1,
    overflowY: "auto",
    overflowX: "hidden",
  },
  addColumn: {
    flex: "0 0 56px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    paddingTop: "16px",
  },
  addBtn: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "8px",
    width: "40px",
    padding: "10px 0",
    border: "1px dashed var(--grid-line)",
    borderRadius: "8px",
    background: "none",
    color: "var(--text-dim)",
    cursor: "pointer",
    fontSize: "20px",
    ":hover": { color: "var(--text-primary)", border: "1px dashed var(--text-dim)" },
  },
  center: {
    display: "flex",
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "column",
    gap: "12px",
  },
  errorText: {
    color: "var(--accent)",
    textAlign: "center",
    maxWidth: "440px",
  },
  emptyCol: {
    color: "var(--text-dim)",
    fontSize: "12px",
    textAlign: "center",
    paddingTop: "28px",
  },
  emptyBoard: { color: "var(--text-muted)" },
});

export function Board({
  getToken,
  refreshSignal,
  onStats,
  onRefreshingChange,
}: BoardProps) {
  const styles = useStyles();
  const [state, setState] = useState<BoardState>({ kind: "loading" });
  const [tierFilter, setTierFilter] = useState<TierFilter>("All");
  const [searchText, setSearchText] = useState("");
  const [dragOverCol, setDragOverCol] = useState<string | null>(null);
  const [columns, setColumns] = useState<BoardColumn[]>(() => loadColumns());
  const [placement, setPlacement] = useState<Record<string, string>>(() =>
    loadPlacement()
  );
  const draggingIdRef = useRef<string | null>(null);
  const isHardRefresh = useRef(false);

  const reportStats = useCallback(
    (commitments: Commitment[], lastRefresh: number | null) => {
      const open = commitments.filter((c) => c.status === "open");
      onStats({
        open: open.length,
        dueNow: open.filter((c) => c.tier === "P0").length,
        done: commitments.filter((c) => c.status === "done").length,
        lastRefresh,
      });
    },
    [onStats]
  );

  const loadCommitments = useCallback(
    async (hard = false) => {
      setState((prev) => (prev.kind === "ready" ? prev : { kind: "loading" }));
      if (hard) onRefreshingChange?.(true);
      try {
        const token = await getToken();
        const res = await getCommitments(token, hard);
        setState({ kind: "ready", commitments: res.commitments });
        reportStats(res.commitments, res.last_refresh);
      } catch (err) {
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        if (hard) onRefreshingChange?.(false);
      }
    },
    [getToken, reportStats, onRefreshingChange]
  );

  // Keep a ref to the latest loadCommitments so the effects below can fire it
  // without listing it as a dependency. Depending on its identity would re-run
  // the effects on every render and create an infinite fetch loop.
  const loadCommitmentsRef = useRef(loadCommitments);
  loadCommitmentsRef.current = loadCommitments;

  // Initial load — exactly once on mount.
  useEffect(() => {
    void loadCommitmentsRef.current(false);
  }, []);

  // Hard refresh only when the refresh signal actually increments.
  useEffect(() => {
    if (isHardRefresh.current) {
      void loadCommitmentsRef.current(true);
    } else {
      isHardRefresh.current = true; // skip the very first signal (init)
    }
  }, [refreshSignal]);

  // Persist the board layout whenever it changes. Doing this in effects (rather
  // than inside the state updaters) guarantees a single, reliable write per
  // change — StrictMode double-invokes updaters, so side effects don't belong
  // there.
  useEffect(() => {
    saveColumns(columns);
  }, [columns]);
  useEffect(() => {
    savePlacement(placement);
  }, [placement]);

  const handleDone = useCallback(
    (id: string) => {
      setState((prev) => {
        if (prev.kind !== "ready") return prev;
        const commitments = prev.commitments.map((c) =>
          c.id === id ? { ...c, status: "done" as const } : c
        );
        reportStats(commitments, null);
        return { ...prev, commitments };
      });
    },
    [reportStats]
  );

  // ----- column editing ----- (persistence handled by the effects above)
  const updateColumn = useCallback((id: string, patch: Partial<BoardColumn>) => {
    setColumns((cols) =>
      cols.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  }, []);

  const addColumn = useCallback(() => {
    setColumns((cols) => [
      ...cols,
      {
        id: newColumnId(),
        title: "New column",
        color: COLUMN_PALETTE[cols.length % COLUMN_PALETTE.length],
      },
    ]);
  }, []);

  const deleteColumn = useCallback((id: string) => {
    setColumns((cols) =>
      cols.length <= 1 ? cols : cols.filter((c) => c.id !== id)
    );
  }, []);

  // ----- drag and drop between columns -----
  const handleDrop = useCallback(
    async (colId: string) => {
      const id = draggingIdRef.current;
      if (!id) return;
      setPlacement((prev) => {
        const next = { ...prev, [id]: colId };
        savePlacement(next);
        return next;
      });
      // Mirror to the server only for the built-in tier columns, so the engine
      // and the email nudge stay consistent. Custom columns are local-only.
      if (isTierId(colId)) {
        try {
          const token = await getToken();
          await setTier(token, id, colId);
        } catch {
          /* placement already applied locally; server sync is best-effort */
        }
      }
    },
    [getToken]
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

  return (
    <div className={styles.root}>
      <FilterBar
        tierFilter={tierFilter}
        onTierFilterChange={setTierFilter}
        searchText={searchText}
        onSearchTextChange={setSearchText}
      />
      {openCommitments.length === 0 ? (
        <div className={styles.center}>
          <Text size={500} className={styles.emptyBoard}>
            No open commitments — you&apos;re all caught up.
          </Text>
        </div>
      ) : (
        <div className={styles.columns}>
          {columns.map((col) => {
            const cards = filtered.filter(
              (c) =>
                resolveColumnId(columns, placement, c.id, c.tier) === col.id
            );
            const isOver = dragOverCol === col.id;
            return (
              <div
                key={col.id}
                className={`${styles.column} ${isOver ? styles.columnOver : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverCol(null);
                  void handleDrop(col.id);
                }}
              >
                <div
                  className={styles.columnHeader}
                  style={{ borderTopColor: col.color }}
                  onMouseEnter={(e) => {
                    const btn = e.currentTarget.querySelector(
                      "[data-del]"
                    ) as HTMLElement | null;
                    if (btn) btn.style.opacity = "1";
                  }}
                  onMouseLeave={(e) => {
                    const btn = e.currentTarget.querySelector(
                      "[data-del]"
                    ) as HTMLElement | null;
                    if (btn) btn.style.opacity = "0";
                  }}
                >
                  <span className={styles.titleWrap}>
                    <span
                      className={styles.swatch}
                      style={{ backgroundColor: col.color }}
                      title="Change color"
                    >
                      <input
                        type="color"
                        className={styles.colorInput}
                        value={col.color}
                        onChange={(e) =>
                          updateColumn(col.id, { color: e.target.value })
                        }
                        aria-label="Column color"
                      />
                    </span>
                    <input
                      className={styles.titleInput}
                      value={col.title}
                      spellCheck={false}
                      onChange={(e) =>
                        updateColumn(col.id, { title: e.target.value })
                      }
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label="Column name"
                    />
                  </span>
                  <span className={styles.headerRight}>
                    <span className={styles.count} style={{ color: col.color }}>
                      {String(cards.length).padStart(2, "0")}
                    </span>
                    {columns.length > 1 && (
                      <button
                        data-del
                        className={styles.deleteBtn}
                        onClick={() => deleteColumn(col.id)}
                        title="Delete column"
                        aria-label="Delete column"
                      >
                        <DismissRegular fontSize={14} />
                      </button>
                    )}
                  </span>
                </div>
                <div className={styles.cardList}>
                  {cards.length === 0 ? (
                    <div className={styles.emptyCol}>—</div>
                  ) : (
                    cards.map((c) => (
                      <CommitmentCard
                        key={c.id}
                        commitment={c}
                        columnTitle={col.title}
                        columnColor={col.color}
                        getToken={getToken}
                        onDone={handleDone}
                        onDragStart={(id) => {
                          draggingIdRef.current = id;
                        }}
                      />
                    ))
                  )}
                </div>
              </div>
            );
          })}
          <div className={styles.addColumn}>
            <button
              className={styles.addBtn}
              onClick={addColumn}
              title="Add column"
              aria-label="Add column"
            >
              <AddRegular fontSize={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
