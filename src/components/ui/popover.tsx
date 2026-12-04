import * as Pop from '@radix-ui/react-popover';
import type { ComponentProps } from 'react';

import { cn } from '@/lib/cn';

export const Popover = Pop.Root;
export const PopoverTrigger = Pop.Trigger;
export const PopoverAnchor = Pop.Anchor;

/**
 * Floating panel in `document.body`: never cut off by a card, table or drawer. Flips and shifts to
 * stay on screen and scrolls inside when there is little room.
 */
export function PopoverContent({
  className,
  sideOffset = 6,
  align = 'start',
  ...props
}: ComponentProps<typeof Pop.Content>) {
  return (
    <Pop.Portal>
      <Pop.Content
        sideOffset={sideOffset}
        align={align}
        collisionPadding={8}
        className={cn(
          'z-(--z-popover) flex max-h-[min(20rem,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) min-w-[min(220px,calc(100vw-16px))] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-xl border bg-surface shadow-xl outline-none data-[state=open]:animate-[fade-in_0.12s_ease-out]',
          className,
        )}
        {...props}
      />
    </Pop.Portal>
  );
}
