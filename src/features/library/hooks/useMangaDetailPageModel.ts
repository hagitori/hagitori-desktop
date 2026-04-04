import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useMangaResource } from "@/features/library/hooks/useMangaResource";

export function useMangaDetailPageModel() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const mangaId = decodeURIComponent(id || "");

  const resource = useMangaResource(mangaId);

  const handleBack = () => {
    navigate(-1);
  };

  const handleOpenChapters = () => {
    navigate(`/manga/${encodeURIComponent(mangaId)}/chapters`);
  };

  return {
    t,
    ...resource,
    chapterCount: resource.storedChapters.length,
    handleBack,
    handleOpenChapters,
    handleUpdate: resource.refreshManga,
  };
}
