import { SubNav } from '@/components/data/SubNav';

const TABS = [
  { key: 'batches', label: 'Batches', to: '/liquidation' },
  { key: 'flash', label: 'Flash sale', to: '/liquidation/flash-sale' },
  { key: 'combo', label: 'Combo', to: '/liquidation/combo' },
  { key: 'bxgy', label: 'Buy X get Y', to: '/liquidation/bxgy' },
  { key: 'territory', label: 'Territory event', to: '/liquidation/territory-event' },
  { key: 'year-end', label: 'Year-end', to: '/liquidation/year-end' },
  { key: 'day-180', label: 'Day 180', to: '/liquidation/day-180' },
  { key: 'report', label: 'Report', to: '/liquidation/report' },
] as const;

/** The liquidation toolkit screens (V-22 to V-26b); only V-22 is in the sidebar. */
export function LiquidationTabs({ active }: { active: (typeof TABS)[number]['key'] }) {
  return <SubNav label="Liquidation tools" tabs={TABS} active={active} />;
}
