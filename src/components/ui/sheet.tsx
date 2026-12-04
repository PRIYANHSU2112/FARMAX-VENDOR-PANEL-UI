import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  side?: 'left' | 'right' | 'bottom';
  /** sm: menus and settings · md: forms · lg: records. Phones: the whole width. */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Stays below the scrolling part. */
  footer?: ReactNode;
  children: ReactNode;
}

const SIZE = {
  sm: 'w-[min(92vw,380px)]',
  md: 'w-full sm:w-[min(96vw,680px)]',
  lg: 'w-full sm:w-[min(96vw,720px)]',
};
const SIDE = {
  right:
    'inset-y-0 right-0 h-dvh data-[state=open]:animate-[slide-in-right_0.28s_cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:animate-[slide-out-right_0.2s_ease]',
  left: 'inset-y-0 left-0 h-dvh data-[state=open]:animate-[slide-in-left_0.28s_cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:animate-[slide-out-left_0.2s_ease]',
  bottom:
    'inset-x-0 bottom-0 max-h-[88dvh] w-full rounded-t-2xl data-[state=open]:animate-[slide-in-bottom_0.26s_cubic-bezier(0.22,1,0.36,1)] data-[state=closed]:animate-[slide-out-bottom_0.18s_ease]',
};

/** Drawer (menu, forms, records, filters). Focus-trapped, Esc to close, scrolls inside. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = 'right',
  size = 'sm',
  className,
  footer,
  children,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          {...(description === undefined ? { 'aria-describedby': undefined } : {})}
          className={cn(
            'fixed z-(--z-modal) flex flex-col bg-surface shadow-2xl outline-none',
            SIDE[side],
            side !== 'bottom' && SIZE[size],
            className,
          )}
        >
          <div className="flex shrink-0 items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold [overflow-wrap:anywhere]">
                {title}
              </Dialog.Title>
              {description !== undefined && (
                <Dialog.Description className="mt-0.5 text-xs text-muted-foreground">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              className="touch-target shrink-0 rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
              aria-label="Close"
            >
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="scroll-area min-h-0 flex-1">{children}</div>
          {footer !== undefined && (
            <div className="shrink-0 border-t bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
