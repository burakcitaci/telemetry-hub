import { useTranslation } from "react-i18next";
import type { ComponentProps, ReactNode } from "react";
import { TimeRangePicker } from "@/shared/components/time-range-picker";
import { cn } from "@/lib/utils";
import { CopyInvestigationLink } from "./copy-investigation-link";
import { Filter } from "lucide-react";
import { Button } from "@/components/ui/button";

type TimeRangeProps = ComponentProps<typeof TimeRangePicker>;

export interface FeatureHeaderProps {
  title: string;
  titleActions?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  timeRange?: TimeRangeProps["value"];
  onTimeRangeChange?: TimeRangeProps["onChange"];
  className?: string;
  onFiltersOpen?: () => void;
}

export function FeatureHeader({
  title,
  titleActions,
  description,
  children,
  actions,
  timeRange,
  onTimeRangeChange,
  className,
  onFiltersOpen,
}: FeatureHeaderProps) {
  const { t } = useTranslation();
  return (
    <header
      className={cn(
        "relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border pb-3 text-foreground",
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="type-page-title tracking-tight">{title}</h1>
          {titleActions}
        </div>
        {description && (
          <div className="mt-1 type-secondary text-muted-foreground">
            {description}
          </div>
        )}
      </div>
      {children && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {children}
        </div>
      )}
      <div
        data-slot="feature-header-actions"
        className="ml-auto flex max-w-full min-w-0 flex-wrap items-center justify-end gap-2"
      >
        {actions}
        {timeRange && <CopyInvestigationLink />}
        {timeRange && onTimeRangeChange && (
          <TimeRangePicker value={timeRange} onChange={onTimeRangeChange} />
        )}
        {onFiltersOpen && (
          <Button
            variant="ghost"
            size="icon"
            className="size-8 lg:hidden"
            aria-label={t('explorer.filters')}
            data-feature-filter-toggle
            aria-haspopup="dialog"
            onClick={onFiltersOpen}
          >
            <Filter className="size-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </header>
  );
}
