import { useState } from "react";
import {
  Globe,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { Badge, Button, Input, useToast } from "@/components/ui";
import { AddRepoModal } from "@/features/extensions/components/AddRepoModal";
import { CatalogTab } from "@/features/extensions/components/CatalogTab";
import { InstalledTab } from "@/features/extensions/components/InstalledTab";
import { PendingUpdatesSection } from "@/features/extensions/components/PendingUpdatesSection";
import { RepositoriesSection } from "@/features/extensions/components/RepositoriesSection";
import { useCustomRepositories } from "@/features/extensions/hooks/useCustomRepositories";
import { useExtensionFilters } from "@/features/extensions/hooks/useExtensionFilters";
import { useInstalledLanguageFilter } from "@/features/extensions/hooks/useInstalledLanguageFilter";
import { useExtensions } from "@/features/extensions/hooks/useExtensions";
import { useSync } from "@/features/extensions/hooks/useSync";
import { useTranslation } from "@/hooks/useTranslation";
import { autoUpdateExtensions, setExtensionLang } from "@/lib/tauri";
import { useLibraryStore } from "@/stores/library-store";
import type { ExtensionUpdateInfo } from "@/types";

type ExtensionsTab = "installed" | "catalog" | "repositories";

export default function ExtensionsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<ExtensionsTab>("installed");
  const [showRepoModal, setShowRepoModal] = useState(false);
  const [isUpdatingAll, setIsUpdatingAll] = useState(false);

  const {
    extensions,
    isLoading: loading,
    remove,
  } = useExtensions();

  const {
    updates,
    isCatalogLoading,
    isUpdatesLoading,
    install: installFromCatalog,
    update: updateFromCatalog,
    isInstalling,
    isUpdating,
    installingId,
    updatingId,
    refetch,
  } = useSync();

  const {
    customRepos,
    repoMeta,
    removeCustomRepo,
    registerRepoAsActive,
  } = useCustomRepositories();

  const extensionLangs = useLibraryStore((state) => state.extensionLangs);
  const storeSetExtensionLang = useLibraryStore(
    (state) => state.setExtensionLang,
  );

  const {
    filteredCatalogExtensions,
    filteredPendingUpdates,
    availableLangs,
    selectedLangs,
    toggleLang,
    clearLangs,
    updatesAvailableCount,
  } = useExtensionFilters({ extensions, updates, search });

  const {
    installedSelectedLangs,
    availableInstalledLangs,
    filteredInstalledExtensions,
    toggleInstalledLang,
    clearInstalledLangs,
  } = useInstalledLanguageFilter(extensions, search);

  const handleLangChange = async (extensionId: string, lang: string) => {
    try {
      await setExtensionLang(extensionId, lang);
      await storeSetExtensionLang(extensionId, lang);
    } catch (error) {
      toast.error(String(error));
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await remove(id);
      refetch();
      toast.success(t("extensions.removeSuccess"));
    } catch {
      toast.error(t("extensions.removeError"));
    }
  };

  const handleInstall = async (extension: ExtensionUpdateInfo) => {
    try {
      await installFromCatalog(extension.id);
      toast.success(
        t("extensions.installSuccess").replace("{name}", extension.name),
      );
    } catch {
      toast.error(t("extensions.installError"));
    }
  };

  const handleUpdate = async (extension: ExtensionUpdateInfo) => {
    try {
      await updateFromCatalog(extension.id);
      toast.success(
        t("extensions.updateSuccess").replace("{name}", extension.name),
      );
    } catch {
      toast.error(t("extensions.updateError"));
    }
  };

  const handleUpdateAll = async () => {
    setIsUpdatingAll(true);
    try {
      const result = await autoUpdateExtensions();
      if (result.updated.length > 0) {
        toast.success(
          `${result.updated.length} ${t("extensions.updateAvailable").toLowerCase()} \u2713`,
        );
      }
      if (result.failed.length > 0) {
        toast.error(
          `${result.failed.length} ${t("extensions.updateError").toLowerCase()}`,
        );
      }
      refetch();
    } catch {
      toast.error(t("extensions.updateError"));
    } finally {
      setIsUpdatingAll(false);
    }
  };

  const handleRemoveRepo = async (url: string) => {
    try {
      const { switchedToDefault } = await removeCustomRepo(url);
      if (switchedToDefault) {
        refetch();
      }
      toast.success(t("extensions.repoRemoveSuccess"));
    } catch {
      toast.error(t("extensions.repoRemoveError"));
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t("extensions.title")}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {extensions.length} {t("extensions.tabInstalled").toLowerCase()}
            {updatesAvailableCount > 0 && (
              <span className="ml-2 text-[hsl(var(--warning))]">
                · {updatesAvailableCount}{" "}
                {t("extensions.updateAvailable").toLowerCase()}
              </span>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<Plus size={14} strokeWidth={2} />}
            onClick={() => setShowRepoModal(true)}
          >
            {t("extensions.addRepo")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} strokeWidth={2} />}
            onClick={refetch}
            disabled={isCatalogLoading || isUpdatesLoading}
          >
            {t("extensions.checkUpdates")}
          </Button>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-4 border-b border-border">
        <button
          type="button"
          className={`pb-2 text-sm font-medium transition-colors ${
            activeTab === "installed"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => setActiveTab("installed")}
        >
          {t("extensions.tabInstalled")} ({extensions.length})
          {updatesAvailableCount > 0 && (
            <Badge variant="warning" size="sm" className="ml-1.5">
              {updatesAvailableCount}
            </Badge>
          )}
        </button>
        <button
          type="button"
          className={`pb-2 text-sm font-medium transition-colors ${
            activeTab === "catalog"
              ? "border-b-2 border-primary text-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => setActiveTab("catalog")}
        >
          {t("extensions.tabCatalog")}
        </button>
        {customRepos.length > 0 && (
          <button
            type="button"
            className={`pb-2 text-sm font-medium transition-colors ${
              activeTab === "repositories"
                ? "border-b-2 border-primary text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActiveTab("repositories")}
          >
            {t("extensions.tabRepositories")} ({customRepos.length})
          </button>
        )}
      </div>

      <div className="mb-4">
        <Input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`${t("extensions.title")}...`}
          icon={<Search size={14} strokeWidth={2} />}
          className="h-9"
        />
      </div>

      <div className="flex-1 overflow-y-auto">
        {activeTab === "installed" && (
          <>
            <PendingUpdatesSection
              t={t}
              updates={filteredPendingUpdates}
              onUpdate={handleUpdate}
              onUpdateAll={handleUpdateAll}
              isUpdating={isUpdating}
              updatingId={updatingId}
              isUpdatingAll={isUpdatingAll}
            />

            {availableInstalledLangs.length > 1 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Globe
                  size={14}
                  className="shrink-0 text-muted-foreground/60"
                />
                <span className="text-xs text-muted-foreground/60">
                  {t("extensions.filterLanguage")}:
                </span>
                {availableInstalledLangs.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleInstalledLang(lang)}
                    className={`rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
                      installedSelectedLangs.has(lang)
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
                {installedSelectedLangs.size > 0 && (
                  <button
                    type="button"
                    onClick={clearInstalledLangs}
                    className="text-[10px] text-muted-foreground/50 hover:text-foreground"
                  >
                    {t("extensions.allLanguages")}
                  </button>
                )}
              </div>
            )}

            <InstalledTab
              extensions={filteredInstalledExtensions}
              loading={loading}
              extensionLangs={extensionLangs}
              onLangChange={handleLangChange}
              onRemove={handleRemove}
            />
          </>
        )}

        {activeTab === "catalog" && (
          <>
            {availableLangs.length > 1 && (
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Globe
                  size={14}
                  className="shrink-0 text-muted-foreground/60"
                />
                <span className="text-xs text-muted-foreground/60">
                  {t("extensions.filterLanguage")}:
                </span>
                {availableLangs.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleLang(lang)}
                    className={`rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
                      selectedLangs.has(lang)
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
                {selectedLangs.size > 0 && (
                  <button
                    type="button"
                    onClick={clearLangs}
                    className="text-[10px] text-muted-foreground/50 hover:text-foreground"
                  >
                    {t("extensions.allLanguages")}
                  </button>
                )}
              </div>
            )}

            <CatalogTab
              updates={filteredCatalogExtensions}
              loading={isCatalogLoading || isUpdatesLoading}
              onInstall={handleInstall}
              onUpdate={handleUpdate}
              isInstalling={isInstalling}
              isUpdating={isUpdating}
              installingId={installingId}
              updatingId={updatingId}
            />
          </>
        )}

        {activeTab === "repositories" && (
          <RepositoriesSection
            t={t}
            customRepos={customRepos}
            repoMeta={repoMeta}
            onRemoveRepo={handleRemoveRepo}
          />
        )}
      </div>

      {showRepoModal && (
        <AddRepoModal
          onClose={() => setShowRepoModal(false)}
          onSuccess={(url) => {
            setShowRepoModal(false);
            registerRepoAsActive(url).catch(() => {});
            refetch();
            setActiveTab("catalog");
          }}
        />
      )}
    </div>
  );
}
