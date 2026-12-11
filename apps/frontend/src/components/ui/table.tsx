import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Table({
  className,
  scrollClassName,
  ...props
}: ComponentProps<'table'> & {
  scrollClassName?: string;
}) {
  return (
    <div
      className={cn(
        'relative w-full min-w-0 overflow-x-auto rounded-lg border border-border bg-card focus-visible:outline-offset-[-2px]',
        scrollClassName,
      )}
      role={props['aria-label'] ? 'region' : undefined}
      aria-label={props['aria-label']}
      tabIndex={props['aria-label'] ? 0 : undefined}
      data-slot="table-scroll"
    >
      <table
        className={cn('w-full border-separate border-spacing-0 type-table-cell', className)}
        {...props}
      />
    </div>
  );
}

export function TableHeader({ className, ...props }: ComponentProps<'thead'>) {
  return <thead className={cn('bg-card', className)} {...props} />;
}

export function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return (
    <tr
      className={cn(
        'hover:bg-hover data-[state=selected]:bg-selected [&:not(:last-child)>td]:border-b',
        className,
      )}
      {...props}
    />
  );
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      className={cn(
        'h-table-header border-b px-3 text-left align-middle type-table-header',
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return (
    <td
      className={cn(
        'h-table-row px-3 py-1 align-middle group-data-[density=compact]/table:h-table-row-compact group-data-[density=compact]/table:py-0.5',
        className,
      )}
      {...props}
    />
  );
}
