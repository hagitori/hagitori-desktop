import type { DownloadStatus } from "@/types";

export function isFailedStatus(status: DownloadStatus): status is { failed: string } {
  return typeof status === "object" && status !== null && "failed" in status;
}
