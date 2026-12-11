import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { DataTableColumnHeader } from '@/shared/components/data-table';
import { Badge } from '@/components/ui/badge';
import type { Team, User } from '../presentation';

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
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('auth.email')} />,
      cell: ({ row }) => (
        <span className="block truncate font-medium" title={row.original.email}>
          {row.original.email}
        </span>
      ),
    },
    {
      accessorKey: 'role',
      size: 110,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.role')} />,
      cell: ({ row }) => (
        <Badge variant={row.original.role === 'admin' ? 'secondary' : 'outline'}>
          {t(row.original.role === 'admin' ? 'admin.orgAdmin' : 'admin.member')}
        </Badge>
      ),
    },
    {
      accessorKey: 'teamId',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.team')} />,
      cell: ({ row }) => {
        const name =
          teams?.find((team) => team.id === row.original.teamId)?.name ?? row.original.teamId;
        return (
          <span className="block truncate" title={name}>
            {name ?? '—'}
          </span>
        );
      },
    },
    {
      id: 'actions',
      size: 160,
      header: () => <span className="sr-only">{t('admin.actions')}</span>,
      enableHiding: false,
      cell: ({ row: { original: user } }) => (
        <div className="flex justify-end">
          <Button
            id={`edit-user-${user.id}`}
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            disabled={busy || !teams}
            onClick={(event) => onEdit(event.currentTarget, user)}
          >
            {t('admin.edit')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs text-destructive"
            disabled={busy}
            onClick={() => onDelete(user)}
          >
            {t('admin.delete')}
          </Button>
        </div>
      ),
    },
  ];
}
