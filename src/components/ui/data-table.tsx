"use client";

import * as React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Input } from "./input";
import { EmptyState } from "./empty-state";
import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  className?: string;
  render: (row: T) => React.ReactNode;
}

export interface DataTableFilterOption {
  value: string;
  label: string;
}

export interface DataTableProps<T extends { id: string }> {
  data: T[];
  columns: DataTableColumn<T>[];
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  filterLabel?: string;
  filterOptions?: DataTableFilterOption[];
  filterPredicate?: (row: T, filterValue: string) => boolean;
  rowActions?: (row: T) => React.ReactNode;
  maxHeightClass?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  className?: string;
}

export function DataTable<T extends { id: string }>({
  data,
  columns,
  searchPlaceholder = "Filter rows…",
  searchFilter,
  filterLabel = "Status",
  filterOptions,
  filterPredicate,
  rowActions,
  maxHeightClass = "max-h-[480px]",
  emptyTitle = "No matching records",
  emptyDescription = "Try clearing your search query or adjusting the active filter.",
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = React.useState("");
  const [activeFilter, setActiveFilter] = React.useState("all");

  const filtered = React.useMemo(() => {
    return data.filter((row) => {
      const q = query.trim().toLowerCase();
      if (q && searchFilter && !searchFilter(row, q)) return false;
      if (activeFilter !== "all" && filterPredicate && !filterPredicate(row, activeFilter)) {
        return false;
      }
      return true;
    });
  }, [data, query, activeFilter, searchFilter, filterPredicate]);

  return (
    <div
      className={cn(
        "surface-card overflow-hidden rounded-card border border-border-subtle",
        className,
      )}
    >
      {(searchFilter || filterOptions) && (
        <div className="flex flex-col gap-3 border-b border-border-subtle px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          {searchFilter ? (
            <div className="w-full sm:max-w-xs">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                leadingIcon={<Search className="h-3.5 w-3.5" strokeWidth={1.5} />}
                aria-label={searchPlaceholder}
              />
            </div>
          ) : (
            <div />
          )}

          {filterOptions && filterOptions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-fg-secondary">
                <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.5} />
                {filterLabel}:
              </span>
              <button
                type="button"
                onClick={() => setActiveFilter("all")}
                className={cn(
                  "rounded-pill px-3 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer",
                  activeFilter === "all"
                    ? "surface-neu-inset text-accent"
                    : "text-fg-secondary hover:bg-accent-soft hover:text-fg-primary",
                )}
              >
                All
              </button>
              {filterOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setActiveFilter(opt.value)}
                  className={cn(
                    "rounded-pill px-3 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer",
                    activeFilter === opt.value
                      ? "surface-neu-inset text-accent"
                      : "text-fg-secondary hover:bg-accent-soft hover:text-fg-primary",
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            variant="inbox"
            title={emptyTitle}
            description={emptyDescription}
            action={
              (query || activeFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setActiveFilter("all");
                  }}
                  className="surface-neu-button rounded-control px-3.5 py-1.5 text-xs font-medium text-fg-primary cursor-pointer"
                >
                  Reset filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className={cn("overflow-auto", maxHeightClass)}>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr className="border-b border-border-subtle">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    className={cn(
                      "px-6 py-3.5 text-xs font-medium tracking-[0.06em] text-fg-secondary uppercase",
                      col.align === "right" && "text-right",
                      col.className,
                    )}
                  >
                    {col.header}
                  </th>
                ))}
                {rowActions && (
                  <th
                    scope="col"
                    className="px-6 py-3.5 text-right text-xs font-medium tracking-[0.06em] text-fg-secondary uppercase"
                  >
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.map((row) => (
                <tr
                  key={row.id}
                  className="group h-[60px] transition-colors duration-150 hover:bg-accent-soft"
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-6 py-3 text-sm text-fg-primary",
                        col.align === "right" && "text-right tabular-nums",
                        col.className,
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                  {rowActions && (
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1 opacity-85 transition-opacity duration-150 group-hover:opacity-100">
                        {rowActions(row)}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
