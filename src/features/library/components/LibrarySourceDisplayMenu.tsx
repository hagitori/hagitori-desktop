import { Grid2X2, List, MoreVertical } from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";
import type { LibrarySourceViewMode } from "@/features/library/types";

interface LibrarySourceDisplayMenuProps {
  isOpen: boolean;
  viewMode: LibrarySourceViewMode;
  gridColumns: number;
  menuRef: RefObject<HTMLDivElement | null>;
  onToggle: () => void;
  onViewModeChange: (mode: LibrarySourceViewMode) => void;
  onGridColumnsChange: (columns: number) => void;
}

export function LibrarySourceDisplayMenu({
  isOpen,
  viewMode,
  gridColumns,
  menuRef,
  onToggle,
  onViewModeChange,
  onGridColumnsChange,
}: LibrarySourceDisplayMenuProps) {
  const { t } = useTranslation();

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <Button
        variant="ghost"
        size="sm"
        icon={<MoreVertical size={16} strokeWidth={2} />}
        aria-label={t("library.viewOptions")}
        onClick={onToggle}
      />

      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-border bg-popover p-3 shadow-lg shadow-black/20">
          <div className="space-y-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
                {t("library.viewOptions")}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onViewModeChange("grid")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                    viewMode === "grid"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-popover-foreground hover:bg-muted",
                  )}
                >
                  <Grid2X2 size={14} strokeWidth={2} />
                  {t("library.gridView")}
                </button>

                <button
                  type="button"
                  onClick={() => onViewModeChange("list")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                    viewMode === "list"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-popover-foreground hover:bg-muted",
                  )}
                >
                  <List size={14} strokeWidth={2} />
                  {t("library.listView")}
                </button>
              </div>
            </div>

            <div
              className={cn(
                "rounded-lg border border-border bg-background/60 p-3 transition-opacity",
                viewMode === "list" && "opacity-50",
              )}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <label
                  htmlFor="library-source-grid-columns"
                  className="text-sm font-medium text-popover-foreground"
                >
                  {t("library.cardsPerRow")}
                </label>
                <span className="text-sm font-semibold text-primary">
                  {gridColumns}
                </span>
              </div>

              <input
                id="library-source-grid-columns"
                type="range"
                min={2}
                max={8}
                step={1}
                value={gridColumns}
                onChange={(event) => onGridColumnsChange(Number(event.target.value))}
                disabled={viewMode === "list"}
                className="w-full accent-[hsl(var(--primary))]"
              />

              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground/70">
                <span>2</span>
                <span>8</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
