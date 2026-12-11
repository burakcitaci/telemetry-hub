import type { ReactNode } from 'react';
import type { Column, Table } from '@tanstack/react-table';
import { ArrowUpDown, SlidersHorizontal, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FeatureSearch } from './feature-layout';

function columnLabel<T>(column: Column<T>) {
  const { header, meta } = column.columnDef;
  return meta?.label ?? (typeof header === 'string' ? header : column.id);
}

export function DataTableToolbar<T>({
  table,
  search,
  filters,
  showView,
}: {
  table: Table<T>;
  search?: { label: string; value: string; onChange: (value: string) => void; maxLength?: number };
  filters?: ReactNode;
  showView: boolean;
}) {
  const { t } = useTranslation();
  const sortable = table.getVisibleLeafColumns().filter((column) => column.getCanSort());
  const hideable = showView
    ? table.getAllLeafColumns().filter((column) => column.getCanHide())
    : [];
  const active = table.getState().sorting[0];
  const activeOption = active ? [active.id, active.desc].join(':') : '';
  if (!search && !filters && !sortable.length && !hideable.length) return null;

  return (
    <div
      className="flex min-w-0 flex-wrap items-center justify-between gap-2"
      data-slot="data-table-toolbar"
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 empty:hidden">
        {search && (
          <FeatureSearch
            type="search"
            placeholder={search.label}
            value={search.value}
            maxLength={search.maxLength}
            onChange={(event) => search.onChange(event.target.value)}

            containerClassName="w-full max-w-xs sm:w-64"
          />
        )}
        {filters}
        {search?.value && (
          <Button type="button" variant="ghost" onClick={() => search.onChange('')}>
            <X aria-hidden="true" /> {t('table.clearSearch')}
          </Button>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2 empty:hidden">
        {!!sortable.length && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline">
                <ArrowUpDown aria-hidden="true" />
                {t('table.sort')}
                {active && <span className="rounded-sm bg-muted px-1 tabular-nums">1</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
              <DropdownMenuRadioGroup value={activeOption}>
                <DropdownMenuRadioItem value="" onSelect={() => table.resetSorting()}>
                  {t('table.defaultOrder')}
                </DropdownMenuRadioItem>
                {sortable.flatMap((column) =>
                  [false, true].map((desc) => {
                    const value = [column.id, desc].join(':');
                    return (
                      <DropdownMenuRadioItem
                        key={value}
                        value={value}
                        onSelect={() => column.toggleSorting(desc, false)}
                      >
                        {t(desc ? 'table.descending' : 'table.ascending', {
                          column: columnLabel(column),
                        })}
                      </DropdownMenuRadioItem>
                    );
                  }),
                )}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!!hideable.length && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline">
                <SlidersHorizontal aria-hidden="true" /> {t('table.view')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {hideable.map((column) => (
                <DropdownMenuCheckboxItem
                  key={column.id}
                  className="capitalize"
                  checked={column.getIsVisible()}
                  disabled={column.getIsVisible() && table.getVisibleLeafColumns().length === 1}
                  onCheckedChange={(visible) => {
                    if (!visible && active?.id === column.id) table.resetSorting();
                    column.toggleVisibility(visible);
                  }}
                >
                  {columnLabel(column)}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
