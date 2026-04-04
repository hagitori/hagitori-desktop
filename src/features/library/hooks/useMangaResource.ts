import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { getChapters, getDetails, getManga, listExtensions } from "@/lib/tauri";
import { getCoverUrl, useLibraryStore } from "@/stores/library-store";
import type { Chapter, MangaDetails } from "@/types";

export function useMangaResource(mangaId: string) {
  const { t } = useTranslation();

  const entry = useLibraryStore((state) => state.entries[mangaId]);
  const updateChapters = useLibraryStore((state) => state.updateChapters);
  const updateDetails = useLibraryStore((state) => state.updateDetails);
  const sourceNames = useLibraryStore((state) => state.sourceNames);
  const setSourceSupportsDetails = useLibraryStore(
    (state) => state.setSourceSupportsDetails,
  );

  const sourceId = entry?.manga.source ?? "";
  const supportsDetails = useLibraryStore(
    (state) => state.sourceSupportsDetails[sourceId] ?? false,
  );

  const manga = entry?.manga ?? null;
  const storedChapters = entry?.chapters ?? [];
  const storedDetails = entry?.details ?? null;

  const [details, setDetails] = useState<MangaDetails | null>(storedDetails);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const extensionCheckedRef = useRef("");
  const detailsFetchedRef = useRef("");

  const rawCover = details?.cover || manga?.cover || undefined;
  const coverSrc = getCoverUrl(rawCover);
  const sourceDisplayName = manga
    ? sourceNames[manga.source] || manga.source
    : "";

  useEffect(() => {
    setDetails(storedDetails);
    setDetailsLoading(false);
  }, [mangaId, storedDetails]);

  useEffect(() => {
    if (!sourceId || extensionCheckedRef.current === sourceId) {
      return;
    }

    extensionCheckedRef.current = sourceId;
    listExtensions()
      .then((extensions) => {
        const extension = extensions.find((item) => item.id === sourceId);
        if (extension) {
          setSourceSupportsDetails(sourceId, extension.supportsDetails);
        }
      })
      .catch(() => {});
  }, [sourceId, setSourceSupportsDetails]);

  useEffect(() => {
    if (!mangaId || !sourceId || !supportsDetails) {
      setDetailsLoading(false);
      return;
    }

    if (storedDetails) {
      detailsFetchedRef.current = mangaId;
      setDetails((current) => current ?? storedDetails);
      return;
    }

    if (detailsFetchedRef.current === mangaId) {
      return;
    }

    detailsFetchedRef.current = mangaId;

    let cancelled = false;
    setDetailsLoading(true);

    getDetails(mangaId, sourceId)
      .then(async (nextDetails) => {
        if (cancelled) {
          return;
        }

        setDetails(nextDetails);
        await updateDetails(mangaId, nextDetails);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setDetailsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mangaId, sourceId, supportsDetails, storedDetails, updateDetails]);

  const refreshManga = async (): Promise<Chapter[] | null> => {
    if (!manga) {
      return null;
    }

    setIsUpdating(true);
    setUpdateError(null);

    try {
      let nextChapters = await getChapters(manga.id, manga.source);

      if (nextChapters.length === 0 && manga.url) {
        await getManga(manga.url);
        nextChapters = await getChapters(manga.id, manga.source);
      }

      if (nextChapters.length === 0 && storedChapters.length > 0) {
        setUpdateError(t("manga.updateEmpty"));
        return null;
      }

      await updateChapters(manga.id, nextChapters);

      if (supportsDetails) {
        try {
          const nextDetails = await getDetails(manga.id, manga.source);
          setDetails(nextDetails);
          await updateDetails(manga.id, nextDetails);
        } catch {
        }
      }

      return nextChapters;
    } catch (error) {
      setUpdateError(error instanceof Error ? error.message : String(error));
      return null;
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    manga,
    storedChapters,
    details,
    detailsLoading,
    isUpdating,
    updateError,
    sourceDisplayName,
    coverSrc,
    refreshManga,
  };
}
