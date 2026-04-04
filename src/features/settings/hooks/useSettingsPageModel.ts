import { useCallback, useMemo } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import type { TranslationKey } from "@/i18n/translations";
import { getDownloadPath, setConfig } from "@/lib/tauri";
import { useSettingsStore } from "@/stores/settings-store";
import type { SettingsSelectItem } from "../components/SettingsDesktopView";

type TranslateFn = (
  key: TranslationKey,
  vars?: Record<string, string | number>,
) => string;

interface UseSettingsPageModelParams {
  t: TranslateFn;
}

export function useSettingsPageModel({
  t,
}: UseSettingsPageModelParams) {
  const downloadPath = useSettingsStore((state) => state.downloadPath);
  const setDownloadPath = useSettingsStore((state) => state.setDownloadPath);
  const groupFormat = useSettingsStore((state) => state.groupFormat);
  const setGroupFormat = useSettingsStore((state) => state.setGroupFormat);
  const imageFormat = useSettingsStore((state) => state.imageFormat);
  const setImageFormat = useSettingsStore((state) => state.setImageFormat);
  const language = useSettingsStore((state) => state.language);
  const setLanguage = useSettingsStore((state) => state.setLanguage);
  const maxConcurrentPages = useSettingsStore(
    (state) => state.maxConcurrentPages,
  );
  const setMaxConcurrentPages = useSettingsStore(
    (state) => state.setMaxConcurrentPages,
  );
  const autoUpdateExtensions = useSettingsStore(
    (state) => state.autoUpdateExtensions,
  );
  const setAutoUpdateExtensions = useSettingsStore(
    (state) => state.setAutoUpdateExtensions,
  );

  const refreshDownloadPath = useCallback(async () => {
    const path = await getDownloadPath();
    if (path) {
      setDownloadPath(path);
    }
  }, [setDownloadPath]);

  const handleChooseDir = useCallback(async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: t("settings.downloadDir"),
      });

      if (!selected) {
        return;
      }

      setDownloadPath(selected);
      await setConfig("download_dir", selected);
    } catch {
      // Dialog cancellation should not surface as an error in the page.
    }
  }, [setDownloadPath, t]);

  const selects = useMemo<SettingsSelectItem[]>(
    () => [
      {
        id: "group-format",
        label: t("settings.groupFormat"),
        description: t("settings.download"),
        value: groupFormat,
        options: [
          { value: "cbz", label: "CBZ" },
          { value: "zip", label: "ZIP" },
          { value: "folder", label: t("settings.folder") },
        ],
        onChange: (value) => {
          setGroupFormat(value as "cbz" | "zip" | "folder");
          void setConfig("group_format", value);
        },
      },
      {
        id: "image-format",
        label: t("settings.imageFormat"),
        description: t("settings.postProcessing"),
        value: imageFormat,
        options: [
          { value: "original", label: t("settings.originalFormat") },
          { value: "png", label: "PNG" },
          { value: "jpeg", label: "JPEG" },
          { value: "webp", label: "WEBP" },
        ],
        onChange: (value) => {
          setImageFormat(value as "original" | "png" | "jpeg" | "webp");
          void setConfig("image_format", value);
        },
      },
      {
        id: "language",
        label: t("settings.language"),
        description: t("settings.appearance"),
        value: language,
        options: ["pt-br", "en"] as const,
        onChange: (value) => {
          setLanguage(value as "pt-br" | "en");
          void setConfig("language", value);
        },
      },
    ],
    [groupFormat, imageFormat, language, setGroupFormat, setImageFormat, setLanguage, t],
  );

  return {
    downloadPath,
    selects,
    autoUpdateExtensions,
    setAutoUpdateExtensions,
    maxConcurrentPages,
    setMaxConcurrentPages,
    handleChooseDir,
    refreshDownloadPath,
  };
}
