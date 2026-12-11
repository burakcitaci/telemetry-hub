import * as React from 'react';
import {
  ColumnDef,
  ColumnFiltersState,
  PaginationState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  Column,
} from '@tanstack/react-table';
import { ArrowUpDown, ChevronDown, MoreHorizontal } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import {
  DataTableCards,
  DataTableSortMenu,
  columnLabel,
  type CompactTableColumns,
} from './data-table-compact';

const MIN_TABULAR_WIDTH = 520;

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchPlaceholder?: string;
  enableRowSelection?: boolean;
  enableColumnVisibility?: boolean;
  enablePagination?: boolean;
  enableSearch?: boolean;
  pageSize?: number;
  searchValue?: string;
  serverOrdered?: boolean;
  emptyMessage?: React.ReactNode;
  onSearchChange?: (value: string) => void;
  onRowClick?: (row: TData) => void;
  density?: 'default' | 'telemetry';
  compactRows?: CompactTableColumns;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = 'Filter...',
  enableRowSelection = false,
  enableColumnVisibility = true,
  enablePagination = true,
  enableSearch = true,
  pageSize = 20,
  searchValue,
  serverOrdered = false,
  emptyMessage = 'No results.',
  onSearchChange,
  onRowClick,
  density = 'default',
  compactRows,
}: DataTableProps<TData, TValue>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [availableWidth, setAvailableWidth] = React.useState<number>();
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState({});
  const [internalGlobalFilter, setInternalGlobalFilter] = React.useState('');
  const globalFilter = searchValue ?? internalGlobalFilter;
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize,
  });
  const hasCompactLayout = compactRows !== undefined && !onRowClick;

  React.useEffect(() => {
    setPagination({
      pageIndex: 0,
      pageSize,
    });
  }, [pageSize]);

  React.useLayoutEffect(() => {
    const container = containerRef.current;
    if (!hasCompactLayout || !container) return;
    setAvailableWidth(container.clientWidth);
    const observer = new ResizeObserver(() => setAvailableWidth(container.clientWidth));
    observer.observe(container);
    return () => observer.disconnect();
  }, [hasCompactLayout]);

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: enablePagination ? getPaginationRowModel() : undefined,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onPaginationChange: setPagination,
    onGlobalFilterChange: (value) => {
      const nextValue = typeof value === 'function' ? value(globalFilter) : value;
      if (onSearchChange) onSearchChange(nextValue);
      else setInternalGlobalFilter(nextValue);
    },
    enableRowSelection,
    globalFilterFn: 'includesString',
    manualFiltering: serverOrdered,
    enableSorting: !serverOrdered,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      globalFilter,
      pagination,
    },
  });

  const showCards =
    hasCompactLayout &&
    availableWidth !== undefined &&
    availableWidth < Math.max(MIN_TABULAR_WIDTH, table.getTotalSize() + 2);

  return (
    <div
      ref={containerRef}
      className={cn(
        'w-full min-w-0 max-w-full',
        density === 'telemetry' && 'text-xs tracking-tight',
      )}
    >
      {(enableSearch || showCards) && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 px-0 py-2 empty:hidden">
          {enableSearch && (
            <Input
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              maxLength={serverOrdered ? 255 : undefined}
              value={globalFilter ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                if (onSearchChange) onSearchChange(value);
                else setInternalGlobalFilter(value);
              }}
              className={cn(
                'min-w-0 flex-1 basis-40 max-w-sm rounded-md border-input focus-visible:ring-ring',
                showCards && 'h-10 max-w-none basis-52',
              )}
            />
          )}

          {showCards && <DataTableSortMenu table={table} />}
          {enableColumnVisibility && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn('ml-auto', showCards && 'h-10')}
                >
                  Columns <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => {
                    return (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        className="capitalize"
                        checked={column.getIsVisible()}
                        onCheckedChange={(value: boolean) => column.toggleVisibility(!!value)}
                      >
                        {compactRows ? columnLabel(column) : column.id}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      {showCards ? (
        <DataTableCards
          rows={table.getRowModel().rows}
          columns={compactRows}
          emptyMessage={emptyMessage}
        />
      ) : (
        <div className="w-full min-w-0 max-w-full overflow-hidden rounded-md border border-border">
          <Table
            style={{ minWidth: table.getTotalSize() }}
            className={cn('table-fixed', density === 'telemetry' && 'text-xs tracking-tight')}
          >
            <colgroup>
              {table.getVisibleLeafColumns().map((column) => (
                <col key={column.id} style={{ width: column.getSize() }} />
              ))}
            </colgroup>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="h-8">
                  {headerGroup.headers.map((header) => {
                    const sort = header.column.getIsSorted();
                    const definition = header.column.columnDef.header;
                    const content =
                      compactRows &&
                      typeof definition === 'string' &&
                      header.column.getCanSort() ? (
                        <DataTableColumnHeader column={header.column} title={definition} />
                      ) : (
                        flexRender(definition, header.getContext())
                      );
                    return (
                      <TableHead
                        key={header.id}
                        colSpan={header.colSpan}
                        aria-sort={sort ? (sort === 'asc' ? 'ascending' : 'descending') : undefined}
                        className="min-w-0 whitespace-nowrap px-2 py-0"
                      >
                        {!header.isPlaceholder && content}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                    tabIndex={onRowClick ? 0 : undefined}
                    role={onRowClick ? 'button' : undefined}
                    className={cn(
                      'border-b border-border/40',
                      density === 'telemetry' && 'odd:bg-muted/40',
                      onRowClick &&
                        'cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                    )}
                    onClick={(event) => {
                      const action = (event.target as Element).closest(
                        'a,button,input,select,textarea,label,[role="button"],[role="checkbox"],[contenteditable="true"]',
                      );
                      if (action && action !== event.currentTarget) return;
                      onRowClick?.(row.original);
                    }}
                    onKeyDown={(event) => {
                      if (!onRowClick || (event.key !== 'Enter' && event.key !== ' ')) return;
                      const action = (event.target as Element).closest(
                        'a,button,input,select,textarea,label,[role="button"],[role="checkbox"],[contenteditable="true"]',
                      );
                      if (action && action !== event.currentTarget) return;
                      event.preventDefault();
                      if (!event.repeat) onRowClick(row.original);
                    }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="px-2 py-1">
                        <div className="min-w-0 max-w-full overflow-hidden">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </div>
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : emptyMessage != null ? (
                <TableRow>
                  <TableCell
                    colSpan={Math.max(table.getVisibleLeafColumns().length, 1)}
                    className="h-24 text-center"
                  >
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </div>
      )}
      {enablePagination && (
        <div className="flex flex-wrap items-center justify-end gap-2 py-4">
          {enableRowSelection && (
            <div className="mr-auto text-sm text-muted-foreground">
              {table.getFilteredSelectedRowModel().rows.length} of{' '}
              {table.getFilteredRowModel().rows.length} row(s) selected.
            </div>
          )}
          <div className={cn('flex flex-wrap items-center gap-2', showCards && 'w-full')}>
            <span className="text-sm text-muted-foreground">Rows</span>
            <Select
              value={pagination.pageSize.toString()}
              onValueChange={(value) => {
                const newPageSize = parseInt(value);
                table.setPageSize(newPageSize);
              }}
            >
              <SelectTrigger
                aria-label="Rows per page"
                className={cn('h-8 w-[70px]', showCards && 'h-10')}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent side="top">
                {[5, 10, 20, 30, 40, 50].map((size) => (
                  <SelectItem key={size} value={size.toString()}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="whitespace-nowrap text-sm text-muted-foreground">
              Page {pagination.pageIndex + 1} of {Math.max(table.getPageCount(), 1)}
            </span>
            <div className={cn('flex flex-wrap gap-2', showCards && 'w-full')}>
              <Button
                variant="outline"
                size="sm"
                className={showCards ? 'min-h-10 flex-1' : undefined}
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                className={showCards ? 'min-h-10 flex-1' : undefined}
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Column header component for sortable columns
export function DataTableColumnHeader<TData, TValue>({
  column,
  title,
  className,
}: {
  column: Column<TData, TValue>;
  title: string;
  className?: string;
}) {
  if (!column.getCanSort()) {
    return <div className={cn('flex h-8 items-center text-left', className)}>{title}</div>;
  }

  return (
    <Button
      variant="ghost"
      onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
      className={cn(
        'h-8 w-full min-w-0 justify-start whitespace-nowrap rounded-none px-0 py-1 text-left text-xs font-semibold',
        className,
      )}
    >
      <span className="min-w-0 truncate">{title}</span>
      <ArrowUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0" />
    </Button>
  );
}

// Row actions dropdown
export function DataTableRowActions<TData>({
  row,
  actions,
}: {
  row: TData;
  actions: Array<{
    label: string;
    onClick: (row: TData) => void;
    icon?: React.ComponentType<{ className?: string }>;
  }>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 w-8 p-0">
          <span className="sr-only">Open menu</span>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {actions.map((action, index) => (
          <DropdownMenuItem key={index} onClick={() => action.onClick(row)}>
            {action.icon && <action.icon className="mr-2 h-4 w-4" />}
            {action.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
