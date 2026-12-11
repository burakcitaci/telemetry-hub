import { useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataTable } from '@/shared/components/data-table';
import { StatusBadge, type TelemetryStatus } from '@/shared/components/telemetry-primitives';
import { STATUS_LABELS, type InfrastructureHost, type InfrastructureSnapshot } from './model';
import { cpuText, imageUsage, ImageDetails, memoryText, PodDetails } from './resource-usage';

type Workload = InfrastructureSnapshot['workloads'][number];
type Pod = InfrastructureSnapshot['pods'][number];
type Service = InfrastructureSnapshot['services'][number];
type Image = ReturnType<typeof imageUsage>[number];

const statusTone: Record<InfrastructureHost['status'], TelemetryStatus> = {
  ok: 'success',
  warning: 'warning',
  critical: 'critical',
};

export function InfrastructureStatus({ status }: { status: InfrastructureHost['status'] }) {
  return <StatusBadge status={statusTone[status]}>{STATUS_LABELS[status]}</StatusBadge>;
}

function usageColumns<T>(
  getUsage: (row: T) => { cpuCores?: number | null; memoryBytes?: number | null } | undefined,
): ColumnDef<T>[] {
  return [
    {
      id: 'cpu',
      header: 'CPU',
      size: 96,
      accessorFn: (row) => getUsage(row)?.cpuCores ?? undefined,
      meta: { align: 'right' },
      cell: ({ getValue }) => cpuText(getValue<number | undefined>()),
    },
    {
      id: 'memory',
      header: 'Memory',
      size: 112,
      accessorFn: (row) => getUsage(row)?.memoryBytes ?? undefined,
      meta: { align: 'right' },
      cell: ({ getValue }) => memoryText(getValue<number | undefined>()),
    },
  ];
}

const workloadColumns: ColumnDef<Workload>[] = [
  { accessorKey: 'name', header: 'Name', size: 196, enableHiding: false },
  { accessorKey: 'namespace', header: 'Namespace', size: 128 },
  {
    accessorKey: 'ready',
    header: 'Readiness',
    size: 152,
    cell: ({ row: { original } }) => (
      <div className="flex items-center justify-between gap-2">
        <span className="tabular-nums">
          {original.ready}/{original.desired}
        </span>
        <InfrastructureStatus status={original.status} />
      </div>
    ),
  },
  ...usageColumns<Workload>((row) => row.usage),
];

const podColumns: ColumnDef<Pod>[] = [
  { accessorKey: 'name', header: 'Pod', size: 196, enableHiding: false },
  { accessorKey: 'namespace', header: 'Namespace', size: 128 },
  {
    accessorKey: 'phase',
    header: 'Readiness',
    size: 172,
    cell: ({ row: { original } }) => (
      <span className="tabular-nums">
        {original.phase} · {original.containers.filter((container) => container.ready).length}/
        {original.containers.length} ready
      </span>
    ),
  },
  ...usageColumns<Pod>((row) => row.usage),
];

const imageColumns: ColumnDef<Image>[] = [
  { accessorKey: 'image', header: 'Image', size: 232, enableHiding: false },
  { accessorKey: 'podCount', header: 'Pods', size: 76, meta: { align: 'right' } },
  {
    id: 'containers',
    header: 'Containers',
    size: 112,
    accessorFn: (row) => row.rows.length,
    meta: { align: 'right' },
  },
  ...usageColumns<Image>((row) => row),
];

const serviceColumns: ColumnDef<Service>[] = [
  { accessorKey: 'name', header: 'Service', size: 180, enableHiding: false },
  { accessorKey: 'namespace', header: 'Namespace', size: 128 },
  { accessorKey: 'type', header: 'Type', size: 108 },
  {
    accessorKey: 'clusterIp',
    header: 'Cluster IP',
    size: 148,
    cell: ({ getValue }) => <span className="type-technical">{getValue<string>() ?? '—'}</span>,
  },
  {
    id: 'ports',
    header: 'Ports',
    size: 132,
    accessorFn: (row) => row.ports.join(', '),
    cell: ({ getValue }) => <span className="type-technical">{getValue<string>() || '—'}</span>,
  },
];

export function InfrastructureResources({ snapshot }: { snapshot: InfrastructureSnapshot }) {
  const [namespace, setNamespace] = useState('');
  const visible = <T extends { namespace: string }>(items: T[]) =>
    namespace ? items.filter((item) => item.namespace === namespace) : items;
  const workloads = visible(snapshot.workloads);
  const pods = visible(snapshot.pods);
  const images = imageUsage(pods);
  const services = visible(snapshot.services);

  return (
    <section
      className="min-w-0 space-y-3 rounded-lg border bg-card p-4"
      aria-label="Kubernetes resources"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-section-title">Cluster resources</h2>
        <label className="flex items-center gap-2 type-form-label">
          Namespace
          <select
            value={namespace}
            onChange={(event) => setNamespace(event.target.value)}
            className="h-control max-w-48 rounded-md border border-input bg-input-surface px-2"
          >
            <option value="">All namespaces</option>
            {snapshot.namespaces.map(({ name }) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      </div>
      <Tabs defaultValue="workloads">
        <TabsList className="h-auto min-h-control flex-wrap justify-start">
          <TabsTrigger value="workloads">
            Workloads <span className="tabular-nums">{workloads.length}</span>
          </TabsTrigger>
          <TabsTrigger value="pods">
            Pods <span className="tabular-nums">{pods.length}</span>
          </TabsTrigger>
          <TabsTrigger value="images">
            Images <span className="tabular-nums">{images.length}</span>
          </TabsTrigger>
          <TabsTrigger value="services">
            Services <span className="tabular-nums">{services.length}</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="workloads">
          <DataTable
            label="Workloads"
            data={workloads}
            columns={workloadColumns}
            getRowId={(row) => row.id}
            density="compact"
            rowLabel={(row) => row.name}
            emptyMessage="No workloads found."
            renderDetail={(row) => (
              <p className="wrap-anywhere">
                {row.kind} · Available {row.available} · Desired {row.desired} ·{' '}
                {row.podIds?.length ?? '—'} pods · ID {row.id}
              </p>
            )}
          />
        </TabsContent>
        <TabsContent value="pods">
          <DataTable
            label="Pods"
            data={pods}
            columns={podColumns}
            getRowId={(row) => row.id}
            density="compact"
            rowLabel={(row) => row.name}
            emptyMessage="No pods found."
            renderDetail={(row) => <PodDetails pod={row} />}
          />
        </TabsContent>
        <TabsContent value="images">
          <DataTable
            label="Images"
            data={images}
            columns={imageColumns}
            getRowId={(row) => row.image}
            density="compact"
            rowLabel={(row) => row.image}
            emptyMessage="No container images found."
            renderDetail={(row) => <ImageDetails image={row} />}
          />
        </TabsContent>
        <TabsContent value="services">
          <DataTable
            label="Kubernetes services"
            data={services}
            columns={serviceColumns}
            getRowId={(row) => row.id}
            density="compact"
            emptyMessage="No services found."
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}
