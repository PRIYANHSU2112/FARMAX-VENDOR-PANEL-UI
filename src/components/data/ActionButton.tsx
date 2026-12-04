import { Loader2 } from 'lucide-react';
import { useContext } from 'react';

import type { VendorOp } from '@/api/ops';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';
import { AuthContext } from '@/features/auth/authContext';
import { readOnly } from '@/features/auth/roles';

/** Button of a documented write: disabled, with the reason, while its endpoint is not built or the user only reads. */
export function ActionButton({
  action,
  children,
  disabled,
  ...props
}: ButtonProps & { action: { pending: boolean; busy: boolean; op: VendorOp } }) {
  const viewer = readOnly(useContext(AuthContext)?.roles ?? new Set());
  const button = (
    <Button {...props} disabled={disabled === true || action.pending || action.busy || viewer}>
      {action.busy && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
  if (!action.pending && !viewer) return button;
  const { op } = action;
  return (
    <Tooltip side="top" content={viewer ? 'Your Viewer role can read only' : `Waiting for backend: ${op.method} ${op.path} (API #${String(op.n)})`}>
      <span className="inline-flex" tabIndex={0}>
        {button}
      </span>
    </Tooltip>
  );
}
