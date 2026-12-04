import * as Tip from '@radix-ui/react-tooltip';
import type { ReactNode } from 'react';

export const TooltipProvider = Tip.Provider;

export function Tooltip({
  content,
  side = 'right',
  children,
}: {
  content: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  children: ReactNode;
}) {
  return (
    <Tip.Root delayDuration={150}>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content
          side={side}
          sideOffset={10}
          className="z-(--z-popover) rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-lg data-[state=delayed-open]:animate-[pop-in_0.12s_ease-out]"
        >
          {content}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  );
}
