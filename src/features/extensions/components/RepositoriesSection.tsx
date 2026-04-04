import { AlertCircle, Clock3, Globe, Layers, Trash2 } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import type { RepoMetaState } from "../hooks/useCustomRepositories";

interface RepositoriesSectionProps {
  t: (key: any) => string;
  customRepos: string[];
  repoMeta: Record<string, RepoMetaState>;
  onRemoveRepo: (url: string) => void;
}

export function RepositoriesSection({
  t,
  customRepos,
  repoMeta,
  onRemoveRepo,
}: RepositoriesSectionProps) {
  return (
    <div className="space-y-2">
      {customRepos.map((repo) => {
        const meta = repoMeta[repo];
        const title = meta?.status === "ready" && meta.repo ? meta.repo : repo;

        return (
          <Card key={repo} padding="lg" className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">
                  {title}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground/70">
                  {repo}
                </p>
              </div>

              <Button
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} strokeWidth={2} />}
                onClick={() => onRemoveRepo(repo)}
                className="text-[hsl(var(--danger))] hover:bg-[hsl(var(--danger))]/8 hover:text-[hsl(var(--danger))]"
              >
                {t("extensions.remove")}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {meta?.status === "loading" && (
                <Badge variant="info" size="sm">
                  {t("common.loading")}
                </Badge>
              )}
              {meta?.status === "error" && (
                <Badge
                  variant="danger"
                  size="sm"
                  icon={<AlertCircle size={10} strokeWidth={2} />}
                >
                  {t("common.error")}
                </Badge>
              )}
              {meta?.branch && (
                <Badge
                  variant="outline"
                  size="sm"
                  icon={<Globe size={10} strokeWidth={2} />}
                >
                  {meta.branch}
                </Badge>
              )}
              {typeof meta?.extensionsCount === "number" && (
                <Badge
                  variant="outline"
                  size="sm"
                  icon={<Layers size={10} strokeWidth={2} />}
                >
                  {meta.extensionsCount}
                </Badge>
              )}
              {meta?.updatedAt && (
                <Badge
                  variant="outline"
                  size="sm"
                  icon={<Clock3 size={10} strokeWidth={2} />}
                >
                  {meta.updatedAt}
                </Badge>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
