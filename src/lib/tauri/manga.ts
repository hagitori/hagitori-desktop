import { invoke } from "@tauri-apps/api/core";
import type { Chapter, Manga, MangaDetails } from "@/types";

export async function getManga(url: string): Promise<Manga> {
  return invoke("get_manga", { url });
}

export async function getChapters(mangaId: string, source: string): Promise<Chapter[]> {
  return invoke("get_chapters", { mangaId, source });
}

export async function downloadChapters(
  chapters: Chapter[],
  source: string,
  mangaName: string,
  mangaId: string,
): Promise<void> {
  return invoke("download_chapters", { chapters, source, mangaName, mangaId });
}

export async function cancelDownload(): Promise<void> {
  return invoke("cancel_download");
}

export async function getDetails(mangaId: string, source: string): Promise<MangaDetails> {
  return invoke("get_details", { mangaId, source });
}
