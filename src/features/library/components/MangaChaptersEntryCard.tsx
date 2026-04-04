import { BookOpen, ChevronRight } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { useTranslation } from "@/hooks/useTranslation";

interface MangaChaptersEntryCardProps {
  chapterCount: number;
  onOpenChapters: () => void;
}

export function MangaChaptersEntryCard({
  chapterCount,
  onOpenChapters,
}: MangaChaptersEntryCardProps) {
  const { t } = useTranslation();

  return (
    <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <BookOpen size={20} strokeWidth={2} />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">
              {t("manga.chapters")}
            </h2>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              {t("manga.chapterBrowserHint")}
            </p>
          </div>
        </div>

        <Badge variant="outline" size="md">
          {t("manga.availableChapters", { count: chapterCount })}
        </Badge>
      </div>

      <Button
        size="lg"
        onClick={onOpenChapters}
        iconRight={<ChevronRight size={16} strokeWidth={2} />}
      >
        {t("manga.openChapters")}
      </Button>
    </Card>
  );
}
