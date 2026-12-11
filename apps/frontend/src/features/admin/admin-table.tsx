import type { ColumnDef } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { DataTable } from '@/shared/components/data-table';
import { FeatureEmptyState, FeaturePanel } from '@/shared/components/feature-layout';
import { QueryError, ViewSkeleton } from '@/shared/components/view-skeleton';

interface AdminTableProps<T> {
  rows: T[] | undefined;
  columns: ColumnDef<T>[];
  titleColumn?: string;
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
  titleColumn = 'name',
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
        <FeaturePanel aria-busy={loading} className="px-0 @sm/admin:px-3">
          {rows?.length ? (
            <DataTable
              density="telemetry"
              data={rows}
              columns={columns}
              searchPlaceholder={searchPlaceholder}
              enableColumnVisibility={enableColumnVisibility}
              compactRows={{ title: titleColumn, actions: 'actions' }}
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

export function AdminTableActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-1 in-[table]:justify-end [&>*]:h-auto [&>*]:min-h-10 [&>*]:max-w-full [&>*]:whitespace-normal">
      {children}
    </div>
  );
}
