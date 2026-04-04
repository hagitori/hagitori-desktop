import { useState, useMemo } from "react";
import type { ExtensionMeta, ExtensionUpdateInfo } from "@/types";

interface UseExtensionFiltersParams {
  extensions: ExtensionMeta[];
  updates: ExtensionUpdateInfo[];
  search: string;
}

export function useExtensionFilters({ extensions, updates, search }: UseExtensionFiltersParams) {
  const [selectedLangs, setSelectedLangs] = useState<Set<string>>(new Set());

  const filteredExtensions = extensions.filter((ext) =>
    ext.name.toLowerCase().includes(search.toLowerCase()),
  );

  const catalogExtensions = useMemo(
    () => updates.filter((ext) => ext.status === "not_installed"),
    [updates],
  );

  const pendingUpdates = useMemo(
    () => updates.filter((ext) => ext.status === "update_available"),
    [updates],
  );

  const availableLangs = useMemo(() => {
    const langs = new Set<string>();
    for (const ext of catalogExtensions) {
      if (ext.lang) langs.add(ext.lang);
    }
    return Array.from(langs).sort();
  }, [catalogExtensions]);

  const toggleLang = (lang: string) => {
    setSelectedLangs((prev) => {
      const next = new Set(prev);
      if (next.has(lang)) {
        next.delete(lang);
      } else {
        next.add(lang);
      }
      return next;
    });
  };

  const clearLangs = () => setSelectedLangs(new Set());

  const filteredCatalogExtensions = catalogExtensions.filter((ext) => {
    const matchesSearch = ext.name.toLowerCase().includes(search.toLowerCase());
    const matchesLang = selectedLangs.size === 0 || selectedLangs.has(ext.lang);
    return matchesSearch && matchesLang;
  });

  const filteredPendingUpdates = pendingUpdates.filter((ext) =>
    ext.name.toLowerCase().includes(search.toLowerCase()),
  );

  const updatesAvailableCount = updates.filter(
    (u) => u.status === "update_available",
  ).length;

  return {
    filteredExtensions,
    filteredUpdates: filteredCatalogExtensions,
    filteredCatalogExtensions,
    filteredPendingUpdates,
    availableLangs,
    selectedLangs,
    toggleLang,
    clearLangs,
    updatesAvailableCount,
  };
}
