import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { getChapters, getManga, listExtensions } from "@/lib/tauri";
import { useLibraryStore } from "@/stores/library-store";
import type { Chapter } from "@/types";

export function useSearchPageModel() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const addToLibrary = useLibraryStore((state) => state.addToLibrary);
  const setSourceName = useLibraryStore((state) => state.setSourceName);
  const setSourceSupportsDetails = useLibraryStore(
    (state) => state.setSourceSupportsDetails,
  );

  const [url, setUrl] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleSearch = async () => {
    const trimmed = url.trim();
    if (!trimmed) {
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const manga = await getManga(trimmed);

      let chapters: Chapter[] = [];
      try {
        chapters = await getChapters(manga.id, manga.source);
      } catch {
        chapters = [];
      }

      await addToLibrary(manga, chapters);

      try {
        const extensions = await listExtensions();
        const extension = extensions.find((item) => item.id === manga.source);
        if (extension) {
          await setSourceName(manga.source, extension.name);
          await setSourceSupportsDetails(manga.source, extension.supportsDetails);
        }
      } catch {
        // Ignore extension metadata errors during search.
      }

      navigate(`/manga/${encodeURIComponent(manga.id)}`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "string"
            ? error
            : t("home.errorNotFound");
      setSearchError(message);
    } finally {
      setIsSearching(false);
    }
  };

  return {
    t,
    url,
    setUrl,
    isSearching,
    searchError,
    handleSearch,
  };
}
