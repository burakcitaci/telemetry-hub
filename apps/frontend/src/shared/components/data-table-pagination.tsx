import type { Table } from '@tanstack/react-table';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface CursorPagination {
  hasPrevious: boolean;
  hasMore: boolean;
  pageNumber: number;
  movePage: (direction: -1 | 1) => void;
}

export function DataTablePagination<T>({
  table,
  numbered,
  cursor,
  selectedCount,
  loading,
}: {
  table: Table<T>;
  numbered: boolean;
  cursor?: CursorPagination;
  selectedCount?: number;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const { pageIndex, pageSize } = table.getState().pagination;
  const totalRows = table.getFilteredRowModel().rows.length;
  const totalPages = Math.max(table.getPageCount(), 1);
  const sizes = [...new Set([5, 10, 20, 30, 40, 50, pageSize])].sort((a, b) => a - b);
  const canGoBack = cursor?.hasPrevious ?? table.getCanPreviousPage();
  const canGoForward = cursor?.hasMore ?? table.getCanNextPage();
  const hasNavigation = numbered || (cursor && (cursor.hasPrevious || cursor.hasMore));

  return (
    <div
      data-slot="data-table-pagination"
      className="flex flex-wrap items-center justify-between gap-2 type-caption text-muted-foreground"
    >
      <span className="tabular-nums">
        {selectedCount === undefined
          ? t(cursor ? 'table.pageResults' : 'table.resultsCount', { count: totalRows })
          : t('table.selectedCount', { selected: selectedCount, total: totalRows })}
        {cursor && table.getState().sorting.length > 0 && (
          <span role="status"> · {t('table.sortedPageOnly')}</span>
        )}
      </span>
      {hasNavigation && (
        <nav
          className="ml-auto flex flex-wrap items-center gap-2"
          aria-label={t('explorer.pagination')}
        >
          {numbered && (
            <label className="flex items-center gap-2">
              <span>{t('table.rows')}</span>
              <Select
                value={String(pageSize)}
                onValueChange={(value) => table.setPageSize(Number(value))}
                disabled={loading}
              >
                <SelectTrigger
                  aria-label={t('table.rowsPerPage')}
                  className="h-control-small w-auto gap-2 tabular-nums"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent side="top">
                  {sizes.map((size) => (
                    <SelectItem key={size} value={String(size)}>
                      {size}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
          )}
          <span className="whitespace-nowrap tabular-nums" aria-live="polite">
            {cursor
              ? t('explorer.page', { number: cursor.pageNumber })
              : t('table.pageOf', { page: pageIndex + 1, total: totalPages })}
          </span>
          <div className="flex items-center gap-1">
            {numbered && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={t('table.first')}
                title={t('table.first')}
                onClick={() => table.firstPage()}
                disabled={loading || !canGoBack}
              >
                <ChevronFirst aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t('explorer.previous')}
              title={t('explorer.previous')}
              disabled={loading || !canGoBack}
              onClick={() => (cursor ? cursor.movePage(-1) : table.previousPage())}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label={t('explorer.next')}
              title={t('explorer.next')}
              disabled={loading || !canGoForward}
              onClick={() => (cursor ? cursor.movePage(1) : table.nextPage())}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
            {numbered && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                aria-label={t('table.last')}
                title={t('table.last')}
                onClick={() => table.lastPage()}
                disabled={loading || !canGoForward}
              >
                <ChevronLast aria-hidden="true" />
              </Button>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
