// Client-side board configuration: the columns (name + color) and where each
// card sits. Persisted in localStorage so the user can rename columns, recolor
// them, and add/remove columns without any backend change.
//
// Card placement is seeded from the server-computed `tier` (P0..P3) the first
// time a card is seen, then the user's drag decisions take over. Dragging onto a
// default tier column (id P0..P3) is also mirrored to the server via setTier so
// the engine + email nudge stay consistent; custom columns are local-only.

export interface BoardColumn {
  id: string; // stable key (P0..P3 for defaults, "col_*" for custom)
  title: string; // editable display name
  color: string; // hex accent
}

const COLUMNS_KEY = "msclick.columns.v2";
const PLACEMENT_KEY = "msclick.placement.v2";

export const TIER_IDS = ["P0", "P1", "P2", "P3"] as const;

export const DEFAULT_COLUMNS: BoardColumn[] = [
  { id: "P0", title: "Overdue · Today", color: "#ff5a52" },
  { id: "P1", title: "This Week", color: "#f5a623" },
  { id: "P2", title: "High Stakes", color: "#5e9eff" },
  { id: "P3", title: "Backlog", color: "#9aa0a6" },
];

// A palette to cycle through when the user adds a new column.
export const COLUMN_PALETTE = [
  "#ff5a52",
  "#f5a623",
  "#5e9eff",
  "#9aa0a6",
  "#34c759",
  "#af52de",
  "#ff8fab",
  "#30d0c6",
];

export function isTierId(id: string): boolean {
  return (TIER_IDS as readonly string[]).includes(id);
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / disabled — non-fatal, config just won't persist */
  }
}

export function loadColumns(): BoardColumn[] {
  const cols = read<BoardColumn[]>(COLUMNS_KEY, DEFAULT_COLUMNS);
  // Guard against a corrupted/empty array.
  if (!Array.isArray(cols) || cols.length === 0) return [...DEFAULT_COLUMNS];
  return cols.filter(
    (c) => c && typeof c.id === "string" && typeof c.title === "string"
  );
}

export function saveColumns(cols: BoardColumn[]): void {
  write(COLUMNS_KEY, cols);
}

export function loadPlacement(): Record<string, string> {
  return read<Record<string, string>>(PLACEMENT_KEY, {});
}

export function savePlacement(map: Record<string, string>): void {
  write(PLACEMENT_KEY, map);
}

let _seq = 0;
export function newColumnId(): string {
  _seq += 1;
  // Uniqueness only needs to hold within a session of clicks; combine a
  // monotonic counter with a random suffix.
  return `col_${_seq}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

/**
 * Resolve which column a card belongs to, given the current columns, the saved
 * placement overrides, and the server tier as the seed. Always returns a valid
 * column id that exists in `columns`.
 */
export function resolveColumnId(
  columns: BoardColumn[],
  placement: Record<string, string>,
  cardId: string,
  serverTier: string
): string {
  const exists = (id: string) => columns.some((c) => c.id === id);
  const override = placement[cardId];
  if (override && exists(override)) return override;
  if (exists(serverTier)) return serverTier;
  return columns[0]?.id ?? "P0";
}
