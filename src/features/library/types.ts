import type { Chapter, LibraryEntry } from "@/types";

export interface SelectableChapter extends Chapter {
  selected: boolean;
}

export type LibrarySourceViewMode = "grid" | "list";

export type LibrarySourceEntry = LibraryEntry;
