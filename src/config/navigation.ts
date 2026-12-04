import {
  BadgeCheck,
  Boxes,
  CalendarClock,
  ClipboardList,
  FileBarChart,
  FileSignature,
  FileSpreadsheet,
  Flame,
  Gauge,
  Hourglass,
  IndianRupee,
  LayoutDashboard,
  Megaphone,
  PackageOpen,
  PackageX,
  Palette,
  PhoneCall,
  ScanSearch,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { canOpen } from '@/features/auth/roles';

import { screenOf } from './lookup';
import type { VendorRole } from './screens';

/** Menu counts the dashboard (API #36) is to send; the source per item is not documented. */
export type CountKey = 'catalogueChecks' | 'flaggedBatches' | 'openLeads';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Screen List code: gives the roles that may open it. */
  screen: string;
  count?: CountKey;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

/** Sidebar of Design Book p6 (C-03); "Account" also holds the company screens. */
export const NAV: NavGroup[] = [
  {
    label: null,
    items: [
      { label: 'Home', to: '/', icon: LayoutDashboard, screen: 'V-03' },
      { label: 'Catalogue check', to: '/catalogue', icon: ScanSearch, screen: 'V-05', count: 'catalogueChecks' },
      { label: 'Purchase orders', to: '/purchasing', icon: ClipboardList, screen: 'V-06a' },
      { label: 'Consignments', to: '/consignments', icon: PackageOpen, screen: 'V-07a' },
      { label: 'Live inventory', to: '/inventory', icon: Boxes, screen: 'V-08' },
      { label: 'Settlements', to: '/settlements', icon: IndianRupee, screen: 'V-09a' },
      { label: 'Expiry', to: '/expiry', icon: Hourglass, screen: 'V-10a' },
      { label: 'Demand', to: '/demand', icon: TrendingUp, screen: 'V-11' },
    ],
  },
  {
    label: 'Grow',
    items: [
      { label: 'Book Ad Slot', to: '/ads/book', icon: Megaphone, screen: 'V-15' },
      { label: 'Creative Studio', to: '/ads/studio', icon: Palette, screen: 'V-19' },
      { label: 'Liquidation', to: '/liquidation', icon: Flame, screen: 'V-22', count: 'flaggedBatches' },
      { label: 'Leads', to: '/leads', icon: PhoneCall, screen: 'V-27', count: 'openLeads' },
    ],
  },
  {
    label: 'Account',
    items: [
      { label: 'Reports', to: '/reports', icon: FileBarChart, screen: 'V-12b' },
      { label: 'Licences', to: '/licences', icon: BadgeCheck, screen: 'V-13b' },
      { label: 'Agreements', to: '/agreements', icon: FileSignature, screen: 'V-04a' },
      { label: 'Product information', to: '/product-info', icon: FileSpreadsheet, screen: 'V-04b' },
      { label: 'Damaged goods', to: '/damaged-goods', icon: PackageX, screen: 'V-12a' },
      { label: 'Scorecard', to: '/scorecard', icon: Gauge, screen: 'V-13a' },
      { label: 'Team & roles', to: '/team', icon: Users, screen: 'V-14a' },
      { label: 'Rep availability', to: '/reps', icon: CalendarClock, screen: 'V-14b' },
    ],
  },
];

/** The menu a user sees: items of other roles are left out, empty groups too. */
export const navFor = (roles: ReadonlySet<VendorRole>): NavGroup[] =>
  NAV.map((g) => ({ ...g, items: g.items.filter((i) => canOpen(roles, screenOf(i.screen))) })).filter(
    (g) => g.items.length > 0,
  );

/** Where "/" leads: Home for administrators, else the first screen the role may open. */
export const homeOf = (roles: ReadonlySet<VendorRole>): string | null =>
  navFor(roles)[0]?.items[0]?.to ?? null;
