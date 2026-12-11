import { LayoutList, ExternalLink, GitBranch } from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import { Badge } from '@/components/ui/badge';
import { Link, useLocation } from 'react-router-dom';
import { ServiceRow } from '@/features/services/model';
import { useAuth } from '@/features/auth/auth-context';

export const columns: ColumnDef<ServiceRow>[] = [
  {
    accessorKey: 'Type',
    header: 'Type',
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <div className="h-4 w-4 rounded-sm bg-primary/10 flex items-center justify-center">
          <LayoutList className="h-3 w-3 text-primary" />
        </div>
        <span className="text-sm font-medium">{row.original.Type}</span>
      </div>
    ),
  },
  {
    accessorKey: 'ServiceName',
    header: 'Service',
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <ServiceDetailLink serviceName={row.original.ServiceName} />
        <ExternalLink className="h-3 w-3 text-muted-foreground opacity-50" />
      </div>
    ),
  },
  {
    accessorKey: 'Team',
    header: 'Team',
    cell: ({ row }) => (
      <span className="text-sm text-muted-foreground">
        {row.original.Team || '—'}
      </span>
    ),
  },
  {
    accessorKey: 'Repo',
    header: 'Repo',
    cell: () => <GitBranch className="h-4 w-4 text-muted-foreground" />,
  },
  {
    accessorKey: 'MetadataSource',
    header: 'Metadata source',
    cell: ({ row }) => (
      <Badge variant="secondary">{row.original.MetadataSource}</Badge>
    ),
  },
];

function ServiceDetailLink({ serviceName }: { serviceName: string }) {
  const { search } = useLocation();
  const { session } = useAuth();
  return (
    <Link
      to={{ pathname: `/org/${session?.tenantSlug}/services/${encodeURIComponent(serviceName)}`, search }}
      className="font-medium text-primary hover:underline"
    >
      {serviceName}
    </Link>
  );
}
