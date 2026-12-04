import { Check, Eye, Minus, Trash2, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { errorMessage } from '@/api/errors';
import { useVendorAction, useVendorList, useVendorQuery } from '@/api/vendor';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/states';
import { ActionButton } from '@/components/data/ActionButton';
import { type Column } from '@/components/data/DataTable';
import { ListPanel } from '@/components/data/ListPanel';
import { PendingBanner } from '@/components/data/PendingApi';
import { Pill } from '@/components/data/Pill';
import { FilterSelect, SearchBox } from '@/components/data/SearchBox';
import { Section } from '@/components/data/Section';
import { Button } from '@/components/ui/button';
import { screenOf } from '@/config/lookup';
import type { VendorRole } from '@/config/screens';
import { ROLE_LABEL } from '@/features/auth/roles';
import { useAuth } from '@/features/auth/useAuth';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { useDebounced } from '@/lib/useDebounced';

import { InviteSheet } from './parts/InviteSheet';
import type { Access, RolesMatrix, VendorUser } from './types';

const SCREEN = 'V-14a';
const ROLES = Object.keys(ROLE_LABEL) as VendorRole[];

/** Change role, activate / deactivate (API #114) and remove (API #115) one user; never your own account. */
function UserActions({ u, self, onDone }: { u: VendorUser; self: boolean; onDone: () => void }) {
  const update = useVendorAction('patchVendorUsersById');
  const remove = useVendorAction('deleteVendorUsersById');
  const [asking, setAsking] = useState(false);
  const fail = (e: unknown) => toast.error(errorMessage(e));
  const change = (body: object) =>
    void update
      .run({ params: { id: u.userId }, body })
      .then(() => {
        update.reset();
        onDone();
      })
      .catch(fail);
  if (self) return <span className="text-xs text-muted-foreground">You</span>;
  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-1.5">
      <select
        aria-label={`Role of ${u.name}`}
        value={u.role}
        disabled={update.pending || update.busy}
        onChange={(e) => change({ role: e.target.value })}
        className="field-input h-8 w-auto py-0 text-xs disabled:opacity-50"
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]}
          </option>
        ))}
      </select>
      {u.status !== 'INVITED' && (
        <ActionButton action={update} size="sm" variant="outline" onClick={() => change({ status: u.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE' })}>
          {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
        </ActionButton>
      )}
      <ActionButton action={remove} size="icon-sm" variant="ghost" aria-label={`Remove ${u.name}`} onClick={() => setAsking(true)}>
        <Trash2 />
      </ActionButton>
      {asking && (
        <ConfirmDialog
          title={`Remove ${u.name}?`}
          text="Their sessions end at once and their report schedules stop. This cannot be undone."
          confirmLabel="Remove"
          tone="danger"
          busy={remove.busy}
          onCancel={() => {
            remove.reset();
            setAsking(false);
          }}
          onConfirm={() =>
            void remove
              .run({ params: { id: u.userId } })
              .then(() => {
                remove.reset();
                setAsking(false);
                onDone();
              })
              .catch(fail)
          }
        />
      )}
    </span>
  );
}

const ACCESS: Record<Access, { icon: typeof Check; label: string; className: string }> = {
  FULL: { icon: Check, label: 'Full', className: 'text-success' },
  READ: { icon: Eye, label: 'Read only', className: 'text-info' },
  NONE: { icon: Minus, label: 'No access', className: 'text-muted-foreground/50' },
};

/** @screen V-14a Team and roles (Design Book p18): users, invite, four fixed roles, access matrix. */
export function TeamPage() {
  const { me, roles } = useAuth();
  const [role, setRole] = useState<VendorRole | ''>('');
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [inviting, setInviting] = useState(false);
  const q = useDebounced(text.trim());
  const query = useMemo(() => ({ role: role || undefined, status: status || undefined, q: q === '' ? undefined : q }), [role, status, q]);
  const users = useVendorList<VendorUser>('getVendorUsers', query);
  const matrix = useVendorQuery<RolesMatrix>('getVendorRolesMatrix');

  const columns: Column<VendorUser>[] = [
    {
      key: 'name',
      label: 'Person',
      cell: (u) => (
        <span>
          <span className="font-medium">{u.name}</span>
          <span className="block text-xs text-muted-foreground">{u.email}</span>
        </span>
      ),
    },
    { key: 'role', label: 'Role', cell: (u) => ROLE_LABEL[u.role] },
    { key: 'mfa', label: '2-step sign-in', cell: (u) => <Pill tone={u.mfa === 'ON' ? 'success' : 'warning'}>{u.mfa === 'ON' ? 'On' : 'Not set up'}</Pill> },
    {
      key: 'status',
      label: 'Status',
      cell: (u) => <Pill tone={u.status === 'ACTIVE' ? 'success' : u.status === 'INVITED' ? 'info' : 'muted'}>{u.status === 'ACTIVE' ? 'Active' : u.status === 'INVITED' ? 'Invited' : 'Deactivated'}</Pill>,
    },
    { key: 'seen', label: 'Last seen', hideOnCard: true, cell: (u) => (u.lastSeenAt === null ? '—' : formatDateTime(u.lastSeenAt)) },
    { key: 'act', label: '', align: 'right', minWidth: 260, cell: (u) => <UserActions u={u} self={u.userId === me?.id} onDone={() => void users.refetch()} /> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team & roles"
        description="Who in your company can use the portal, and what each role can do"
        actions={
          <Button disabled={users.pending} onClick={() => setInviting(true)}>
            <UserPlus /> Invite
          </Button>
        }
      />
      <PendingBanner screen={screenOf(SCREEN)} />

      <ListPanel
        screen={SCREEN}
        title="User list"
        label="People"
        source={users}
        columns={columns}
        rowKey={(u) => u.userId}
        toolbar={
          <>
            <FilterSelect label="Role" value={role} onChange={setRole} disabled={users.pending} options={[{ value: '', label: 'All roles' }, ...ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))]} />
            <FilterSelect
              label="Status"
              value={status}
              onChange={setStatus}
              disabled={users.pending}
              options={[
                { value: '', label: 'All statuses' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INVITED', label: 'Invited' },
                { value: 'DEACTIVATED', label: 'Deactivated' },
              ]}
            />
            <SearchBox value={text} onChange={setText} label="Search people" placeholder="Name or email" disabled={users.pending} />
          </>
        }
        empty={<EmptyState compact title="Nobody matches" />}
      />

      <Section screen={SCREEN} title="Access matrix" hint="Fixed by FarmX · your own roles are marked" state={matrix}>
        {(m) => (
          <div className="-mx-4 overflow-x-auto sm:-mx-5">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-medium sm:px-5">Module</th>
                  {ROLES.map((r) => (
                    <th key={r} className={cn('px-3 py-2 text-center font-medium', roles.has(r) && 'text-primary')}>
                      {ROLE_LABEL[r]}
                      {roles.has(r) && <span className="block text-[10px]">you</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.modules.map((mod) => (
                  <tr key={mod.key} className="border-b last:border-0">
                    <td className="px-4 py-2 font-medium sm:px-5">{mod.label}</td>
                    {ROLES.map((r) => {
                      const a = ACCESS[m.access[r][mod.key] ?? 'NONE'];
                      return (
                        <td key={r} className={cn('px-3 py-2 text-center', roles.has(r) && 'bg-primary-soft/40')}>
                          <a.icon className={cn('mx-auto size-4', a.className)} aria-label={a.label} />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      {/* @part Invite dialog */}
      {inviting && (
        <InviteSheet
          onClose={() => setInviting(false)}
          onSent={() => {
            setInviting(false);
            void users.refetch();
          }}
        />
      )}
    </div>
  );
}
