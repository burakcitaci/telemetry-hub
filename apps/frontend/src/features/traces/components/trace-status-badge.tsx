import { StatusBadge } from '@/shared/components/telemetry-primitives';

export function TraceStatusBadge({ status }: { status?: string }) {
  const normalized = status?.trim().toUpperCase();
  if (normalized === 'ERROR') return <StatusBadge status="critical">Error</StatusBadge>;
  if (normalized === 'OK') return <StatusBadge status="success">OK</StatusBadge>;
  return <StatusBadge>{status || 'Unset'}</StatusBadge>;
}
