import { useMemo, useState } from "react";

interface ExtensionWithLang {
  name: string;
  lang: string;
}

export function useInstalledLanguageFilter<T extends ExtensionWithLang>(
  extensions: T[],
  search: string,
) {
  const [installedSelectedLangs, setInstalledSelectedLangs] = useState<Set<string>>(
    new Set(),
  );

  const availableInstalledLangs = useMemo(() => {
    const langs = new Set<string>();
    for (const ext of extensions) {
      if (ext.lang) {
        langs.add(ext.lang);
      }
    }
    return Array.from(langs).sort();
  }, [extensions]);

  const filteredInstalledExtensions = useMemo(() => {
    return extensions.filter((ext) => {
      const matchesSearch = ext.name.toLowerCase().includes(search.toLowerCase());
      const matchesLang =
        installedSelectedLangs.size === 0 ||
        installedSelectedLangs.has(ext.lang);
      return matchesSearch && matchesLang;
    });
  }, [extensions, installedSelectedLangs, search]);

  const toggleInstalledLang = (lang: string) => {
    setInstalledSelectedLangs((prev) => {
      const next = new Set(prev);
      if (next.has(lang)) {
        next.delete(lang);
      } else {
        next.add(lang);
      }
      return next;
    });
  };

  const clearInstalledLangs = () => setInstalledSelectedLangs(new Set());

  return {
    installedSelectedLangs,
    availableInstalledLangs,
    filteredInstalledExtensions,
    toggleInstalledLang,
    clearInstalledLangs,
  };
}
