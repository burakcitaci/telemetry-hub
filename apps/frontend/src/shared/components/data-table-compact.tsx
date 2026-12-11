import type { ReactNode } from 'react';
import { flexRender, type Cell, type Column, type Row, type Table } from '@tanstack/react-table';
import { ArrowUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface CompactTableColumns {
  title: string;
  actions: string;
}

export function columnLabel<TData, TValue>(column: Column<TData, TValue>) {
  const { header } = column.columnDef;
  return typeof header === 'string' ? header : column.id;
}

function renderCell<TData>(cell: Cell<TData, unknown>) {
  return flexRender(cell.column.columnDef.cell, cell.getContext());
}

export function DataTableCards<TData>({
  rows,
  columns,
  emptyMessage,
}: {
  rows: Row<TData>[];
  columns: CompactTableColumns;
  emptyMessage: ReactNode;
}) {
  if (!rows.length) {
    return emptyMessage == null ? null : (
      <p role="status" className="rounded-md border border-border p-6 text-center text-sm">
        {emptyMessage}
      </p>
    );
  }

  return (
    <ul role="list" data-slot="data-table-cards" className="space-y-2">
      {rows.map((row) => {
        const cells = row.getVisibleCells();
        const title = cells.find((cell) => cell.column.id === columns.title);
        const actions = cells.find((cell) => cell.column.id === columns.actions);
        const details = cells.filter((cell) => cell !== title && cell !== actions);
        return (
          <li
            key={row.id}
            className="grid min-w-0 gap-3 rounded-md border border-border bg-card p-3 text-sm wrap-anywhere data-[state=selected]:bg-muted"
            data-state={row.getIsSelected() ? 'selected' : undefined}
          >
            {title && <div className="min-w-0 text-base font-semibold">{renderCell(title)}</div>}
            {!!details.length && (
              <dl className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-2">
                {details.map((cell) => {
                  const { column } = cell;
                  return (
                    <div className="min-w-0" key={cell.id}>
                      <dt className="text-xs text-muted-foreground">{columnLabel(column)}</dt>
                      <dd className="mt-0.5 min-w-0">{renderCell(cell)}</dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {actions && (
              <div className="min-w-0 border-t border-border pt-2 empty:hidden">
                {renderCell(actions)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function DataTableSortMenu<TData>({ table }: { table: Table<TData> }) {
  const { t } = useTranslation();
  const sortable = table.getVisibleLeafColumns().filter((column) => column.getCanSort());
  if (!sortable.length) return null;

  const active = table.getState().sorting[0];
  const selected = active ? `${active.id}:${active.desc}` : '';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="h-10">
          <ArrowUpDown aria-hidden="true" />
          {t('table.sort')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-w-[calc(100vw-1rem)]">
        <DropdownMenuRadioGroup value={selected}>
          <DropdownMenuRadioItem value="" onSelect={() => table.resetSorting()}>
            {t('table.defaultOrder')}
          </DropdownMenuRadioItem>
          {sortable.flatMap((column) =>
            [false, true].map((desc) => {
              const label = columnLabel(column);
              const value = `${column.id}:${desc}`;
              return (
                <DropdownMenuRadioItem
                  key={value}
                  value={value}
                  onSelect={() => column.toggleSorting(desc, false)}
                >
                  {t(desc ? 'table.descending' : 'table.ascending', { column: label })}
                </DropdownMenuRadioItem>
              );
            }),
          )}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
