import type { ColumnDef } from "@tanstack/react-table";
import type { LogRecord } from "@/features/logs/types";
import { Badge } from "@/components/ui/badge";
import { severityAccent } from "@/components/utils/severity";
import { formatTelemetryTimestamp, getTelemetryTimestampMs } from "@/shared/lib/telemetry";
import { useActiveTrace } from "@/shared/hooks/use-active-trace";

function LogTraceLink({ traceId }: { traceId: string }) {
  const { openTrace } = useActiveTrace();
  if (!/^[a-f0-9]{32}$/i.test(traceId) || /^0{32}$/.test(traceId))
    return <span className="text-xs text-muted-foreground">N/A</span>;
  return (
    <button
      type="button"
      title={traceId}
      aria-label={`Open trace ${traceId}`}
      className="inline-flex min-h-6 items-center whitespace-nowrap rounded-sm type-technical text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onClick={(event) => {
        event.stopPropagation();
        openTrace(traceId);
      }}
    >
      {traceId.slice(0, 10)}…
    </button>
  );
}

function LogSeverity({ severity }: { severity: string }) {
  const normalized = severity?.trim().toUpperCase() || 'Unknown';
  return (
    <Badge variant="outline" aria-label={'Severity: ' + normalized}>
      <span className={'size-2 shrink-0 rounded-full ' + severityAccent(normalized)} aria-hidden="true" />
      {normalized}
    </Badge>
  );
}

export const columns: ColumnDef<LogRecord>[] = [
  {
    id: 'Timestamp',
    accessorFn: (row) => getTelemetryTimestampMs(row.Timestamp),
    enableHiding: false,
    header: 'Timestamp',
    size: 172,
    cell: ({ row }) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">
      {formatTelemetryTimestamp(row.original.Timestamp)}
    </span>,
  },
  {
    accessorKey: "SeverityText",
    header: "Severity",
    size: 96,
    cell: ({ row }) => <LogSeverity severity={row.original.SeverityText} />,
  },
  {
    accessorKey: "ServiceName",
    header: 'Service',
    size: 120,
    cell: ({ row }) => (
      <Badge variant="outline">
        {row.original.ServiceName || "Unknown service"}
      </Badge>
    ),
  },
  {
    accessorKey: "Body",
    header: 'Message',
    size: 224,
    cell: ({ row }) => (
      <span
        className="block truncate"
        title={row.original.Body}
      >
        {row.original.Body}
      </span>
    ),
  },
  {
    accessorKey: "TraceId",
    header: 'Trace ID',
    size: 116,
    cell: ({ row }) => <LogTraceLink traceId={row.original.TraceId} />,
  },
];
