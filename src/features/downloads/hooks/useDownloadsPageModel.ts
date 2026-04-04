import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { useToast } from "@/components/ui";
import { useTranslation } from "@/hooks/useTranslation";
import { cancelDownload, downloadChapters } from "@/lib/tauri";
import { useDownloadStore } from "@/stores/download-store";
import type { Chapter } from "@/types";

export function useDownloadsPageModel() {
  const { t } = useTranslation();
  const toast = useToast();

  const queue = useDownloadStore((state) => state.queue);
  const clearCompleted = useDownloadStore((state) => state.clearCompleted);
  const clearFailed = useDownloadStore((state) => state.clearFailed);
  const removeFromQueue = useDownloadStore((state) => state.removeFromQueue);
  const retryMap = useDownloadStore((state) => state.retryMap);
  const resetToQueued = useDownloadStore((state) => state.resetToQueued);

  const hasCompleted = queue.some((item) => item.status === "completed");
  const hasFailed = queue.some(
    (item) => typeof item.status === "object" && "failed" in item.status,
  );
  const hasRetryableFailed = queue.some(
    (item) =>
      typeof item.status === "object" &&
      "failed" in item.status &&
      Object.values(retryMap).some(
        (retry) => retry.chapterNumber === item.chapterNumber,
      ),
  );
  const hasActive = queue.some(
    (item) =>
      item.status === "queued" ||
      item.status === "downloading" ||
      item.status === "processing",
  );

  const handleRetry = async (chapterNumber: string) => {
    const info = Object.values(retryMap).find(
      (retry) => retry.chapterNumber === chapterNumber,
    );
    if (!info) {
      return;
    }

    resetToQueued(info.chapterId);

    const chapter: Chapter = {
      id: info.chapterId,
      number: info.chapterNumber,
      name: info.chapterName,
    };

    try {
      await downloadChapters(
        [chapter],
        info.source,
        info.mangaName,
        info.mangaId,
      );
    } catch (error) {
      console.error("Retry failed:", error);
      toast.error(t("downloads.retryFailed"));
    }
  };

  const handleRetryAll = async () => {
    const failedItems = queue.filter(
      (item) => typeof item.status === "object" && "failed" in item.status,
    );

    const retryInfos = failedItems
      .map((item) =>
        Object.values(retryMap).find(
          (retry) => retry.chapterNumber === item.chapterNumber,
        ),
      )
      .filter((info): info is NonNullable<typeof info> => info != null);

    if (retryInfos.length === 0) {
      return;
    }

    const groups = new Map<string, typeof retryInfos>();
    for (const info of retryInfos) {
      const key = `${info.source}::${info.mangaName}`;
      const group = groups.get(key) ?? [];
      group.push(info);
      groups.set(key, group);
    }

    for (const [, group] of groups) {
      group.sort(
        (left, right) =>
          parseFloat(left.chapterNumber) - parseFloat(right.chapterNumber),
      );
      for (const info of group) {
        resetToQueued(info.chapterId);
      }
    }

    for (const [, group] of groups) {
      const chapters: Chapter[] = group.map((info) => ({
        id: info.chapterId,
        number: info.chapterNumber,
        name: info.chapterName,
      }));

      try {
        await downloadChapters(
          chapters,
          group[0].source,
          group[0].mangaName,
          group[0].mangaId,
        );
      } catch (error) {
        console.error("Retry all failed:", error);
        toast.error(t("downloads.retryFailed"));
      }
    }
  };

  const handleOpenSavedLocation = async (savePath: string) => {
    try {
      await revealItemInDir(savePath);
    } catch {
      toast.error(t("common.error"));
    }
  };

  return {
    t,
    queue,
    retryMap,
    hasCompleted,
    hasFailed,
    hasRetryableFailed,
    hasActive,
    clearCompleted,
    clearFailed,
    removeFromQueue,
    cancelDownload,
    handleRetry,
    handleRetryAll,
    handleOpenSavedLocation,
  };
}
