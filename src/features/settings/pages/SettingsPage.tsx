import { useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { SettingsDesktopView } from "@/features/settings/components/SettingsDesktopView";
import { useSettingsPageModel } from "@/features/settings/hooks/useSettingsPageModel";

export default function SettingsPage() {
  const { t } = useTranslation();
  const {
    downloadPath,
    selects,
    autoUpdateExtensions,
    setAutoUpdateExtensions,
    maxConcurrentPages,
    setMaxConcurrentPages,
    handleChooseDir,
    refreshDownloadPath,
  } = useSettingsPageModel({ t });

  useEffect(() => {
    void refreshDownloadPath();
  }, [refreshDownloadPath]);

  return (
    <SettingsDesktopView
      title={t("settings.title")}
      description={t("settings.title")}
      appearanceTitle={t("settings.appearance")}
      downloadTitle={t("settings.downloadDir")}
      extensionsTitle={t("settings.extensions")}
      performanceTitle={t("settings.performance")}
      downloadPath={downloadPath}
      chooseDirLabel={t("settings.chooseDir")}
      autoUpdateExtensions={autoUpdateExtensions}
      autoUpdateExtensionsLabel={t("settings.autoUpdateExtensions")}
      autoUpdateExtensionsDescription={t("settings.autoUpdateExtensionsDesc")}
      maxConcurrentPages={maxConcurrentPages}
      maxConcurrentPagesLabel={t("settings.maxConcurrentPages")}
      maxConcurrentPagesDescription={t("settings.maxConcurrentPagesDesc")}
      selects={selects}
      onChooseDir={() => {
        void handleChooseDir();
      }}
      onToggleAutoUpdateExtensions={(checked) => {
        void setAutoUpdateExtensions(checked);
      }}
      onSetMaxConcurrentPages={(value) => {
        void setMaxConcurrentPages(value);
      }}
    />
  );
}
