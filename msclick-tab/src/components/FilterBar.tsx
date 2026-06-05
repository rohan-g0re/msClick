import { makeStyles } from "@fluentui/react-components";
import { SearchRegular } from "@fluentui/react-icons";

export type TierFilter = "All" | "P0" | "P1" | "P2" | "P3";

interface FilterBarProps {
  tierFilter: TierFilter;
  onTierFilterChange: (t: TierFilter) => void;
  searchText: string;
  onSearchTextChange: (s: string) => void;
}

const TIERS: TierFilter[] = ["All", "P0", "P1", "P2", "P3"];

const useStyles = makeStyles({
  bar: {
    display: "flex",
    gap: "20px",
    alignItems: "center",
    padding: "10px 28px",
    borderBottom: "1px solid var(--grid-line)",
    flexShrink: 0,
  },
  tierGroup: { display: "flex", gap: "4px" },
  tier: {
    fontSize: "11px",
    letterSpacing: "1px",
    textTransform: "uppercase",
    color: "var(--text-muted)",
    background: "none",
    border: "1px solid transparent",
    borderRadius: "4px",
    padding: "5px 12px",
    cursor: "pointer",
    fontFamily: "var(--sans)",
    ":hover": { color: "var(--text-primary)" },
  },
  tierActive: {
    color: "var(--accent)",
    border: "1px solid var(--accent)",
    background: "var(--accent-dim)",
  },
  searchWrap: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flex: 1,
    maxWidth: "320px",
    padding: "6px 12px",
    border: "1px solid var(--grid-line)",
    borderRadius: "6px",
    color: "var(--text-muted)",
  },
  search: {
    flex: 1,
    background: "none",
    border: "none",
    outline: "none",
    color: "var(--text-primary)",
    fontSize: "13px",
    fontFamily: "var(--sans)",
    "::placeholder": { color: "var(--text-dim)" },
  },
});

export function FilterBar({
  tierFilter,
  onTierFilterChange,
  searchText,
  onSearchTextChange,
}: FilterBarProps) {
  const styles = useStyles();

  return (
    <div className={styles.bar}>
      <div className={styles.tierGroup}>
        {TIERS.map((t) => (
          <button
            key={t}
            className={`${styles.tier} ${tierFilter === t ? styles.tierActive : ""}`}
            onClick={() => onTierFilterChange(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className={styles.searchWrap}>
        <SearchRegular fontSize={16} />
        <input
          className={styles.search}
          placeholder="Search recipient or commitment..."
          value={searchText}
          onChange={(e) => onSearchTextChange(e.target.value)}
        />
      </div>
    </div>
  );
}
