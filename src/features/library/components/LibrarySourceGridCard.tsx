import { BookOpen, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { getCoverUrl } from "@/stores/library-store";
import type { LibrarySourceEntry } from "@/features/library/types";

interface LibrarySourceGridCardProps {
  entry: LibrarySourceEntry;
  chapterCountLabel: (count: number) => string;
  onOpenManga: (mangaId: string) => void;
  onRemove: (event: React.MouseEvent, mangaId: string) => Promise<void>;
}

export function LibrarySourceGridCard({
  entry,
  chapterCountLabel,
  onOpenManga,
  onRemove,
}: LibrarySourceGridCardProps) {
  const { manga, chapters, updatedAt } = entry;

  return (
    <Card
      padding="none"
      className="group relative overflow-hidden border-border/80 transition-colors duration-150 hover:border-primary/30 hover:bg-muted/30"
    >
      <button
        type="button"
        onClick={() => onOpenManga(manga.id)}
        className="flex h-full w-full flex-col text-left"
      >
        {manga.cover ? (
          <img
            src={getCoverUrl(manga.cover)}
            alt={manga.name}
            className="aspect-[2/3] w-full border-b border-border object-cover"
          />
        ) : (
          <div className="flex aspect-[2/3] w-full items-center justify-center border-b border-border bg-muted">
            <BookOpen
              size={28}
              strokeWidth={1.5}
              className="text-muted-foreground/30"
            />
          </div>
        )}

        <div className="flex flex-1 flex-col gap-2 p-3">
          <div className="min-h-10">
            <h3 className="text-sm font-semibold leading-5 text-foreground">
              {manga.name}
            </h3>
          </div>

          <Badge variant="outline" size="sm" className="w-fit">
            {chapterCountLabel(chapters.length)}
          </Badge>

          <p className="mt-auto text-[11px] text-muted-foreground/55">
            {new Date(updatedAt).toLocaleDateString()}
          </p>
        </div>
      </button>

      <Button
        variant="ghost"
        size="sm"
        icon={<Trash2 size={14} strokeWidth={2} />}
        onClick={(event) => onRemove(event, manga.id)}
        className="absolute right-2 top-2 h-8 w-8 bg-background/80 px-0 text-muted-foreground/70 opacity-0 backdrop-blur-sm transition-opacity hover:text-[hsl(var(--danger))] group-hover:opacity-100"
      />
    </Card>
  );
}
