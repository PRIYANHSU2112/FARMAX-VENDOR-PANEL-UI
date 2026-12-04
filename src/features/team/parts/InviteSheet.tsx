import { Send } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction } from '@/api/vendor';
import { FormField } from '@/components/common/FormField';
import { ActionButton } from '@/components/data/ActionButton';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import type { VendorRole } from '@/config/screens';
import { ROLE_LABEL } from '@/features/auth/roles';
import { isEmail, isMobile } from '@/lib/validate';

const ROLES = Object.keys(ROLE_LABEL) as VendorRole[];

/** Invite a colleague with one of the four fixed roles (API #113). */
export function InviteSheet({ onClose, onSent }: { onClose: () => void; onSent: () => void }) {
  const invite = useVendorAction('postVendorUsers');
  const [f, setF] = useState({ name: '', email: '', mobile: '', role: 'viewer' as VendorRole });
  const ok = f.name.trim().length >= 2 && isEmail(f.email) && isMobile(f.mobile);
  const close = () => {
    invite.reset();
    onClose();
  };
  return (
    <Sheet
      open
      onOpenChange={(o) => !o && close()}
      title="Invite a colleague"
      description="They get an email with a one-time password and must set up two-step sign-in."
      footer={
        <ActionButton
          action={invite}
          className="w-full"
          disabled={!ok}
          onClick={() =>
            void invite
              .run({ body: { name: f.name.trim(), email: f.email.trim().toLowerCase(), mobile: f.mobile.trim(), role: f.role } })
              .then(() => {
                invite.reset();
                toast.success('Invitation sent');
                onSent();
              })
              .catch((e: unknown) => toast.error(errorMessage(e)))
          }
        >
          <Send /> Send invitation
        </ActionButton>
      }
    >
      <div className="space-y-4">
        <FormField id="inv-name" label="Full name" required>
          <Input id="inv-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" />
        </FormField>
        <FormField id="inv-email" label="Work email" required>
          <Input id="inv-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" />
        </FormField>
        <FormField id="inv-mobile" label="Mobile" required help="For sign-in codes">
          <Input id="inv-mobile" inputMode="tel" value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} autoComplete="off" />
        </FormField>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Role</legend>
          {ROLES.map((r) => (
            <label key={r} className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
              <input type="radio" name="inv-role" checked={f.role === r} onChange={() => setF({ ...f, role: r })} className="accent-[var(--primary)]" />
              {ROLE_LABEL[r]}
            </label>
          ))}
        </fieldset>
      </div>
    </Sheet>
  );
}
