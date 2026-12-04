import { SubNav } from '@/components/data/SubNav';
import { screenOf } from '@/config/lookup';
import { canOpen } from '@/features/auth/roles';
import { useAuth } from '@/features/auth/useAuth';

const TABS = [
  { key: 'queue', label: 'Queue', to: '/leads', screen: 'V-27' },
  { key: 'funnel', label: 'Funnel', to: '/leads/funnel', screen: 'V-29a' },
  { key: 'availability', label: 'Availability & disputes', to: '/leads/availability', screen: 'V-29b' },
] as const;

/** Leads screens; the funnel and availability tabs show only to roles that may open them. */
export function LeadsTabs({ active }: { active: (typeof TABS)[number]['key'] }) {
  const { roles } = useAuth();
  return <SubNav label="Leads views" tabs={TABS.filter((t) => canOpen(roles, screenOf(t.screen)))} active={active} />;
}
