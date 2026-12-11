import type { ColumnDef } from '@tanstack/react-table';
import { Bell, BellOff, Trash2 } from 'lucide-react';
import { DataTableRowActions } from '@/shared/components/data-table';
import { displayLogQuery } from '../log-query-input';
import { formatNumber, formatRelative, type MonitorSeries, type MonitorView } from '../model';
import { MutedBadge, StatusBadge, TypeBadge } from './monitors-components';
import { MonitorGraph } from './monitor-graph';

interface MonitorColumnsOptions {
  seriesById: Record<string, MonitorSeries>;
  onMute: (id: string) => void;
  onDelete: (id: string) => void;
}

const emptySeries: MonitorSeries = { points: [], threshold: 0 };

export function monitorColumns({
  seriesById,
  onMute,
  onDelete,
}: MonitorColumnsOptions): ColumnDef<MonitorView>[] {
  return [
    {
      accessorKey: 'name',
      header: 'Monitor',
      size: 248,
      enableHiding: false,
      cell: ({ row: { original } }) => {
        const query =
          original.type === 'log'
            ? displayLogQuery(original.query, original.logAttribute)
            : original.query;
        return (
          <>
            <span className="block truncate font-medium" title={original.name}>
              {original.name}
            </span>
            <span className="block truncate type-technical text-muted-foreground" title={query}>
              {query}
            </span>
          </>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'State',
      size: 152,
      cell: ({ row: { original } }) => (
        <div className="flex flex-wrap gap-1">
          <StatusBadge status={original.status} />
          {original.isMuted && <MutedBadge />}
        </div>
      ),
    },
    {
      accessorKey: 'type',
      header: 'Type',
      size: 104,
      cell: ({ row }) => <TypeBadge type={row.original.type} />,
    },
    {
      accessorKey: 'threshold',
      header: 'Condition',
      size: 136,
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row: { original } }) => (
        <div className="whitespace-nowrap">
          {original.comparator.replace(/_/g, ' ')} {formatNumber(original.threshold)}
          <span className="block type-caption text-muted-foreground">
            over {original.evaluationWindow}
          </span>
        </div>
      ),
    },
    {
      id: 'preview',
      header: 'Trend',
      size: 112,
      cell: ({ row: { original } }) => (
        <MonitorGraph
          series={seriesById[original.id] ?? emptySeries}
          status={original.status}
          compact
        />
      ),
    },
    {
      accessorKey: 'lastEvaluatedAt',
      header: 'Last evaluated',
      size: 144,
      cell: ({ row }) => formatRelative(row.original.lastEvaluatedAt ?? undefined),
    },
    {
      accessorKey: 'lastTriggeredAt',
      header: 'Last trigger',
      size: 136,
      cell: ({ row }) => formatRelative(row.original.lastTriggeredAt),
    },
    {
      id: 'actions',
      size: 52,
      header: () => <span className="sr-only">Actions</span>,
      enableHiding: false,
      cell: ({ row: { original } }) => (
        <DataTableRowActions
          row={original}
          label={'Actions for ' + original.name}
          actions={[
            {
              label: original.isMuted ? 'Unmute' : 'Mute',
              icon: original.isMuted ? Bell : BellOff,
              onClick: (monitor) => onMute(monitor.id),
            },
            {
              label: 'Delete',
              icon: Trash2,
              destructive: true,
              onClick: (monitor) => onDelete(monitor.id),
            },
          ]}
        />
      ),
    },
  ];
}
