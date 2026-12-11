import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export function FilterMultiselect({ label, values, options, onChange, disabled = false, className }: {
  label: string; values: string[]; options: string[]; onChange: (values: string[]) => void; disabled?: boolean; className?: string;
}) {
  const choices = [...new Set([...options, ...values])].filter(value => value !== 'all');
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button disabled={disabled} variant="outline" aria-label={`${label}: ${values.length ? values.join(', ') : 'All'}`}
        className={cn("min-w-0 justify-between", className)}>
        <span className="truncate">{values.length ? values.join(', ') : `All ${label}`}</span><ChevronDown className="ml-1 size-3.5 shrink-0" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent className="max-h-72 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto" align="start">
      <DropdownMenuItem onSelect={() => onChange([])}>All {label} / Clear selection</DropdownMenuItem>
      <DropdownMenuSeparator />
      {choices.map(value => <DropdownMenuCheckboxItem key={value} checked={values.includes(value)}
        disabled={!values.includes(value) && values.length >= 50}
        onSelect={event => event.preventDefault()}
        onCheckedChange={checked => onChange(checked ? [...values, value] : values.filter(item => item !== value))}>
        <span className="truncate" title={value}>{value}{!options.includes(value) && ' (not in current results)'}</span>
      </DropdownMenuCheckboxItem>)}
      {!choices.length && <DropdownMenuItem disabled>No options available</DropdownMenuItem>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
