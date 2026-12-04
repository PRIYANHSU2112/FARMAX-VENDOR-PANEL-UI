import { Search } from 'lucide-react';

import { cn } from '@/lib/cn';

/** Search field of a list toolbar (the list debounces the text). */
export function SearchBox({
  value,
  onChange,
  label,
  placeholder = 'Search',
  disabled,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('relative w-full sm:w-52', className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        disabled={disabled}
        className="field-input h-10 w-full pl-9 disabled:opacity-50"
      />
    </div>
  );
}

/** Dropdown filter of a list toolbar; the first option is usually "All". */
export function FilterSelect<V extends string>({
  label,
  value,
  onChange,
  options,
  disabled,
}: {
  label: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly { value: V; label: string }[];
  disabled?: boolean;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as V)}
      disabled={disabled}
      className="field-input h-10 w-auto min-w-0 pr-8 disabled:opacity-50"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
