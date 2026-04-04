import { ArrowRight, BookOpen, Search as SearchIcon } from "lucide-react";
import {
  Button,
  EmptyState,
  Input,
  SkeletonChapterRow,
  SkeletonMangaCard,
} from "@/components/ui";
import { useSearchPageModel } from "@/features/search/hooks/useSearchPageModel";

export default function SearchPage() {
  const {
    t,
    url,
    setUrl,
    isSearching,
    searchError,
    handleSearch,
  } = useSearchPageModel();

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {t("search.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("search.subtitle")}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <Input
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && handleSearch()}
            placeholder={t("search.placeholder")}
            icon={<SearchIcon size={16} strokeWidth={2} />}
            className="h-12 text-base"
          />
        </div>
        <Button
          size="lg"
          className="shrink-0"
          onClick={handleSearch}
          disabled={!url.trim() || isSearching}
          loading={isSearching}
          iconRight={
            !isSearching ? <ArrowRight size={16} strokeWidth={2} /> : undefined
          }
        >
          {isSearching ? t("home.searching") : t("home.searchButton")}
        </Button>
      </div>

      {searchError && !isSearching && (
        <div className="mt-4 rounded-lg border border-[hsl(var(--danger))]/20 bg-[hsl(var(--danger))]/5 px-4 py-3 text-sm text-[hsl(var(--danger))]">
          {searchError}
        </div>
      )}

      {isSearching && (
        <div className="mt-6 flex flex-col gap-3">
          <SkeletonMangaCard />
          {[1, 2, 3, 4, 5].map((index) => (
            <SkeletonChapterRow key={index} />
          ))}
        </div>
      )}

      {!isSearching && !searchError && (
        <div className="mt-8 flex-1">
          <EmptyState
            icon={
              <BookOpen
                size={28}
                strokeWidth={1.5}
                className="text-muted-foreground/50"
              />
            }
            title={t("search.hint")}
            description={t("home.searchPlaceholder")}
          />
        </div>
      )}
    </div>
  );
}
