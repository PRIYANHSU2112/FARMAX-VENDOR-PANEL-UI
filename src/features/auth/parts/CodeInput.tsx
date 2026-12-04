import { useId, useState } from 'react';

import { cn } from '@/lib/cn';

/**
 * Six digit boxes over one real input: paste, autofill (one-time-code) and screen readers work as
 * with a normal field.
 */
export function CodeInput({
  value,
  onChange,
  label,
  autoFocus = false,
  invalid = false,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  autoFocus?: boolean;
  invalid?: boolean;
}) {
  const id = useId();
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="grid grid-cols-6 gap-2" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn(
              'num grid h-13 place-items-center rounded-xl border bg-surface text-xl font-bold transition-[border-color,box-shadow] duration-150',
              focused &&
                i === Math.min(value.length, 5) &&
                'border-primary shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_15%,transparent)]',
              invalid && 'border-danger',
            )}
          >
            {value[i] ?? ''}
          </span>
        ))}
      </div>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        autoFocus={autoFocus}
        aria-invalid={invalid}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        className="absolute inset-0 size-full cursor-text opacity-0"
      />
    </div>
  );
}
