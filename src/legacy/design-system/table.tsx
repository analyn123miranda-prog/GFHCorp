// GFH Corp unified design system — table pattern (§4.6)
// Sortable column headers with a shared sort icon, checkbox row-select for
// bulk actions, hover-highlighted rows (no zebra striping), pagination
// footer, empty state, and a search + filter-chip bar above it.
import { Children, isValidElement, useMemo, useState, type ReactNode } from "react";
import { color, font, radius } from "./tokens";
import { IconSearch, IconSort, IconClose, IconChevron } from "./icons";
import { EmptyState } from "./primitives";
import { Select } from "./inputs";

// ─── Search input ───────────────────────────────────────────────────────

export function SearchInput({ value, onChange, placeholder = "Search…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div style={{ position: "relative", flex: "1 1 240px", minWidth: 200 }}>
      <span style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: color.gfa300 }}>
        <IconSearch size={15} />
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        style={{
          width: "100%",
          padding: "8px 12px 8px 34px",
          fontFamily: font.sans,
          fontSize: 13,
          border: `1.5px solid ${color.gfa100}`,
          borderRadius: radius.control,
          outline: "none",
          color: color.ink,
        }}
      />
    </div>
  );
}

// ─── Filter chip + bar ──────────────────────────────────────────────────

export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontFamily: font.sans,
        fontSize: 12,
        fontWeight: 500,
        color: color.gfa800,
        background: color.gfa50,
        border: `1px solid ${color.gfa100}`,
        borderRadius: radius.pill,
        padding: "4px 6px 4px 12px",
      }}
    >
      {label}
      <button onClick={onRemove} aria-label={`Remove ${label} filter`} style={{ background: "none", border: "none", cursor: "pointer", color: color.gfa300, display: "flex", padding: 2 }}>
        <IconClose size={11} />
      </button>
    </span>
  );
}

// Select is width:100% (right for forms), so inside this wrapping flex row each
// dropdown would claim a full line. FilterBar gives every Select its own
// bounded slot; the search box keeps its own flexible sizing.
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", marginBottom: 16 }}>
      {Children.map(children, (child) => (isValidElement(child) && child.type === Select ? <div style={{ flex: "0 1 190px", minWidth: 150 }}>{child}</div> : child))}
    </div>
  );
}

// ─── Table ──────────────────────────────────────────────────────────────

export type Column<T> = {
  key: string;
  label: string;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  width?: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
};

export function Table<T extends { id: string | number }>({
  columns,
  rows,
  onRowClick,
  selectable = false,
  selectedIds,
  onSelectionChange,
  pageSize = 8,
  emptyMessage = "No results match your filters.",
  bulkActions,
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  selectedIds?: Set<T["id"]>;
  onSelectionChange?: (ids: Set<T["id"]>) => void;
  pageSize?: number;
  emptyMessage?: string;
  bulkActions?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sorted = useMemo(() => {
    if (!sortKey) return rows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return rows;
    const withKey = col.sortValue;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = withKey(a);
      const bv = withKey(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [rows, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const pageRows = sorted.slice((page - 1) * pageSize, page * pageSize);
  const selected = selectedIds ?? new Set<T["id"]>();

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function toggleRow(id: T["id"]) {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  function toggleAll() {
    if (!onSelectionChange) return;
    if (selected.size === pageRows.length) onSelectionChange(new Set());
    else onSelectionChange(new Set(pageRows.map((r) => r.id)));
  }

  if (rows.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div>
      {selectable && selected.size > 0 && bulkActions && (
        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 14px", background: color.gfa50, borderRadius: radius.control, marginBottom: 10 }}>
          <span style={{ fontFamily: font.sans, fontSize: 12.5, fontWeight: 600, color: color.gfa800 }}>{selected.size} selected</span>
          {bulkActions}
        </div>
      )}
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: font.sans, fontSize: 13 }}>
          <thead>
            <tr>
              {selectable && (
                <th style={{ padding: "10px 12px", width: 32 }}>
                  <input type="checkbox" checked={pageRows.length > 0 && selected.size === pageRows.length} onChange={toggleAll} style={{ accentColor: color.gfa500, cursor: "pointer" }} />
                </th>
              )}
              {columns.map((c) => (
                <th
                  key={c.key}
                  onClick={c.sortable ? () => toggleSort(c.key) : undefined}
                  style={{
                    textAlign: c.align ?? "left",
                    padding: "10px 12px",
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: 0.3,
                    textTransform: "uppercase",
                    color: color.gfa300,
                    borderBottom: `1px solid ${color.gfa100}`,
                    cursor: c.sortable ? "pointer" : "default",
                    userSelect: "none",
                    width: c.width,
                    whiteSpace: "nowrap",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                    {c.label}
                    {c.sortable && <IconSort dir={sortKey === c.key ? sortDir : "none"} />}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onRowClick?.(row)}
                style={{ cursor: onRowClick ? "pointer" : "default", transition: "background 150ms ease" }}
                onMouseEnter={(e) => (e.currentTarget.style.background = color.gfa50)}
                onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              >
                {selectable && (
                  <td style={{ padding: "11px 12px", borderBottom: `1px solid ${color.gfa50}` }} onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" checked={selected.has(row.id)} onChange={() => toggleRow(row.id)} style={{ accentColor: color.gfa500, cursor: "pointer" }} />
                  </td>
                )}
                {columns.map((c) => (
                  <td key={c.key} style={{ padding: "11px 12px", textAlign: c.align ?? "left", borderBottom: `1px solid ${color.gfa50}`, color: color.ink }}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} onChange={setPage} totalRows={sorted.length} pageSize={pageSize} />
    </div>
  );
}

export function Pagination({ page, totalPages, onChange, totalRows, pageSize }: { page: number; totalPages: number; onChange: (p: number) => void; totalRows: number; pageSize: number }) {
  if (totalPages <= 1) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalRows);
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 14, fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>
      <span>
        Showing {start}–{end} of {totalRows}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <PageButton onClick={() => onChange(Math.max(1, page - 1))} disabled={page === 1}>
          <IconChevron dir="left" size={12} />
        </PageButton>
        <span style={{ padding: "0 8px", color: color.gfa800, fontWeight: 600 }}>
          {page} / {totalPages}
        </span>
        <PageButton onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page === totalPages}>
          <IconChevron dir="right" size={12} />
        </PageButton>
      </div>
    </div>
  );
}

function PageButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        width: 28,
        height: 28,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        border: `1px solid ${color.gfa100}`,
        borderRadius: radius.control,
        background: color.white,
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.4 : 1,
        color: color.gfa800,
      }}
    >
      {children}
    </button>
  );
}
