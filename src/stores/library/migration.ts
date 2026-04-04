import {
  libraryAdd,
  librarySetExtensionLang,
  librarySetSourceMeta,
  libraryUpdateDetails,
} from "@/lib/tauri";

export async function migrateLibraryFromLocalStorage(): Promise<void> {
  const raw = localStorage.getItem("hagitori-library");
  if (!raw) return;

  try {
    const data = JSON.parse(raw);
    const entries = data?.state?.entries;
    if (!entries || typeof entries !== "object") return;

    for (const entry of Object.values<any>(entries)) {
      if (!entry?.manga?.id) continue;
      await libraryAdd(entry.manga, entry.chapters ?? []);
      if (entry.details) {
        await libraryUpdateDetails(entry.manga.id, entry.details);
      }
    }

    const sourceNames = data?.state?.sourceNames;
    if (sourceNames && typeof sourceNames === "object") {
      for (const [id, name] of Object.entries<string>(sourceNames)) {
        await librarySetSourceMeta(id, name);
      }
    }

    const sourceSupportsDetails = data?.state?.sourceSupportsDetails;
    if (sourceSupportsDetails && typeof sourceSupportsDetails === "object") {
      for (const [id, supports] of Object.entries<boolean>(sourceSupportsDetails)) {
        await librarySetSourceMeta(id, undefined, supports);
      }
    }

    const extensionLangs = data?.state?.extensionLangs;
    if (extensionLangs && typeof extensionLangs === "object") {
      for (const [id, lang] of Object.entries<string>(extensionLangs)) {
        await librarySetExtensionLang(id, lang);
      }
    }

    localStorage.removeItem("hagitori-library");
    console.info("[migration] library migrated from localStorage to SQLite");
  } catch (err) {
    console.warn("[migration] failed to migrate localStorage:", err);
  }
}
