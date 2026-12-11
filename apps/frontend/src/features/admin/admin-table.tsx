import type { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@/shared/components/data-table';
import { FeatureEmptyState, FeaturePanel } from '@/shared/components/feature-layout';
import { QueryError, ViewSkeleton } from '@/shared/components/view-skeleton';

interface AdminTableProps<T> {
  rows: T[] | undefined;
  columns: ColumnDef<T>[];
  searchPlaceholder: string;
  enableColumnVisibility?: boolean;
  emptyLabel: string;
  error: string;
  loading: boolean;
  reload: () => Promise<void>;
}

export function AdminTable<T>({
  rows,
  columns,
  searchPlaceholder,
  enableColumnVisibility,
  emptyLabel,
  error,
  loading,
  reload,
}: AdminTableProps<T>) {
  const { t } = useTranslation();
  return (
    <>
      {error && (
        <QueryError
          title={t('admin.loadFailed')}
          message={error}
          onRetry={reload}
          isRetrying={loading}
        />
      )}
      {(loading || rows?.length || !error) && (
        <FeaturePanel aria-busy={loading}>
          {rows?.length ? (
            <DataTable
              density="telemetry"
              data={rows}
              columns={columns}
              searchPlaceholder={searchPlaceholder}
              enableColumnVisibility={enableColumnVisibility}
            />
          ) : loading ? (
            <ViewSkeleton showHeader={false} variant="list" label={t('admin.loading')} />
          ) : (
            <FeatureEmptyState>{emptyLabel}</FeatureEmptyState>
          )}
        </FeaturePanel>
      )}
    </>
  );
}
