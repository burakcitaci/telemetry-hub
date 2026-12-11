import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { DataTableColumnHeader } from '@/shared/components/data-table';

export interface MaintenanceWindow {
  id: string;
  name: string;
  team_id?: string;
  service?: string;
  starts_at: string;
  ends_at: string;
  cancelled_at?: string;
}

interface MaintenanceColumnOptions {
  t: TFunction;
  language: string;
  now: number;
  busy: boolean;
  onCancel: (item: MaintenanceWindow) => void;
}

function windowStatus(item: MaintenanceWindow, now: number) {
  if (item.cancelled_at) return 'cancelled';
  if (Date.parse(item.ends_at) <= now) return 'ended';
  return Date.parse(item.starts_at) <= now ? 'active' : 'scheduled';
}

export function maintenanceColumns({
  t,
  language,
  now,
  busy,
  onCancel,
}: MaintenanceColumnOptions): ColumnDef<MaintenanceWindow>[] {
  const dateTime = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const formatDate = (time: number) => (Number.isFinite(time) ? dateTime.format(time) : '—');
  return [
    {
      accessorKey: 'name',
      size: 180,
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('admin.maintenanceName')} />
      ),
      cell: ({ row }) => (
        <span className="block truncate font-medium" title={row.original.name}>
          {row.original.name}
        </span>
      ),
    },
    {
      id: 'team',
      accessorFn: (item) => item.team_id || t('admin.anyMaintenanceTeam'),
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.team')} />,
      cell: ({ getValue }) => {
        const team = getValue<string>();
        return (
          <span className="block truncate" title={team}>
            {team}
          </span>
        );
      },
    },
    {
      id: 'service',
      accessorFn: (item) => item.service || t('admin.anyMaintenanceService'),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('admin.maintenanceService')} />
      ),
      cell: ({ getValue }) => {
        const service = getValue<string>();
        return (
          <span className="block truncate" title={service}>
            {service}
          </span>
        );
      },
    },
    {
      id: 'start',
      accessorFn: (item) => Date.parse(item.starts_at),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('admin.maintenanceStart')} />
      ),
      cell: ({ getValue }) => formatDate(getValue<number>()),
    },
    {
      id: 'end',
      accessorFn: (item) => Date.parse(item.ends_at),
      header: ({ column }) => (
        <DataTableColumnHeader column={column} title={t('admin.maintenanceEnd')} />
      ),
      cell: ({ getValue }) => formatDate(getValue<number>()),
    },
    {
      id: 'status',
      size: 110,
      header: t('admin.status'),
      cell: ({ row }) => t(`admin.maintenanceStatus.${windowStatus(row.original, now)}`),
    },
    {
      id: 'actions',
      size: 140,
      header: () => <span className="sr-only">{t('admin.actions')}</span>,
      enableHiding: false,
      cell: ({ row: { original: item } }) => {
        const status = windowStatus(item, now);
        if (status === 'cancelled' || status === 'ended') return null;
        return (
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-destructive"
              disabled={busy}
              onClick={() => onCancel(item)}
            >
              {t('admin.cancelWindow')}
            </Button>
          </div>
        );
      },
    },
  ];
}
