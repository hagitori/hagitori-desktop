import { ArrowLeft } from "lucide-react";
import { MangaChaptersEntryCard } from "@/features/library/components/MangaChaptersEntryCard";
import { MangaDetailsContent } from "@/features/library/components/MangaDetailsContent";
import { MangaHeader } from "@/features/library/components/MangaHeader";
import { useMangaDetailPageModel } from "@/features/library/hooks/useMangaDetailPageModel";

export default function MangaDetailPage() {
  const {
    t,
    manga,
    details,
    detailsLoading,
    sourceDisplayName,
    coverSrc,
    isUpdating,
    updateError,
    chapterCount,
    handleBack,
    handleOpenChapters,
    handleUpdate,
  } = useMangaDetailPageModel();

  if (!manga) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">
          {t("common.error")}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <button
        type="button"
        onClick={handleBack}
        className="flex w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={2} />
        {t("common.back")}
      </button>

      <MangaHeader
        manga={manga}
        details={details}
        sourceDisplayName={sourceDisplayName}
        coverSrc={coverSrc}
        isUpdating={isUpdating}
        onUpdate={handleUpdate}
      />

      {updateError && (
        <div className="rounded-lg border border-[hsl(var(--danger))]/20 bg-[hsl(var(--danger))]/5 px-4 py-3 text-sm text-[hsl(var(--danger))]">
          {updateError}
        </div>
      )}

      <MangaDetailsContent details={details} isLoading={detailsLoading} />

      <MangaChaptersEntryCard
        chapterCount={chapterCount}
        onOpenChapters={handleOpenChapters}
      />
    </div>
  );
}
