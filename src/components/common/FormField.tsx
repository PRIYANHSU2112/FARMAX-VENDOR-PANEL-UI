import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

import { noteId } from './fieldIds';

export interface FormFieldProps {
  /** Id of the input; the note below it is `${id}-note`. */
  id: string;
  label: string;
  required?: boolean;
  error?: string | undefined;
  /** Format, unit and limits. */
  help?: string | undefined;
  /** Live counter (right side). */
  counter?: ReactNode;
  /** Takes the full width of the form grid. */
  wide?: boolean;
  children: ReactNode;
}

/** Label, input, help text, counter and error of one field: the same everywhere. */
export function FormField({
  id,
  label,
  required = false,
  error,
  help,
  counter,
  wide = false,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('min-w-0 space-y-1.5', wide && 'col-span-full')}>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
        {required && (
          <>
            <span className="text-danger" aria-hidden>
              {' '}
              *
            </span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </label>
      {children}
      {(error !== undefined || (help !== undefined && help !== '') || counter !== undefined) && (
        <div className="flex items-start justify-between gap-3">
          <p
            id={noteId(id)}
            role={error === undefined ? undefined : 'alert'}
            className={cn('text-xs', error === undefined ? 'text-muted-foreground' : 'text-danger')}
          >
            {error ?? help}
          </p>
          {counter}
        </div>
      )}
    </div>
  );
}
