import type { CSSProperties } from "react";
import { ArrowLeft, BookOpen } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { LibrarySourceDisplayMenu } from "@/features/library/components/LibrarySourceDisplayMenu";
import { LibrarySourceGridCard } from "@/features/library/components/LibrarySourceGridCard";
import { LibrarySourceListItem } from "@/features/library/components/LibrarySourceListItem";
import { useLibrarySourcePageModel } from "@/features/library/hooks/useLibrarySourcePageModel";

export default function LibrarySourcePage() {
  const {
    t,
    navigate,
    displayName,
    mangaList,
    viewMode,
    gridColumns,
    effectiveGridColumns,
    showDisplayMenu,
    displayMenuRef,
    handleOpenManga,
    handleRemove,
    handleToggleDisplayMenu,
    handleViewModeChange,
    handleGridColumnsChange,
  } = useLibrarySourcePageModel();

  return (
    <div className="flex h-full flex-col">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="mb-6 flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={2} />
        {t("library.title")}
      </button>

      <div className="mb-6 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("library.mangaCount", { count: mangaList.length })}
          </p>
        </div>

        <LibrarySourceDisplayMenu
          isOpen={showDisplayMenu}
          viewMode={viewMode}
          gridColumns={gridColumns}
          menuRef={displayMenuRef}
          onToggle={handleToggleDisplayMenu}
          onViewModeChange={handleViewModeChange}
          onGridColumnsChange={handleGridColumnsChange}
        />
      </div>

      {mangaList.length === 0 ? (
        <div className="mt-8 flex-1">
          <EmptyState
            icon={
              <BookOpen
                size={28}
                strokeWidth={1.5}
                className="text-muted-foreground/50"
              />
            }
            title={t("library.empty")}
          />
        </div>
      ) : viewMode === "grid" ? (
        <div
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${effectiveGridColumns}, minmax(0, 1fr))`,
          } as CSSProperties}
        >
          {mangaList.map((entry) => (
            <LibrarySourceGridCard
              key={entry.manga.id}
              entry={entry}
              chapterCountLabel={(count) => t("library.chapterCount", { count })}
              onOpenManga={handleOpenManga}
              onRemove={handleRemove}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {mangaList.map((entry) => (
            <LibrarySourceListItem
              key={entry.manga.id}
              entry={entry}
              chapterCountLabel={(count) => t("library.chapterCount", { count })}
              lastUpdatedLabel={t("library.lastUpdated")}
              onOpenManga={handleOpenManga}
              onRemove={handleRemove}
            />
          ))}
        </div>
      )}
    </div>
  );
}
