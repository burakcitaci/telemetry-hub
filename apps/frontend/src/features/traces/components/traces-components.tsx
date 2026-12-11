import { PanelLeft } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import type { TraceSummary } from '@/features/traces/types';
import { Badge } from '@/components/ui/badge';
import { TraceStatusBadge } from './trace-status-badge';
import { Button } from '@/components/ui/button';
import {
  formatDuration,
  formatTelemetryTimestamp,
  getTelemetryTimestampMs,
} from '@/shared/lib/telemetry';

export const columns: ColumnDef<TraceSummary>[] = [
  {
    id: 'Timestamp',
    accessorFn: (row) => getTelemetryTimestampMs(row.Timestamp),
    enableHiding: false,
    header: 'Timestamp',
    size: 172,
    cell: ({ row }) => (
      <span className="whitespace-nowrap tabular-nums text-muted-foreground">
        {formatTelemetryTimestamp(row.original.Timestamp)}
      </span>
    ),
  },
  {
    accessorKey: 'ServiceName',
    header: 'Service',
    size: 120,
    cell: ({ row }) => (
      <Badge variant="outline">{row.original.ServiceName}</Badge>
    ),
  },
  {
    accessorKey: 'SpanName',
    header: 'Operation',
    size: 224,
    cell: ({ row }) => (
      <span
        className="block truncate"
        title={row.original.SpanName}
      >
        {row.original.SpanName}
      </span>
    ),
  },
  {
    accessorKey: 'TraceId',
    header: 'Trace ID',
    cell: ({ row }) => (
      <span className="block truncate type-technical">
        {row.original.TraceId}
      </span>
    ),
  },
  {
    accessorKey: 'Duration',
    meta: { align: 'right' },
    header: 'Duration',
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-muted-foreground">
        {formatDuration(row.original.Duration)}
      </span>
    ),
  },
  {
    accessorKey: 'SpanCount',
    meta: { align: 'right' },
    header: 'Spans',
    cell: ({ row }) => (
      <span className="text-muted-foreground">
        {row.original.SpanCount}
      </span>
    ),
  },
  {
    accessorKey: 'ServiceCount',
    meta: { align: 'right' },
    header: 'Services',
    cell: ({ row }) => (
      <span className="text-muted-foreground">
        {row.original.ServiceCount}
      </span>
    ),
  },
  {
    accessorKey: 'StatusCode',
    header: 'Status',
    cell: ({ row }) => <TraceStatusBadge status={row.original.StatusCode} />,
  },
];

export const TracesSidebarShell: React.FC<{
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ open, onToggle, children }) => {
  if (!open) {
    return (
      <aside className="flex w-11 shrink-0 flex-col items-center border-r bg-muted/30 py-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          title="Expand sidebar"
          className="h-8 w-8"
        >
          <PanelLeft className="h-4 w-4" />
        </Button>
      </aside>
    );
  }

  return (
    <aside className="flex w-64 sm:w-72 shrink-0 flex-col border-r bg-muted/30 min-h-0">
      {/* Header — matches the metrics page look:
          uppercase muted title on the left, collapse icon on the right. */}
      <div className="flex shrink-0 items-center justify-between border-b px-3 py-2">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Filters
        </span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggle}
          title="Collapse sidebar"
          className="h-7 w-7"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Keep the compact table header row aligned with the shared filter layout; we don't
          duplicate the title. This targets the first child block inside
          its scroll container. */}
      <div className="traces-sidebar-body min-h-0 flex-1 overflow-y-auto [&>*:first-child>div:first-child]:hidden">
        {children}
      </div>
    </aside>
  );
};
