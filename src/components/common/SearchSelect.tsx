import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/cn';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SearchSelectProps {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  /** Text shown for the empty value (e.g. "All brands" or "Select brand"). */
  placeholder: string;
  /** Offer the empty value as an option (filters: "All …"). */
  allowEmpty?: boolean;
  loading?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  /** Options come from the server: called with what was typed, no local filtering. */
  onQuery?: (query: string) => void;
  /** Label of the current value when it is not among the loaded options. */
  currentLabel?: string;
}

/** Search box appears once a list is longer than this. */
const SEARCH_FROM = 8;
/** More are found by typing; keeps very long lists fast. */
const SHOWN_MAX = 200;
const PAGE = 8;

/**
 * The select of the whole panel. The list floats above cards, tables and drawers, has a search for
 * long lists and works with the keyboard: ↑ ↓ Home End PageUp PageDown Enter Esc.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  placeholder,
  allowEmpty = true,
  loading = false,
  invalid = false,
  disabled = false,
  id,
  className,
  onQuery,
  currentLabel,
  ...aria
}: SearchSelectProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [inDialog, setInDialog] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);

  const all = useMemo(
    () => (allowEmpty ? [{ value: '', label: placeholder }, ...options] : options),
    [allowEmpty, options, placeholder],
  );
  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q === '' || onQuery !== undefined
      ? all
      : all.filter((o) => o.value !== '' && `${o.label} ${o.value}`.toLowerCase().includes(q));
  }, [all, query, onQuery]);
  const shown = found.length > SHOWN_MAX ? found.slice(0, SHOWN_MAX) : found;
  const current =
    options.find((o) => o.value === value) ??
    (value !== '' && currentLabel !== undefined ? { value, label: currentLabel } : undefined);
  const searchable = options.length > SEARCH_FROM || onQuery !== undefined;

  useEffect(() => {
    if (!open || onQuery === undefined) return;
    const t = setTimeout(() => onQuery(query), 300);
    return () => clearTimeout(t);
  }, [open, query, onQuery]);
  useEffect(() => {
    if (!open) return;
    list.current
      ?.querySelector(`[data-index="${String(active)}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const change = (next: boolean) => {
    if (next) {
      // Inside a drawer the list must take over the scroll lock of the drawer.
      setInDialog(trigger.current?.closest('[role=dialog]') !== null);
      setQuery('');
      setActive(
        Math.max(
          0,
          all.findIndex((o) => o.value === value),
        ),
      );
    }
    setOpen(next);
  };
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  const to = (i: number) => setActive(Math.max(0, Math.min(shown.length - 1, i)));
  const onKey = (e: React.KeyboardEvent) => {
    const step: Record<string, number> = {
      ArrowDown: active + 1,
      ArrowUp: active - 1,
      PageDown: active + PAGE,
      PageUp: active - PAGE,
      ...(query === '' ? { Home: 0, End: shown.length - 1 } : {}),
    };
    if (e.key in step) {
      e.preventDefault();
      to(step[e.key]!);
    } else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) {
      e.preventDefault();
      const o = shown[active];
      if (o !== undefined) pick(o.value);
    } else if (!searchable && e.key.length === 1 && /\S/.test(e.key)) {
      const i = shown.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (i >= 0) to(i);
    }
  };
  const activeId = shown[active] === undefined ? undefined : `${listId}-${String(active)}`;

  return (
    <div className={cn('relative min-w-0', className)}>
      <Popover open={open && !disabled} onOpenChange={change} modal={inDialog}>
        <PopoverTrigger asChild>
          <button
            ref={trigger}
            type="button"
            id={id}
            disabled={disabled}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-invalid={invalid}
            aria-label={aria['aria-label']}
            aria-describedby={aria['aria-describedby']}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                change(true);
              }
            }}
            className={cn(
              'flex h-10 w-full items-center gap-2 rounded-xl border bg-surface px-3 text-left text-sm outline-none transition-[border-color,box-shadow] focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-60 aria-[invalid=true]:border-danger pointer-coarse:h-[44px]',
              open && 'border-primary ring-4 ring-primary/15',
            )}
          >
            <span
              className={cn('flex-1 truncate', current === undefined && 'text-muted-foreground')}
              title={current?.label}
            >
              {loading && current === undefined ? 'Loading…' : (current?.label ?? placeholder)}
            </span>
            <ChevronDown
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform',
                open && 'rotate-180',
              )}
            />
          </button>
        </PopoverTrigger>
        <PopoverContent
          onKeyDown={onKey}
          onOpenAutoFocus={(e) => {
            if (searchable) return;
            // Short lists: the list itself takes the keys.
            e.preventDefault();
            list.current?.focus();
          }}
        >
          {searchable && (
            <div className="relative shrink-0 border-b p-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Search…"
                aria-label="Search options"
                aria-controls={listId}
                aria-activedescendant={activeId}
                autoComplete="off"
                className="h-9 w-full rounded-lg border bg-surface pl-7 pr-2 text-sm outline-none focus:border-primary pointer-coarse:h-[44px]"
              />
            </div>
          )}
          <ul
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-activedescendant={searchable ? undefined : activeId}
            aria-busy={loading}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1 outline-none"
          >
            {shown.length === 0 && (
              <li
                className="px-3 py-4 text-center text-sm text-muted-foreground"
                role="presentation"
              >
                {loading
                  ? 'Loading…'
                  : query.trim() === ''
                    ? 'No options'
                    : `No results for “${query.trim()}”`}
              </li>
            )}
            {shown.map((o, i) => (
              <li
                key={o.value === '' ? '__empty' : o.value}
                id={`${listId}-${String(i)}`}
                data-index={i}
                role="option"
                aria-selected={o.value === value}
                onMouseMove={() => setActive(i)}
                onClick={() => pick(o.value)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm pointer-coarse:min-h-[44px]',
                  i === active && 'bg-surface-muted',
                  o.value === '' && 'text-muted-foreground',
                )}
              >
                <span className="flex-1 [overflow-wrap:anywhere]">{o.label}</span>
                {o.value === value && <Check className="size-4 shrink-0 text-primary" />}
              </li>
            ))}
            {found.length > shown.length && (
              <li className="px-3 py-2 text-xs text-muted-foreground" role="presentation">
                Type to find more of {found.length}
              </li>
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
