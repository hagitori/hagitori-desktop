import { ArrowRight, ArrowUpCircle, Puzzle } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import type { ExtensionUpdateInfo } from "@/types";

interface PendingUpdatesSectionProps {
  t: (key: any) => string;
  updates: ExtensionUpdateInfo[];
  onUpdate: (ext: ExtensionUpdateInfo) => void;
  onUpdateAll: () => void;
  isUpdating: boolean;
  updatingId?: string;
  isUpdatingAll: boolean;
}

function formatVersionId(versionId: number): string {
  return `0.1.${Math.max(0, versionId - 1)}`;
}

export function PendingUpdatesSection({
  t,
  updates,
  onUpdate,
  onUpdateAll,
  isUpdating,
  updatingId,
  isUpdatingAll,
}: PendingUpdatesSectionProps) {
  if (updates.length === 0) {
    return null;
  }

  return (
    <section className="mb-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">
          {t("extensions.updatesPending")}
        </h3>
        <Button
          variant="primary"
          size="sm"
          icon={<ArrowUpCircle size={14} strokeWidth={2} />}
          onClick={onUpdateAll}
          disabled={isUpdatingAll}
        >
          {isUpdatingAll ? t("extensions.updating") : t("extensions.updateAll")}
        </Button>
      </div>

      <div className="space-y-2">
        {updates.map((ext) => {
          const isThisUpdating = isUpdating && updatingId === ext.id;
          return (
            <Card key={ext.id} padding="md" className="rounded-xl">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-primary/10">
                  {ext.iconUrl ? (
                    <img
                      src={ext.iconUrl}
                      alt={ext.name}
                      className="h-10 w-10 rounded-lg object-cover"
                    />
                  ) : (
                    <Puzzle size={18} strokeWidth={1.5} className="text-primary" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-foreground">
                      {ext.name}
                    </h4>
                    <Badge variant="default" size="sm">
                      {ext.lang}
                    </Badge>
                    {ext.localVersionId != null && (
                      <Badge
                        variant="outline"
                        size="sm"
                        className="flex items-center gap-1"
                      >
                        <span>v{formatVersionId(ext.localVersionId)}</span>
                        <ArrowRight size={12} strokeWidth={2} />
                        <span>v{formatVersionId(ext.remoteVersionId)}</span>
                      </Badge>
                    )}
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  icon={<ArrowUpCircle size={14} strokeWidth={2} />}
                  onClick={() => onUpdate(ext)}
                  disabled={isThisUpdating || isUpdatingAll}
                >
                  {isThisUpdating
                    ? t("extensions.updating")
                    : t("extensions.updateAvailable")}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
