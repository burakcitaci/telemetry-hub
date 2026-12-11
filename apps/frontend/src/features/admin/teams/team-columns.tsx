import type { ColumnDef } from '@tanstack/react-table';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import { DataTableColumnHeader } from '@/shared/components/data-table';
import { Link } from 'react-router-dom';
import { platformFilterSearch } from '@/shared/lib/platform-filters';
import type { Team, User } from '../presentation';

interface TeamColumnOptions {
  t: TFunction;
  base: string;
  search: string;
  users: User[] | undefined;
  busy: boolean;
  onEdit: (trigger: HTMLButtonElement, team: Team) => void;
  onDelete: (team: Team) => void;
}

export function teamColumns({
  t,
  base,
  search,
  users,
  busy,
  onEdit,
  onDelete,
}: TeamColumnOptions): ColumnDef<Team>[] {
  return [
    {
      accessorKey: 'name',
      size: 220,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.teamName')} />,
      cell: ({ row }) => (
        <Link
          className="block truncate font-medium underline-offset-4 hover:underline"
          title={row.original.name}
          to={base + '/admin/teams/' + encodeURIComponent(row.original.id)}
        >
          {row.original.name}
        </Link>
      ),
    },
    {
      accessorKey: 'id',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('admin.teamSlug')} />,
      cell: ({ row }) => (
        <span className="block truncate font-mono text-muted-foreground" title={row.original.id}>
          {row.original.id}
        </span>
      ),
    },
    {
      id: 'members',
      size: 100,
      header: () => t('admin.members'),
      cell: ({ row }) =>
        users ? users.filter((user) => user.teamId === row.original.id).length : '—',
    },
    {
      id: 'actions',
      size: 330,
      header: () => <span className="sr-only">{t('admin.actions')}</span>,
      enableHiding: false,
      cell: ({ row }) => (
        <div className="flex flex-wrap justify-end gap-1">
          <Button size="sm" variant="ghost" asChild>
            <Link
              to={{
                pathname: base + '/admin/users',
                search: teamSearch(search, 'teamId', row.original.id),
              }}
            >
              {t('admin.manageMembers')}
            </Link>
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <Link
              to={{
                pathname: base + '/monitors',
                search: teamSearch(search, 'team', row.original.id, true),
              }}
            >
              {t('admin.createTeamMonitor')}
            </Link>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            id={'edit-team-' + row.original.id}
            disabled={busy}
            onClick={(event) => onEdit(event.currentTarget, row.original)}
          >
            {t('admin.edit')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs text-destructive"
            disabled={busy}
            onClick={() => onDelete(row.original)}
          >
            {t('admin.delete')}
          </Button>
        </div>
      ),
    },
  ];
}

function teamSearch(search: string, key: string, id: string, createMonitor = false) {
  const params = new URLSearchParams(platformFilterSearch(search));
  params.set(key, id);
  if (createMonitor) {
    params.set('new', '1');
    params.delete('globalStatus');
  }
  return '?' + params;
}
