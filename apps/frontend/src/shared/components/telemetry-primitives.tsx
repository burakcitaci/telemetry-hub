import type { ComponentProps } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { TelemetryWidget } from './telemetry-widget';

export type TelemetryStatus =
  'neutral' | 'success' | 'warning' | 'critical' | 'information' | 'stale' | 'unavailable';

const valueColors: Record<TelemetryStatus, string> = {
  neutral: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning',
  critical: 'text-destructive',
  information: 'text-information',
  stale: 'text-stale',
  unavailable: 'text-unavailable',
};

const statusVariants: Record<TelemetryStatus, ComponentProps<typeof Badge>['variant']> = {
  neutral: 'secondary',
  success: 'success',
  warning: 'warning',
  critical: 'destructive',
  information: 'info',
  stale: 'stale',
  unavailable: 'unavailable',
};

const statusLabels: Record<TelemetryStatus, string> = {
  neutral: 'Unknown',
  success: 'Healthy',
  warning: 'Warning',
  critical: 'Critical',
  information: 'Active',
  stale: 'Stale',
  unavailable: 'Unavailable',
};

type StatusSpanProps = ComponentProps<'span'> & { status?: TelemetryStatus };

export function DataValue({ status = 'neutral', className, ...props }: StatusSpanProps) {
  return (
    <span
      {...props}
      className={cn(
        'inline-block whitespace-nowrap tabular-nums tracking-tight',
        valueColors[status],
        className,
      )}
    />
  );
}

export function StatusBadge({
  status = 'neutral',
  children,
  className,
  ...props
}: StatusSpanProps) {
  return (
    <Badge
      {...props}
      variant={statusVariants[status]}
      className={cn('whitespace-nowrap', className)}
    >
      {children ?? statusLabels[status]}
    </Badge>
  );
}

/** Put content directly inside; CardContent/CardHeader add their own padding. */
export function MetricCard({ className, ...props }: ComponentProps<typeof Card>) {
  return <TelemetryWidget {...props} className={cn('min-w-0', className)} />;
}
