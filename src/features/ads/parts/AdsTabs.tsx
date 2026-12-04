import { SubNav } from '@/components/data/SubNav';

const TABS = [
  { key: 'bookings', label: 'Bookings', to: '/ads/bookings' },
  { key: 'studio', label: 'Creative Studio', to: '/ads/studio' },
  { key: 'campaigns', label: 'Campaigns', to: '/ads/campaigns' },
  { key: 'wallet', label: 'Wallet', to: '/ads/wallet' },
  { key: 'performance', label: 'Performance', to: '/ads/performance' },
] as const;

/** Ads screens the sidebar does not list (V-18, V-20a, V-20b, V-21) next to the Studio. */
export function AdsTabs({ active }: { active: (typeof TABS)[number]['key'] }) {
  return <SubNav label="Ads views" tabs={TABS} active={active} />;
}
