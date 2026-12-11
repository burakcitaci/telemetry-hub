import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Team, User } from '../presentation';
import { AdminTableActions } from '../admin-table';

interface UserColumnOptions {
  t: TFunction;
  teams: Team[] | undefined;
  busy: boolean;
  onEdit: (trigger: HTMLButtonElement, user: User) => void;
  onDelete: (user: User) => void;
}

export function userColumns({
  t,
  teams,
  busy,
  onEdit,
  onDelete,
}: UserColumnOptions): ColumnDef<User>[] {
  return [
    {
      accessorKey: 'email',
      size: 240,
      header: t('auth.email'),
      cell: ({ row }) => (
        <span className="block font-medium wrap-anywhere">{row.original.email}</span>
      ),
    },
    {
      accessorKey: 'role',
      size: 110,
      header: t('admin.role'),
      cell: ({ row }) => (
        <Badge variant={row.original.role === 'admin' ? 'secondary' : 'outline'}>
          {t(row.original.role === 'admin' ? 'admin.orgAdmin' : 'admin.member')}
        </Badge>
      ),
    },
    {
      accessorKey: 'teamId',
      header: t('admin.team'),
      cell: ({ row }) => {
        const name =
          teams?.find((team) => team.id === row.original.teamId)?.name ?? row.original.teamId;
        return <span className="block wrap-anywhere">{name ?? '—'}</span>;
      },
    },
    {
      id: 'actions',
      size: 160,
      header: () => <span className="sr-only">{t('admin.actions')}</span>,
      enableHiding: false,
      cell: ({ row: { original: user } }) => (
        <AdminTableActions>
          <Button
            id={`edit-user-${user.id}`}
            size="sm"
            variant="ghost"
            className="text-xs"
            disabled={busy || !teams}
            onClick={(event) => onEdit(event.currentTarget, user)}
          >
            {t('admin.edit')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-xs text-destructive"
            disabled={busy}
            onClick={() => onDelete(user)}
          >
            {t('admin.delete')}
          </Button>
        </AdminTableActions>
      ),
    },
  ];
}
