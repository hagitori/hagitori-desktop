import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useLibraryStore } from "@/stores/library-store";
import type { LibrarySourceViewMode } from "@/features/library/types";

const DISPLAY_SETTINGS_STORAGE_KEY = "hagitori-library-source-display";
const DEFAULT_GRID_COLUMNS = 5;
const MIN_GRID_COLUMNS = 2;
const MAX_GRID_COLUMNS = 8;

interface PersistedDisplaySettings {
  viewMode: LibrarySourceViewMode;
  gridColumns: number;
}

function clampGridColumns(value: number): number {
  return Math.min(MAX_GRID_COLUMNS, Math.max(MIN_GRID_COLUMNS, value));
}

function readPersistedDisplaySettings(): PersistedDisplaySettings {
  if (typeof window === "undefined") {
    return {
      viewMode: "grid",
      gridColumns: DEFAULT_GRID_COLUMNS,
    };
  }

  try {
    const raw = window.localStorage.getItem(DISPLAY_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return {
        viewMode: "grid",
        gridColumns: DEFAULT_GRID_COLUMNS,
      };
    }

    const parsed = JSON.parse(raw) as Partial<PersistedDisplaySettings>;

    return {
      viewMode: parsed.viewMode === "list" ? "list" : "grid",
      gridColumns: clampGridColumns(Number(parsed.gridColumns) || DEFAULT_GRID_COLUMNS),
    };
  } catch {
    return {
      viewMode: "grid",
      gridColumns: DEFAULT_GRID_COLUMNS,
    };
  }
}

export function useLibrarySourcePageModel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { source } = useParams<{ source: string }>();
  const decodedSource = decodeURIComponent(source || "");
  const displayMenuRef = useRef<HTMLDivElement | null>(null);

  const [showDisplayMenu, setShowDisplayMenu] = useState(false);
  const [viewMode, setViewMode] = useState<LibrarySourceViewMode>(
    () => readPersistedDisplaySettings().viewMode,
  );
  const [gridColumns, setGridColumns] = useState<number>(
    () => readPersistedDisplaySettings().gridColumns,
  );
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === "undefined" ? 1440 : window.innerWidth,
  );

  const entries = useLibraryStore((state) => state.entries);
  const removeFromLibrary = useLibraryStore((state) => state.removeFromLibrary);
  const sourceNames = useLibraryStore((state) => state.sourceNames);

  const displayName = sourceNames[decodedSource] || decodedSource;

  const mangaList = useMemo(
    () =>
      Object.values(entries)
        .filter((entry) => entry.manga.source === decodedSource)
        .sort((left, right) => right.updatedAt - left.updatedAt),
    [entries, decodedSource],
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      DISPLAY_SETTINGS_STORAGE_KEY,
      JSON.stringify({
        viewMode,
        gridColumns,
      }),
    );
  }, [viewMode, gridColumns]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const handleResize = () => {
      setViewportWidth(window.innerWidth);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!showDisplayMenu) {
      return;
    }

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;

      if (
        displayMenuRef.current &&
        !displayMenuRef.current.contains(target)
      ) {
        setShowDisplayMenu(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowDisplayMenu(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showDisplayMenu]);

  const effectiveGridColumns = useMemo(() => {
    if (viewportWidth < 720) {
      return Math.min(gridColumns, 2);
    }

    if (viewportWidth < 1024) {
      return Math.min(gridColumns, 3);
    }

    if (viewportWidth < 1280) {
      return Math.min(gridColumns, 4);
    }

    return gridColumns;
  }, [gridColumns, viewportWidth]);

  const handleOpenManga = (mangaId: string) => {
    navigate(`/manga/${encodeURIComponent(mangaId)}`);
  };

  const handleRemove = async (event: React.MouseEvent, mangaId: string) => {
    event.stopPropagation();
    await removeFromLibrary(mangaId);
  };

  return {
    t,
    navigate,
    displayName,
    mangaList,
    viewMode,
    gridColumns,
    effectiveGridColumns,
    showDisplayMenu,
    displayMenuRef,
    handleOpenManga,
    handleRemove,
    handleToggleDisplayMenu: () => setShowDisplayMenu((current) => !current),
    handleViewModeChange: (nextMode: LibrarySourceViewMode) => {
      setViewMode(nextMode);
    },
    handleGridColumnsChange: (nextColumns: number) => {
      setViewMode("grid");
      setGridColumns(clampGridColumns(nextColumns));
    },
  };
}
