import { ArrowLeft, RefreshCw } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { ChapterList } from "@/features/library/components/ChapterList";
import { useMangaChaptersPageModel } from "@/features/library/hooks/useMangaChaptersPageModel";

export default function MangaChaptersPage() {
  const {
    t,
    manga,
    details,
    sourceDisplayName,
    updateError,
    isUpdating,
    chapters,
    sortedChapters,
    scanlators,
    scanlatorFilter,
    sortAsc,
    selectedCount,
    handleBack,
    handleToggleChapter,
    handleSelectAll,
    handleInvertSelection,
    handleToggleSort,
    handleScanlatorFilterChange,
    handleDownload,
    handleUpdate,
  } = useMangaChaptersPageModel();

  if (!manga) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("common.error")}</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <button
        type="button"
        onClick={handleBack}
        className="mb-4 flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={2} />
        {t("common.back")}
      </button>

      <div className="mb-4 shrink-0 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
              {sourceDisplayName || manga.source}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
              {manga.name}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("manga.availableChapters", { count: chapters.length })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {details?.status && (
              <Badge variant="primary" size="md">
                {details.status}
              </Badge>
            )}
            <Badge variant="default" size="md">
              {sourceDisplayName || manga.source}
            </Badge>
            <Button
              variant="outline"
              size="sm"
              icon={
                <RefreshCw
                  size={14}
                  strokeWidth={2}
                  className={isUpdating ? "animate-spin" : ""}
                />
              }
              onClick={handleUpdate}
              disabled={isUpdating}
            >
              {isUpdating ? t("common.loading") : t("manga.update")}
            </Button>
          </div>
        </div>
      </div>

      {updateError && (
        <div className="mb-4 shrink-0 rounded-lg border border-[hsl(var(--danger))]/20 bg-[hsl(var(--danger))]/5 px-4 py-3 text-sm text-[hsl(var(--danger))]">
          {updateError}
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-border bg-card p-4">
        <ChapterList
          sortedChapters={sortedChapters}
          chapters={chapters}
          scanlators={scanlators}
          scanlatorFilter={scanlatorFilter}
          sortAsc={sortAsc}
          isUpdating={isUpdating}
          selectedCount={selectedCount}
          onToggleChapter={handleToggleChapter}
          onSelectAll={handleSelectAll}
          onInvertSelection={handleInvertSelection}
          onToggleSort={handleToggleSort}
          onScanlatorFilterChange={handleScanlatorFilterChange}
          onDownload={handleDownload}
        />
      </div>
    </div>
  );
}
