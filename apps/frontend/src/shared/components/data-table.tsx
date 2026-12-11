import { Fragment, useEffect, useState, type ReactNode } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type RowData,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { DataTableToolbar } from './data-table-toolbar';
import { DataTablePagination, type CursorPagination } from './data-table-pagination';

declare module '@tanstack/react-table' {
  // TanStack requires these exact type parameters when extending ColumnMeta.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    label?: string;
    align?: 'right';
  }
}

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  label?: string;
  density?: 'standard' | 'compact';
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  enableSearch?: boolean;
  enableColumnVisibility?: boolean;
  enablePagination?: boolean;
  enableRowSelection?: boolean;
  pageSize?: number;
  cursor?: CursorPagination;
  searchMaxLength?: number;
  manualFiltering?: boolean;
  stickyHeader?: boolean;
  loading?: boolean;
  emptyMessage?: ReactNode;
  filters?: ReactNode;
  getRowId?: (row: TData) => string;
  onRowClick?: (row: TData) => void;
  rowActionColumn?: string;
  renderDetail?: (row: TData) => ReactNode;
  rowLabel?: (row: TData) => string;
  selectionActions?: (rows: TData[]) => ReactNode;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  label,
  density = 'standard',
  searchPlaceholder,
  searchValue,
  onSearchChange,
  enableSearch = true,
  enableColumnVisibility = true,
  enablePagination = true,
  enableRowSelection = false,
  pageSize = 20,
  cursor,
  searchMaxLength,
  manualFiltering = false,
  stickyHeader = false,
  loading = false,
  emptyMessage,
  filters,
  getRowId,
  onRowClick,
  rowActionColumn,
  renderDetail,
  rowLabel,
  selectionActions,
}: DataTableProps<TData, TValue>) {
  const { t } = useTranslation();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });
  const globalFilter = searchValue ?? search;
  const setFilter = onSearchChange ?? setSearch;
  const numberedPagination = enablePagination && !cursor;
  const table = useReactTable({
    data,
    columns,
    getRowId,
    autoResetPageIndex: false,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: numberedPagination ? getPaginationRowModel() : undefined,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: (updater) => {
      setSorting(updater);
      table.firstPage();
    },
    onPaginationChange: setPagination,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    enableRowSelection,
    enableMultiSort: false,
    globalFilterFn: 'includesString',
    manualFiltering,
    state: { sorting, columnVisibility, rowSelection, globalFilter, pagination },
  });

  useEffect(() => {
    setPagination({ pageIndex: 0, pageSize });
  }, [pageSize]);

  useEffect(() => {
    table.firstPage();
  }, [globalFilter, table]);

  // Background snapshots can replace the rows without changing the current page.
  const lastPage = Math.max(0, table.getPageCount() - 1);
  useEffect(() => {
    if (numberedPagination && !loading && pagination.pageIndex > lastPage) {
      table.setPageIndex(lastPage);
    }
  }, [lastPage, loading, numberedPagination, pagination.pageIndex, table]);

  const visibleColumns = table.getVisibleLeafColumns();
  const rows = table.getRowModel().rows;
  const hasRowAction = !!(renderDetail || (onRowClick && !rowActionColumn));
  const columnCount = Math.max(
    visibleColumns.length + Number(hasRowAction) + Number(enableRowSelection),
    1,
  );
  const selectedRows = enableRowSelection ? table.getFilteredSelectedRowModel().rows : [];

  return (
    <div
      data-slot="data-table"
      data-density={density}
      className="group/table min-w-0 space-y-3"
      aria-busy={loading}
    >
      <DataTableToolbar
        table={table}
        search={
          enableSearch
            ? {
                label: searchPlaceholder ?? t('table.search'),
                value: globalFilter,
                onChange: setFilter,
                maxLength: searchMaxLength,
              }
            : undefined
        }
        filters={filters}
        showView={enableColumnVisibility}
      />
      <Table
        aria-label={label ?? t('table.results')}
        style={{
          minWidth: table.getTotalSize() + 40 * (Number(hasRowAction) + Number(enableRowSelection)),
        }}
        className="table-fixed"
        scrollClassName={stickyHeader ? 'max-h-[min(70dvh,48rem)] overflow-auto' : undefined}
      >
        <colgroup>
          {enableRowSelection && <col className="w-10" />}
          {hasRowAction && <col className="w-10" />}
          {visibleColumns.map((column) => (
            <col key={column.id} style={{ width: column.getSize() }} />
          ))}
        </colgroup>
        <TableHeader className={stickyHeader ? 'sticky top-0 z-10' : undefined}>
          {table.getHeaderGroups().map((group, index) => (
            <TableRow key={group.id} className="hover:bg-card">
              {index === 0 && enableRowSelection && (
                <TableHead scope="col" rowSpan={table.getHeaderGroups().length} className="px-2">
                  <Checkbox
                    ref={(input) => {
                      if (input) input.indeterminate = table.getIsSomePageRowsSelected();
                    }}
                    aria-label={t('table.selectPage')}
                    checked={table.getIsAllPageRowsSelected()}
                    onChange={table.getToggleAllPageRowsSelectedHandler()}
                    disabled={!rows.length}
                  />
                </TableHead>
              )}
              {index === 0 && hasRowAction && (
                <TableHead scope="col" rowSpan={table.getHeaderGroups().length} className="px-0">
                  <span className="sr-only">{t('table.details')}</span>
                </TableHead>
              )}
              {group.headers.map((header) => {
                const { column } = header;
                const definition = column.columnDef.header;
                const sort = column.getIsSorted();
                const align = column.columnDef.meta?.align;
                return (
                  <TableHead
                    key={header.id}
                    scope={header.colSpan > 1 ? 'colgroup' : 'col'}
                    colSpan={header.colSpan}
                    aria-sort={sort ? (sort === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={cn(
                      'whitespace-nowrap',
                      align === 'right' && 'text-right tabular-nums',
                    )}
                  >
                    {!header.isPlaceholder &&
                      (typeof definition === 'string' ? (
                        <DataTableColumnHeader column={column} title={definition} />
                      ) : (
                        flexRender(definition, header.getContext())
                      ))}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const isExpanded = !!expanded[row.id];
            const actionLabel = t(isExpanded ? 'table.hideDetails' : 'table.openDetails');
            const Icon = renderDetail ? ChevronDown : ArrowRight;
            return (
              <Fragment key={row.id}>
                <TableRow
                  data-slot="data-table-row"
                  data-state={row.getIsSelected() ? 'selected' : undefined}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          const target = event.target as Element;
                          if (
                            event.currentTarget.contains(target) &&
                            !target.closest(
                              'a,button,input,select,textarea,label,summary,[role="button"],[role="checkbox"],[contenteditable]',
                            )
                          ) {
                            onRowClick(row.original);
                          }
                        }
                      : undefined
                  }
                >
                  {enableRowSelection && (
                    <TableCell className="px-2">
                      <Checkbox
                        aria-label={t('table.selectRow', {
                          row: rowLabel?.(row.original) ?? row.index + 1,
                        })}
                        checked={row.getIsSelected()}
                        onChange={row.getToggleSelectedHandler()}
                      />
                    </TableCell>
                  )}
                  {hasRowAction && (
                    <TableCell className="px-0 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-compact"
                        data-slot="data-table-open-row"
                        title={actionLabel}
                        aria-label={
                          rowLabel ? actionLabel + ' · ' + rowLabel(row.original) : actionLabel
                        }
                        aria-expanded={renderDetail ? isExpanded : undefined}
                        onClick={() =>
                          renderDetail
                            ? setExpanded((previous) => ({
                                ...previous,
                                [row.id]: !previous[row.id],
                              }))
                            : onRowClick?.(row.original)
                        }
                      >
                        <Icon
                          className={renderDetail && isExpanded ? 'rotate-180' : undefined}
                          aria-hidden="true"
                        />
                      </Button>
                    </TableCell>
                  )}
                  {row.getVisibleCells().map((cell) => {
                    const raw = cell.getValue();
                    const align = cell.column.columnDef.meta?.align;
                    const content = flexRender(cell.column.columnDef.cell, cell.getContext());
                    return (
                      <TableCell
                        key={cell.id}
                        className={align === 'right' ? 'text-right tabular-nums' : undefined}
                      >
                        <div
                          className="min-w-0 truncate"
                          title={typeof raw === 'string' ? raw : undefined}
                        >
                          {onRowClick && cell.column.id === rowActionColumn ? (
                            <button
                              type="button"
                              data-slot="data-table-open-row"
                              className="min-h-6 max-w-full truncate rounded-sm text-left align-middle hover:underline focus-visible:outline-offset-[-2px]"
                              aria-label={
                                rowLabel
                                  ? actionLabel + ' · ' + rowLabel(row.original)
                                  : actionLabel
                              }
                              onClick={() => onRowClick(row.original)}
                            >
                              {content}
                            </button>
                          ) : (
                            content
                          )}
                        </div>
                      </TableCell>
                    );
                  })}
                </TableRow>
                {renderDetail && isExpanded && (
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={columnCount} className="px-4 py-3">
                      {renderDetail(row.original)}
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            );
          })}
          {!rows.length && (loading || emptyMessage !== null) && (
            <TableRow className="hover:bg-card">
              <TableCell colSpan={columnCount} className="h-24 text-center text-muted-foreground">
                <div role="status">
                  {loading ? t('table.loading') : (emptyMessage ?? t('table.empty'))}
                </div>
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {selectedRows.length > 0 && selectionActions?.(selectedRows.map((row) => row.original))}
      <DataTablePagination
        table={table}
        numbered={numberedPagination}
        cursor={cursor}
        selectedCount={enableRowSelection ? selectedRows.length : undefined}
        loading={loading}
      />
    </div>
  );
}

function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}) {
  if (!column.getCanSort()) {
    return (
      <span className={cn('block truncate', className)} title={title}>
        {title}
      </span>
    );
  }
  const sort = column.getIsSorted();
  const Icon = sort === 'asc' ? ArrowUp : sort === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <Button
      type="button"
      variant="ghost"
      size="compact"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        'max-w-full min-w-0 gap-1 px-1 focus-visible:ring-inset focus-visible:ring-offset-0',
        className,
      )}
      title={title}
    >
      <span className="min-w-0 truncate">{title}</span>
      <Icon aria-hidden="true" />
    </Button>
  );
}

export function DataTableRowActions<TData>({
  row,
  actions,
  label,
}: {
  row: TData;
  actions: Array<{
    label: string;
    onClick: (row: TData) => void;
    icon?: React.ComponentType<{ className?: string }>;
    destructive?: boolean;
  }>;
  label?: string;
}) {
  const { t } = useTranslation();
  const menuLabel = label ?? t('table.rowActions');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-compact"
          aria-label={menuLabel}
          title={menuLabel}
        >
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action) => (
          <DropdownMenuItem
            key={action.label}
            onSelect={() => action.onClick(row)}
            className={action.destructive ? 'text-destructive focus:text-destructive' : undefined}
          >
            {action.icon && <action.icon className="size-4" />}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
