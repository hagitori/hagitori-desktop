import { Badge, Card } from "@/components/ui";
import { useTranslation } from "@/hooks/useTranslation";
import type { MangaDetails } from "@/types";

interface MangaDetailsContentProps {
  details: MangaDetails | null;
  isLoading: boolean;
}

export function MangaDetailsContent({
  details,
  isLoading,
}: MangaDetailsContentProps) {
  const { t } = useTranslation();

  if (isLoading && !details) {
    return (
      <Card className="text-sm text-muted-foreground">
        {t("common.loading")}
      </Card>
    );
  }

  if (!details) {
    return null;
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="divide-y divide-border">
        <section className="space-y-2 p-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
            {t("manga.synopsis")}
          </h2>
          <p className="text-sm leading-7 text-foreground/85">
            {details.synopsis || t("manga.noSynopsis")}
          </p>
        </section>

        {(details.author || details.artist) && (
          <section className="grid gap-4 p-5 sm:grid-cols-2">
            {details.author && (
              <div className="space-y-1">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
                  {t("manga.author")}
                </h2>
                <p className="text-sm text-foreground/85">{details.author}</p>
              </div>
            )}
            {details.artist && (
              <div className="space-y-1">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
                  {t("manga.artist")}
                </h2>
                <p className="text-sm text-foreground/85">{details.artist}</p>
              </div>
            )}
          </section>
        )}

        {details.altTitles.length > 0 && (
          <section className="space-y-3 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
              {t("manga.altTitles")}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {details.altTitles.map((title) => (
                <Badge key={title} variant="default" size="sm">
                  {title}
                </Badge>
              ))}
            </div>
          </section>
        )}

        {details.tags.length > 0 && (
          <section className="space-y-3 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
              {t("manga.tags")}
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {details.tags.map((tag) => (
                <Badge key={tag} variant="outline" size="sm">
                  {tag}
                </Badge>
              ))}
            </div>
          </section>
        )}
      </div>
    </Card>
  );
}
