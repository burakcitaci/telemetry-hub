import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { DataTableColumnHeader } from '@/shared/components/data-table';
import { Badge } from '@/components/ui/badge';

const MILLISECONDS_PER_DAY = 86_400_000;

export interface IngestionKey {
  id: string;
  name: string;
  teamId: string;
  expiresAt: number;
  revokedAt?: number;
}

interface IngestionKeyColumnOptions {
  t: TFunction;
  language: string;
  busy: boolean;
  onRevoke: (key: IngestionKey) => void;
}

export function ingestionKeyColumns({
  t,
  language,
  busy,
  onRevoke,
}: IngestionKeyColumnOptions): ColumnDef<IngestionKey>[] {
  return [
    {
      accessorKey: 'name',
      size: 180,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.keyName')} />,
      cell: ({ row }) => (
        <span className="block truncate font-medium" title={row.original.name}>
          {row.original.name}
        </span>
      ),
    },
    {
      accessorKey: 'expiresAt',
      size: 220,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.expires')} />,
      cell: ({ row }) => {
        const expiry = new Date(row.original.expiresAt);
        const count = Math.max(
          0,
          Math.ceil((expiry.getTime() - Date.now()) / MILLISECONDS_PER_DAY),
        );
        return (
          <span className="whitespace-nowrap" title={expiry.toLocaleString(language)}>
            {expiry.toLocaleDateString(language, { dateStyle: 'medium' })}{' '}
            <span className="text-muted-foreground">({t('admin.daysRemaining', { count })})</span>
          </span>
        );
      },
    },
    {
      id: 'status',
      size: 100,
      header: t('admin.status'),
      cell: ({ row: { original: key } }) => {
        const state = key.revokedAt
          ? 'revoked'
          : key.expiresAt <= Date.now()
            ? 'expired'
            : 'active';
        return (
          <Badge variant={state === 'active' ? 'success' : 'outline'}>
            {t(`admin.keyStatus.${state}`)}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      size: 110,
      header: () => <span className="sr-only">{t('admin.actions')}</span>,
      enableHiding: false,
      cell: ({ row: { original: key } }) =>
        !key.revokedAt && (
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              className="h-7 text-xs text-destructive"
              onClick={() => onRevoke(key)}
            >
              {t('admin.revokeKey')}
            </Button>
          </div>
        ),
    },
  ];
}
