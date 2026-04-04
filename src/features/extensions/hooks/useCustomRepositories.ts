import { useEffect, useState } from "react";
import { getConfig, setCatalogUrl, setConfig } from "@/lib/tauri";
import type { ExtensionCatalog } from "@/types";

export interface RepoMetaState {
  status: "idle" | "loading" | "ready" | "error";
  repo?: string;
  branch?: string;
  updatedAt?: string;
  extensionsCount?: number;
}

export const DEFAULT_CATALOG_URL =
  "https://raw.githubusercontent.com/hagitori/hagitori-extensions/refs/heads/main/catalog.min.json";

const CUSTOM_REPOS_KEY = "extensions_catalog_custom_repos";

function normalizeRepos(repos: string[]) {
  return Array.from(new Set(repos)).filter((url) => url !== DEFAULT_CATALOG_URL);
}

export function useCustomRepositories() {
  const [customRepos, setCustomRepos] = useState<string[]>([]);
  const [activeCatalogUrl, setActiveCatalogUrl] = useState<string>(
    DEFAULT_CATALOG_URL,
  );
  const [repoMeta, setRepoMeta] = useState<Record<string, RepoMetaState>>({});

  useEffect(() => {
    getConfig()
      .then((config) => {
        const active = config["extensions_catalog_url"] || DEFAULT_CATALOG_URL;
        setActiveCatalogUrl(active);

        const raw = config[CUSTOM_REPOS_KEY];
        if (!raw) {
          return;
        }

        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const clean = normalizeRepos(
              parsed.filter((value): value is string => typeof value === "string"),
            );
            setCustomRepos(clean);
          }
        } catch {
          setCustomRepos([]);
        }
      })
      .catch(() => {});
  }, []);

  const persistCustomRepos = async (repos: string[]) => {
    const normalized = normalizeRepos(repos);
    setCustomRepos(normalized);
    await setConfig(CUSTOM_REPOS_KEY, JSON.stringify(normalized));
  };

  useEffect(() => {
    customRepos.forEach((url) => {
      const existing = repoMeta[url];
      if (existing?.status === "ready" || existing?.status === "loading") {
        return;
      }

      setRepoMeta((prev) => ({
        ...prev,
        [url]: { status: "loading" },
      }));

      fetch(url)
        .then(async (response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          const catalog = (await response.json()) as ExtensionCatalog;
          setRepoMeta((prev) => ({
            ...prev,
            [url]: {
              status: "ready",
              repo: catalog.repo,
              branch: catalog.branch,
              updatedAt: catalog.updatedAt,
              extensionsCount: catalog.extensions?.length ?? 0,
            },
          }));
        })
        .catch(() => {
          setRepoMeta((prev) => ({
            ...prev,
            [url]: { status: "error" },
          }));
        });
    });
  }, [customRepos, repoMeta]);

  const removeCustomRepo = async (url: string) => {
    const next = customRepos.filter((repo) => repo !== url);
    await persistCustomRepos(next);

    let switchedToDefault = false;
    if (activeCatalogUrl === url) {
      await setCatalogUrl(DEFAULT_CATALOG_URL);
      setActiveCatalogUrl(DEFAULT_CATALOG_URL);
      switchedToDefault = true;
    }

    return { switchedToDefault };
  };

  const registerRepoAsActive = async (url: string) => {
    setActiveCatalogUrl(url);
    if (url !== DEFAULT_CATALOG_URL && !customRepos.includes(url)) {
      await persistCustomRepos([...customRepos, url]);
    }
  };

  return {
    customRepos,
    repoMeta,
    removeCustomRepo,
    registerRepoAsActive,
  };
}
