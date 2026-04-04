import { BookOpen, Puzzle } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { useHomePageModel } from "@/features/home/hooks/useHomePageModel";
import { getCoverUrl } from "@/stores/library-store";

export default function HomePage() {
  const {
    t,
    sourceGroups,
    handleOpenSource,
  } = useHomePageModel();

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t("library.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("library.subtitle")}
        </p>
      </div>

      {sourceGroups.length === 0 ? (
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
            description={t("library.emptyHint")}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sourceGroups.map(({ sourceId, displayName, items }) => {
            const preview = items.slice(0, 3);

            return (
              <button
                key={sourceId}
                type="button"
                onClick={() => handleOpenSource(sourceId)}
                className="group rounded-xl border border-border bg-card p-4 text-left transition-colors duration-150 hover:border-primary/30 hover:bg-muted/40"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-foreground">
                      {displayName}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("library.mangaCount", { count: items.length })}
                    </p>
                  </div>
                  <Puzzle
                    size={16}
                    strokeWidth={2}
                    className="shrink-0 text-muted-foreground/55 transition-colors group-hover:text-primary"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {preview.map(({ manga }) => (
                    <div
                      key={manga.id}
                      className="aspect-[2/3] overflow-hidden rounded-md border border-border bg-muted"
                    >
                      {manga.cover ? (
                        <img
                          src={getCoverUrl(manga.cover)}
                          alt={manga.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <BookOpen
                            size={16}
                            strokeWidth={1.5}
                            className="text-muted-foreground/30"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
