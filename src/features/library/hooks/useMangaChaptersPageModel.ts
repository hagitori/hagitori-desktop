import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { downloadChapters } from "@/lib/tauri";
import { useDownloadStore } from "@/stores/download-store";
import { useMangaResource } from "@/features/library/hooks/useMangaResource";
import type { SelectableChapter } from "@/features/library/types";

export function useMangaChaptersPageModel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const mangaId = decodeURIComponent(id || "");

  const resource = useMangaResource(mangaId);

  const [chapters, setChapters] = useState<SelectableChapter[]>([]);
  const [sortAsc, setSortAsc] = useState(false);
  const [scanlatorFilter, setScanlatorFilter] = useState("all");

  useEffect(() => {
    setChapters(
      resource.storedChapters.map((chapter) => ({
        ...chapter,
        selected: false,
      })),
    );
  }, [resource.storedChapters]);

  useEffect(() => {
    if (
      scanlatorFilter !== "all" &&
      !chapters.some((chapter) => chapter.scanlator === scanlatorFilter)
    ) {
      setScanlatorFilter("all");
    }
  }, [chapters, scanlatorFilter]);

  const selectedCount = useMemo(
    () => chapters.filter((chapter) => chapter.selected).length,
    [chapters],
  );

  const scanlators = useMemo(() => {
    const values = new Set<string>();

    for (const chapter of chapters) {
      if (chapter.scanlator) {
        values.add(chapter.scanlator);
      }
    }

    return Array.from(values).sort();
  }, [chapters]);

  const sortedChapters = useMemo(() => {
    const filteredChapters = scanlatorFilter === "all"
      ? [...chapters]
      : chapters.filter((chapter) => chapter.scanlator === scanlatorFilter);

    return filteredChapters.sort((left, right) => {
      const leftNumber = parseFloat(left.number) || 0;
      const rightNumber = parseFloat(right.number) || 0;

      return sortAsc
        ? leftNumber - rightNumber
        : rightNumber - leftNumber;
    });
  }, [chapters, scanlatorFilter, sortAsc]);

  const handleBack = () => {
    navigate(`/manga/${encodeURIComponent(mangaId)}`);
  };

  const handleToggleChapter = (chapterId: string) => {
    setChapters((current) =>
      current.map((chapter) =>
        chapter.id === chapterId
          ? { ...chapter, selected: !chapter.selected }
          : chapter,
      ),
    );
  };

  const handleSelectAll = () => {
    const visibleIds = new Set(sortedChapters.map((chapter) => chapter.id));
    const allVisibleSelected = sortedChapters.every((chapter) => chapter.selected);

    if (allVisibleSelected) {
      setChapters((current) =>
        current.map((chapter) => ({ ...chapter, selected: false })),
      );
      return;
    }

    setChapters((current) =>
      current.map((chapter) =>
        visibleIds.has(chapter.id)
          ? { ...chapter, selected: true }
          : chapter,
      ),
    );
  };

  const handleInvertSelection = () => {
    const visibleIds = new Set(sortedChapters.map((chapter) => chapter.id));

    setChapters((current) =>
      current.map((chapter) =>
        visibleIds.has(chapter.id)
          ? { ...chapter, selected: !chapter.selected }
          : chapter,
      ),
    );
  };

  const handleDownload = async () => {
    const selectedChapters = chapters.filter((chapter) => chapter.selected);
    if (selectedChapters.length === 0 || !resource.manga) {
      return;
    }

    const { addToQueue, saveRetryInfo } = useDownloadStore.getState();

    for (const chapter of selectedChapters) {
      addToQueue({
        mangaName: resource.manga.name,
        chapterNumber: chapter.number,
        currentPage: 0,
        totalPages: 0,
        status: "queued",
      });
      saveRetryInfo({
        chapterId: chapter.id,
        mangaId: resource.manga.id,
        mangaName: resource.manga.name,
        chapterNumber: chapter.number,
        chapterName: chapter.name,
        source: resource.manga.source,
        retryCount: 0,
      });
    }

    navigate("/downloads");

    try {
      await downloadChapters(
        selectedChapters,
        resource.manga.source,
        resource.manga.name,
        resource.manga.id,
      );
    } catch (error) {
      console.error("Download failed:", error);
    }
  };

  return {
    t,
    ...resource,
    chapters,
    selectedCount,
    scanlators,
    scanlatorFilter,
    sortAsc,
    sortedChapters,
    handleBack,
    handleToggleChapter,
    handleSelectAll,
    handleInvertSelection,
    handleToggleSort: () => setSortAsc((current) => !current),
    handleScanlatorFilterChange: setScanlatorFilter,
    handleDownload,
    handleUpdate: resource.refreshManga,
  };
}
