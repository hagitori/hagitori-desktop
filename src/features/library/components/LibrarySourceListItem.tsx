import { BookOpen, ChevronRight, Trash2 } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { getCoverUrl } from "@/stores/library-store";
import type { LibrarySourceEntry } from "@/features/library/types";

interface LibrarySourceListItemProps {
  entry: LibrarySourceEntry;
  chapterCountLabel: (count: number) => string;
  lastUpdatedLabel: string;
  onOpenManga: (mangaId: string) => void;
  onRemove: (event: React.MouseEvent, mangaId: string) => Promise<void>;
}

export function LibrarySourceListItem({
  entry,
  chapterCountLabel,
  lastUpdatedLabel,
  onOpenManga,
  onRemove,
}: LibrarySourceListItemProps) {
  const { manga, chapters, updatedAt } = entry;

  return (
    <div className="group flex items-center gap-4 rounded-xl border border-border bg-card p-3 text-left transition-colors duration-150 hover:border-primary/30 hover:bg-muted/50">
      <button
        type="button"
        onClick={() => onOpenManga(manga.id)}
        className="flex min-w-0 flex-1 items-center gap-4 text-left"
      >
        {manga.cover ? (
          <img
            src={getCoverUrl(manga.cover)}
            alt={manga.name}
            className="h-[80px] w-[56px] shrink-0 rounded-lg border border-border object-cover"
          />
        ) : (
          <div className="flex h-[80px] w-[56px] shrink-0 items-center justify-center rounded-lg border border-border bg-muted">
            <BookOpen
              size={20}
              strokeWidth={1.5}
              className="text-muted-foreground/30"
            />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-foreground">
            {manga.name}
          </h3>
          <div className="mt-1.5 flex items-center gap-2">
            <Badge variant="outline" size="sm">
              {chapterCountLabel(chapters.length)}
            </Badge>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground/50">
            {lastUpdatedLabel} {new Date(updatedAt).toLocaleDateString()}
          </p>
        </div>
      </button>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          icon={<Trash2 size={14} strokeWidth={2} />}
          onClick={(event) => onRemove(event, manga.id)}
          className="text-muted-foreground/40 opacity-0 transition-opacity hover:text-[hsl(var(--danger))] group-hover:opacity-100"
        />
        <ChevronRight
          size={16}
          strokeWidth={2}
          className="shrink-0 text-muted-foreground/40 transition-colors group-hover:text-primary"
        />
      </div>
    </div>
  );
}
