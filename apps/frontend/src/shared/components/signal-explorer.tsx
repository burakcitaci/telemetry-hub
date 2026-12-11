import { useState, type ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslation } from 'react-i18next';
import { AppFilterSidebar } from './app-filter-sidebar';
import { DataTable } from './data-table';
import { TelemetryActions } from './feature-actions';
import { FeatureHeader } from './feature-header';
import { FeatureBody, FeatureContent, FeaturePage, FeaturePanel } from './feature-layout';
import { QueryError } from './view-skeleton';
import type { useExplorerResults } from '../hooks/use-explorer-results';

interface ExplorerProps<T> {
  source: 'logs' | 'traces';
  columns: ColumnDef<T>[];
  results: ReturnType<typeof useExplorerResults<T>>;
  onOpen: (row: T) => void;
  rowLabel: (row: T) => string;
  children?: ReactNode;
}

export function SignalExplorer<T>({
  source,
  columns,
  results,
  onOpen,
  rowLabel,
  children,
}: ExplorerProps<T>) {
  const { t } = useTranslation();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isLogs = source === 'logs';
  const emptyMessage = results.loading
    ? null
    : t(results.error ? 'explorer.unavailable' : 'explorer.noMatches');
  return (
    <FeaturePage>
      <FeatureHeader
        title={t(isLogs ? 'nav.logs' : 'nav.traces')}
        timeRange={results.timeRange}
        onTimeRangeChange={results.setTimeRange}
        onFiltersOpen={() => setFiltersOpen(true)}
        actions={
          <TelemetryActions
            connected={results.connected}
            paused={results.paused}
            onPausedChange={results.setPaused}
            loading={results.loading}
            onRefresh={results.refresh}
            label={t(isLogs ? 'explorer.refreshLogs' : 'explorer.refreshTraces')}
          />
        }
      />
      <FeatureBody>
        <AppFilterSidebar
          mobileOpen={filtersOpen}
          onMobileOpenChange={setFiltersOpen}
          environmentSource={source}
          timeRange={results.timeRange}
          onTimeRangeSelect={results.setTimeRange}
        />
        <FeatureContent>
          {results.error && (
            <QueryError
              title={t('explorer.loadFailed')}
              message={results.error}
              retryLabel={t('explorer.retry')}
              retryingLabel={t('explorer.retrying')}
              onRetry={results.refresh}
              isRetrying={results.loading}
              className="mb-3"
            />
          )}
          <FeaturePanel className="px-0">
            <DataTable
              columns={columns}
              data={results.rows}
              density="compact"
              manualFiltering
              searchMaxLength={255}
              stickyHeader
              label={t(isLogs ? 'nav.logs' : 'nav.traces')}
              loading={results.loading}
              cursor={results}
              searchPlaceholder={t(isLogs ? 'explorer.searchLogs' : 'explorer.searchTraces')}
              searchValue={results.searchQuery}
              onSearchChange={results.setSearchQuery}
              enablePagination={false}
              onRowClick={onOpen}
              rowActionColumn="Timestamp"
              rowLabel={rowLabel}
              emptyMessage={emptyMessage}
            />
          </FeaturePanel>
        </FeatureContent>
      </FeatureBody>
      {children}
    </FeaturePage>
  );
}
