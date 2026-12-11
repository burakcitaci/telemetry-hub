import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AdminTableActions } from '../admin-table';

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
      header: t('admin.keyName'),
      cell: ({ row }) => (
        <span className="block font-medium wrap-anywhere">{row.original.name}</span>
      ),
    },
    {
      accessorKey: 'expiresAt',
      size: 220,
      header: t('admin.expires'),
      cell: ({ row }) => {
        const expiry = new Date(row.original.expiresAt);
        const count = Math.max(
          0,
          Math.ceil((expiry.getTime() - Date.now()) / MILLISECONDS_PER_DAY),
        );
        return (
          <span title={expiry.toLocaleString(language)}>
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
          <AdminTableActions>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              className="text-xs text-destructive"
              onClick={() => onRevoke(key)}
            >
              {t('admin.revokeKey')}
            </Button>
          </AdminTableActions>
        ),
    },
  ];
}
