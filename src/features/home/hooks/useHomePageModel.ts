import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useLibraryStore } from "@/stores/library-store";

export function useHomePageModel() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const entries = useLibraryStore((state) => state.entries);
  const sourceNames = useLibraryStore((state) => state.sourceNames);

  const mangaList = useMemo(
    () =>
      Object.values(entries).sort((left, right) => right.updatedAt - left.updatedAt),
    [entries],
  );

  const sourceGroups = useMemo(() => {
    const bySource = new Map<
      string,
      {
        displayName: string;
        items: typeof mangaList;
      }
    >();

    for (const entry of mangaList) {
      const sourceId = entry.manga.source;
      const displayName = sourceNames[sourceId] || sourceId;
      const existing = bySource.get(sourceId);

      if (existing) {
        existing.items.push(entry);
      } else {
        bySource.set(sourceId, { displayName, items: [entry] });
      }
    }

    return Array.from(bySource.entries())
      .map(([sourceId, data]) => ({
        sourceId,
        displayName: data.displayName,
        items: data.items,
      }))
      .sort((left, right) => right.items.length - left.items.length);
  }, [mangaList, sourceNames]);

  const handleOpenSource = (sourceId: string) => {
    navigate(`/library/${encodeURIComponent(sourceId)}`);
  };

  return {
    t,
    sourceGroups,
    handleOpenSource,
  };
}
