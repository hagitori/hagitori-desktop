import type { ReactNode } from "react";
import {
  Download,
  FolderOpen,
  Gauge,
  Palette,
  Puzzle,
} from "lucide-react";
import { Button, Select, Toggle } from "@/components/ui";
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

interface SettingsSectionProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

function SettingsSection({
  icon,
  title,
  children,
}: SettingsSectionProps) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2 text-primary">
          {icon}
        </div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {children}
      </div>
    </section>
  );
}

interface SettingsRowProps {
  title: string;
  description: string;
  children: ReactNode;
  isLast?: boolean;
  alignStart?: boolean;
}

function SettingsRow({
  title,
  description,
  children,
  isLast = false,
  alignStart = false,
}: SettingsRowProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 px-4 py-4 lg:flex-row lg:justify-between",
        alignStart ? "lg:items-start" : "lg:items-center",
        !isLast && "border-b border-border",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground/70">
          {description}
        </p>
      </div>
      <div className="w-full lg:w-auto lg:shrink-0">{children}</div>
    </div>
  );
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

      <div className="flex-1 overflow-y-auto">
        <SettingsSection
          icon={<Palette size={18} strokeWidth={2} />}
          title={appearanceTitle}
        >
          {selects.map((select, index) => (
            <SettingsRow
              key={select.id}
              title={select.label}
              description={select.description}
              isLast={index === selects.length - 1}
            >
              <Select
                id={select.id}
                value={select.value}
                options={select.options}
                onChange={select.onChange}
                className="w-full lg:w-[220px]"
              />
            </SettingsRow>
          ))}
        </SettingsSection>

        <SettingsSection
          icon={<Download size={18} strokeWidth={2} />}
          title={downloadTitle}
        >
          <SettingsRow
            title={downloadTitle}
            description={chooseDirLabel}
            isLast
            alignStart
          >
            <div className="flex w-full max-w-[420px] flex-col items-start gap-3 lg:items-end">
              <div className="w-full rounded-xl border border-border bg-muted/60 px-4 py-3">
                <p className="truncate text-sm text-foreground">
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
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          icon={<Puzzle size={18} strokeWidth={2} />}
          title={extensionsTitle}
        >
          <SettingsRow
            title={autoUpdateExtensionsLabel}
            description={autoUpdateExtensionsDescription}
            isLast
          >
            <Toggle
              checked={autoUpdateExtensions}
              onChange={onToggleAutoUpdateExtensions}
            />
          </SettingsRow>
        </SettingsSection>

        <SettingsSection
          icon={<Gauge size={18} strokeWidth={2} />}
          title={performanceTitle}
        >
          <SettingsRow
            title={maxConcurrentPagesLabel}
            description={maxConcurrentPagesDescription}
            isLast
          >
            <div className="inline-flex items-center rounded-lg border border-border bg-muted p-1">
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
          </SettingsRow>
        </SettingsSection>
      </div>
    </div>
  );
}
