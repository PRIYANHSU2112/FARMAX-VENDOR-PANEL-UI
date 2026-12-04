import { SubNav } from '@/components/data/SubNav';

const TABS = [
  { key: 'shelf', label: 'Shelf life', to: '/expiry' },
  { key: 'unsold', label: 'Six-month unsold', to: '/expiry/unsold' },
  { key: 'expired', label: 'Expired', to: '/expiry/unsold?tab=expired' },
] as const;

/** The three tabs of the expiry panel (V-10a shelf life, V-10b unsold and expired). */
export function ExpiryTabs({ active }: { active: (typeof TABS)[number]['key'] }) {
  return <SubNav label="Expiry views" tabs={TABS} active={active} />;
}
