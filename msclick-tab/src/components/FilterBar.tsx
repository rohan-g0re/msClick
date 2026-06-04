import {
  Input,
  ToggleButton,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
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
    gap: tokens.spacingHorizontalM,
    alignItems: "center",
    flexWrap: "wrap",
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalL}`,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  tierGroup: {
    display: "flex",
    gap: tokens.spacingHorizontalXS,
  },
  search: {
    minWidth: "200px",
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
          <ToggleButton
            key={t}
            size="small"
            checked={tierFilter === t}
            onClick={() => onTierFilterChange(t)}
            appearance={tierFilter === t ? "primary" : "subtle"}
          >
            {t}
          </ToggleButton>
        ))}
      </div>
      <Input
        className={styles.search}
        size="small"
        placeholder="Search recipient or commitment..."
        contentBefore={<SearchRegular />}
        value={searchText}
        onChange={(_, d) => onSearchTextChange(d.value)}
      />
    </div>
  );
}
