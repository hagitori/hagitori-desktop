import type { Chapter } from "@/types";

export interface SelectableChapter extends Chapter {
  selected: boolean;
}
