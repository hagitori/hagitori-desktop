import {
  Download,
  FolderOpen,
  Gauge,
  Palette,
  Puzzle,
} from "lucide-react";
import { Button, Card, Select, Toggle } from "@/components/ui";
import { cn } from "@/lib/utils";

interface SettingsOption {
  value: string;
  label: string;
}

export interface SettingsSelectItem {
  id: string;
  label: string;
  description: string;
  value: string;
  options: readonly (string | SettingsOption)[];
  onChange: (value: string) => void;
}

interface SettingsDesktopViewProps {
  title: string;
  description: string;
  appearanceTitle: string;
  downloadTitle: string;
  extensionsTitle: string;
  performanceTitle: string;
  downloadPath: string;
  chooseDirLabel: string;
  autoUpdateExtensions: boolean;
  autoUpdateExtensionsLabel: string;
  autoUpdateExtensionsDescription: string;
  maxConcurrentPages: number;
  maxConcurrentPagesLabel: string;
  maxConcurrentPagesDescription: string;
  selects: SettingsSelectItem[];
  onChooseDir: () => void;
  onToggleAutoUpdateExtensions: (checked: boolean) => void;
  onSetMaxConcurrentPages: (value: number) => void;
}

export function SettingsDesktopView({
  title,
  description,
  appearanceTitle,
  downloadTitle,
  extensionsTitle,
  performanceTitle,
  downloadPath,
  chooseDirLabel,
  autoUpdateExtensions,
  autoUpdateExtensionsLabel,
  autoUpdateExtensionsDescription,
  maxConcurrentPages,
  maxConcurrentPagesLabel,
  maxConcurrentPagesDescription,
  selects,
  onChooseDir,
  onToggleAutoUpdateExtensions,
  onSetMaxConcurrentPages,
}: SettingsDesktopViewProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="grid flex-1 gap-4 overflow-y-auto lg:grid-cols-2">
        <Card className="space-y-4" padding="lg">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Palette size={18} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {appearanceTitle}
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            {selects.map((select) => (
              <div key={select.id} className="space-y-2">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {select.label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground/70">
                    {select.description}
                  </p>
                </div>
                <Select
                  id={select.id}
                  value={select.value}
                  options={select.options}
                  onChange={select.onChange}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card className="space-y-4" padding="lg">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Download size={18} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {downloadTitle}
              </h2>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-border bg-muted/60 px-4 py-3">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {downloadTitle}
              </p>
              <p className="mt-1 truncate text-sm text-foreground">
                {downloadPath || "-"}
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              icon={<FolderOpen size={14} strokeWidth={2} />}
              onClick={onChooseDir}
            >
              {chooseDirLabel}
            </Button>
          </div>
        </Card>

        <Card className="space-y-4" padding="lg">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Puzzle size={18} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {extensionsTitle}
              </h2>
            </div>
          </div>

          <Toggle
            checked={autoUpdateExtensions}
            onChange={onToggleAutoUpdateExtensions}
            label={autoUpdateExtensionsLabel}
            description={autoUpdateExtensionsDescription}
          />
        </Card>

        <Card className="space-y-4" padding="lg">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Gauge size={18} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {performanceTitle}
              </h2>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-muted/40 px-4 py-3">
            <p className="text-sm font-medium text-foreground">
              {maxConcurrentPagesLabel}
            </p>
            <p className="mt-1 text-xs text-muted-foreground/70">
              {maxConcurrentPagesDescription}
            </p>

            <div className="mt-4 inline-flex items-center rounded-lg border border-border bg-muted p-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => onSetMaxConcurrentPages(value)}
                  className={cn(
                    "h-8 w-9 rounded-md text-xs font-semibold transition-colors duration-150",
                    maxConcurrentPages === value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
