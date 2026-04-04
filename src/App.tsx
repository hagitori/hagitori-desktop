import { BrowserRouter, Routes, Route } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Layout, UpdateModal } from "@/components/ui";
import HomePage from "@/features/home/pages/HomePage";
import { autoUpdateExtensions } from "@/lib/tauri";
import { useLibraryStore, migrateFromLocalStorage } from "@/stores/library-store";
import { useSettingsStore } from "@/stores/settings-store";

// lazy-loaded routes – keeps initial bundle small for faster first paint
const SearchPage = lazy(() => import("@/features/search/pages/SearchPage"));
const LibrarySourcePage = lazy(
  () => import("@/features/library/pages/LibrarySourcePage"),
);
const MangaDetailPage = lazy(
  () => import("@/features/library/pages/MangaDetailPage"),
);
const MangaChaptersPage = lazy(
  () => import("@/features/library/pages/MangaChaptersPage"),
);
const DownloadsPage = lazy(
  () => import("@/features/downloads/pages/DownloadsPage"),
);
const ExtensionsPage = lazy(
  () => import("@/features/extensions/pages/ExtensionsPage"),
);
const SettingsPage = lazy(
  () => import("@/features/settings/pages/SettingsPage"),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  // auto-update extension catalog (only if enabled in settings)
  useEffect(() => {
    async function startup() {
      // migrate localStorage data to SQLite
      await migrateFromLocalStorage();

      // load library from SQLite
      await useLibraryStore.getState().loadLibrary();

      const { loadAutoUpdateExtensions } =
        useSettingsStore.getState();

      // load persisted config before deciding
      await loadAutoUpdateExtensions();
      const { autoUpdateExtensions: enabledAfterLoad } =
        useSettingsStore.getState();

      if (!enabledAfterLoad) {
        console.info("[auto-update] disabled in settings");
        return;
      }

      try {
        const result = await autoUpdateExtensions();
        if (result.updated.length > 0) {
          console.info(
            `[auto-update] ${result.updated.length} extension(s) updated:`,
            result.updated.map((e) => `${e.name} v${e.fromVersion}->v${e.toVersion}`),
          );
        }
        if (result.failed.length > 0) {
          console.warn("[auto-update] failures:", result.failed);
        }
      } catch (err) {
        console.warn("[auto-update]", err);
      }
    }

    startup();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <UpdateModal />
        <Suspense>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/library/:source" element={<LibrarySourcePage />} />
              <Route path="/manga/:id" element={<MangaDetailPage />} />
              <Route path="/manga/:id/chapters" element={<MangaChaptersPage />} />
              <Route path="/downloads" element={<DownloadsPage />} />
              <Route path="/extensions" element={<ExtensionsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
