import type { ReactNode } from 'react';

import type { ReadState } from '@/api/vendor';
import { EmptyState, ErrorState } from '@/components/common/states';
import { sectionOf } from '@/config/lookup';

import { Ghost } from './Ghost';
import { Panel } from './Panel';
import { PendingApi } from './PendingApi';

type SectionState<T> = Pick<ReadState<T>, 'data' | 'pending' | 'error' | 'refetch'>;

/**
 * One part of a screen as the Screen List describes it (`screen` code + section `title`). Shows its
 * data, or a PendingApi card while its API is not built, its shape while loading, an error with retry.
 */
export function Section<T>({
  screen,
  title,
  label,
  hint,
  actions,
  state,
  className,
  bodyClassName,
  idle,
  children,
}: {
  screen: string;
  /** Section title in config/screens.ts. */
  title: string;
  /** Heading shown, when it differs from the Screen List title. */
  label?: string;
  hint?: ReactNode;
  actions?: ReactNode;
  state: SectionState<T>;
  className?: string;
  bodyClassName?: string;
  /** Shown instead of the loading shape while the part waits for a choice (no request is made). */
  idle?: string | false;
  children: (data: T) => ReactNode;
}) {
  const def = sectionOf(screen, title);
  let body: ReactNode;
  if (state.pending) body = <PendingApi section={def} />;
  else if (idle !== undefined && idle !== false) body = <EmptyState compact title={idle} />;
  else if (state.error !== null && state.error !== undefined)
    body = <ErrorState error={state.error} onRetry={() => void state.refetch()} />;
  else if (state.data === undefined) body = <Ghost kind={def.kind} chart={def.chart} pulse />;
  else body = children(state.data);
  return (
    <Panel
      title={label ?? title}
      hint={hint}
      actions={actions}
      className={className}
      bodyClassName={bodyClassName}
    >
      {body}
    </Panel>
  );
}
