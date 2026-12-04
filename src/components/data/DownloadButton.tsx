import { Download } from 'lucide-react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import type { OpKey } from '@/api/ops';
import { useVendorDownload, type OpInput } from '@/api/vendor';
import type { ButtonProps } from '@/components/ui/button';

import { ActionButton } from './ActionButton';

/** A documented download (PDF, XLSX, template): disabled with its reason while the endpoint is not built. */
export function DownloadButton({
  op,
  input,
  name,
  children,
  ...props
}: Omit<ButtonProps, 'onClick'> & { op: OpKey; input?: OpInput; name: string }) {
  const dl = useVendorDownload(op);
  return (
    <ActionButton
      action={dl}
      variant="outline"
      {...props}
      onClick={() => void dl.run(input, name).catch((e: unknown) => toast.error(errorMessage(e)))}
    >
      {children ?? (
        <>
          <Download /> Download
        </>
      )}
    </ActionButton>
  );
}
