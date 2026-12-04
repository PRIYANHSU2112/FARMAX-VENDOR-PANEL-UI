import { createBrowserRouter, type RouteObject } from 'react-router';

import { SCREENS } from '@/config/screens';
import { RequireAuth, RoleGate } from '@/features/auth/RequireAuth';
import { AppShell } from '@/features/shell/AppShell';
import { lazyPage } from '@/lib/lazyPage';

import { HomeGate, NotFound } from './routeParts';

const SignInPage = lazyPage(() => import('@/features/auth/pages/SignInPage').then((m) => m.SignInPage));
const ForgotPasswordPage = lazyPage(() =>
  import('@/features/auth/pages/ForgotPasswordPage').then((m) => m.ForgotPasswordPage),
);
const FirstSignInPage = lazyPage(() =>
  import('@/features/auth/pages/FirstSignInPage').then((m) => m.FirstSignInPage),
);
const ApplyPage = lazyPage(() => import('@/features/onboarding/ApplyPage').then((m) => m.ApplyPage));
const DocumentsPage = lazyPage(() => import('@/features/onboarding/DocumentsPage').then((m) => m.DocumentsPage));
const StatusPage = lazyPage(() => import('@/features/onboarding/StatusPage').then((m) => m.StatusPage));
const AgreementsPage = lazyPage(() => import('@/features/agreements/AgreementsPage').then((m) => m.AgreementsPage));
const ProductInfoPage = lazyPage(() => import('@/features/product-info/ProductInfoPage').then((m) => m.ProductInfoPage));
const CataloguePage = lazyPage(() => import('@/features/catalogue/CataloguePage').then((m) => m.CataloguePage));
const ConsignmentsPage = lazyPage(() =>
  import('@/features/consignments/ConsignmentsPage').then((m) => m.ConsignmentsPage),
);
const ConsignmentDetailPage = lazyPage(() =>
  import('@/features/consignments/ConsignmentDetailPage').then((m) => m.ConsignmentDetailPage),
);
const PurchasingPage = lazyPage(() => import('@/features/purchasing/PurchasingPage').then((m) => m.PurchasingPage));
const PoDetailPage = lazyPage(() => import('@/features/purchasing/PoDetailPage').then((m) => m.PoDetailPage));
const InventoryPage = lazyPage(() => import('@/features/inventory/InventoryPage').then((m) => m.InventoryPage));
const DamagedGoodsPage = lazyPage(() => import('@/features/damaged-goods/DamagedGoodsPage').then((m) => m.DamagedGoodsPage));
const ExpiryPage = lazyPage(() => import('@/features/expiry/ExpiryPage').then((m) => m.ExpiryPage));
const UnsoldPage = lazyPage(() => import('@/features/expiry/UnsoldPage').then((m) => m.UnsoldPage));
const SettlementsPage = lazyPage(() => import('@/features/settlements/SettlementsPage').then((m) => m.SettlementsPage));
const StatementPage = lazyPage(() => import('@/features/settlements/StatementPage').then((m) => m.StatementPage));
const DemandPage = lazyPage(() => import('@/features/demand/DemandPage').then((m) => m.DemandPage));
const ReportsPage = lazyPage(() => import('@/features/reports/ReportsPage').then((m) => m.ReportsPage));
const ScorecardPage = lazyPage(() => import('@/features/scorecard/ScorecardPage').then((m) => m.ScorecardPage));
const LicencesPage = lazyPage(() => import('@/features/scorecard/LicencesPage').then((m) => m.LicencesPage));
const TeamPage = lazyPage(() => import('@/features/team/TeamPage').then((m) => m.TeamPage));
const RepsPage = lazyPage(() => import('@/features/reps/RepsPage').then((m) => m.RepsPage));
const BookObjectivePage = lazyPage(() => import('@/features/ads/BookObjectivePage').then((m) => m.BookObjectivePage));
const BookPlacementPage = lazyPage(() => import('@/features/ads/BookPlacementPage').then((m) => m.BookPlacementPage));
const BookCreativePage = lazyPage(() => import('@/features/ads/BookCreativePage').then((m) => m.BookCreativePage));
const BookPayPage = lazyPage(() => import('@/features/ads/BookPayPage').then((m) => m.BookPayPage));
const BookingsPage = lazyPage(() => import('@/features/ads/BookingsPage').then((m) => m.BookingsPage));
const StudioPage = lazyPage(() => import('@/features/ads/StudioPage').then((m) => m.StudioPage));
const CampaignsPage = lazyPage(() => import('@/features/ads/CampaignsPage').then((m) => m.CampaignsPage));
const WalletPage = lazyPage(() => import('@/features/ads/WalletPage').then((m) => m.WalletPage));
const PerformancePage = lazyPage(() => import('@/features/ads/PerformancePage').then((m) => m.PerformancePage));
const LiquidationPage = lazyPage(() => import('@/features/liquidation/LiquidationPage').then((m) => m.LiquidationPage));
const FlashSalePage = lazyPage(() => import('@/features/liquidation/FlashSalePage').then((m) => m.FlashSalePage));
const ProposalPage = lazyPage(() => import('@/features/liquidation/ProposalPage').then((m) => m.ProposalPage));
const ComboPage = lazyPage(() => import('@/features/liquidation/ComboPage').then((m) => m.ComboPage));
const BxgyPage = lazyPage(() => import('@/features/liquidation/BxgyPage').then((m) => m.BxgyPage));
const TerritoryEventPage = lazyPage(() => import('@/features/liquidation/TerritoryEventPage').then((m) => m.TerritoryEventPage));
const YearEndPage = lazyPage(() => import('@/features/liquidation/YearEndPage').then((m) => m.YearEndPage));
const Day180Page = lazyPage(() => import('@/features/liquidation/Day180Page').then((m) => m.Day180Page));
const LiquidationReportPage = lazyPage(() => import('@/features/liquidation/LiquidationReportPage').then((m) => m.LiquidationReportPage));
const LeadsPage = lazyPage(() => import('@/features/leads/LeadsPage').then((m) => m.LeadsPage));
const CallPage = lazyPage(() => import('@/features/leads/CallPage').then((m) => m.CallPage));
const AssistedOrderPage = lazyPage(() => import('@/features/leads/AssistedOrderPage').then((m) => m.AssistedOrderPage));
const FunnelPage = lazyPage(() => import('@/features/leads/FunnelPage').then((m) => m.FunnelPage));
const AvailabilityPage = lazyPage(() => import('@/features/leads/AvailabilityPage').then((m) => m.AvailabilityPage));

/** Every signed-in portal screen by code (registry.test checks each routed screen has one). */
const BUILT: Record<string, RouteObject['element']> = {
  'V-04a': <AgreementsPage />,
  'V-04b': <ProductInfoPage />,
  'V-05': <CataloguePage />,
  'V-06a': <PurchasingPage />,
  'V-06b': <PoDetailPage />,
  'V-07a': <ConsignmentsPage />,
  'V-07b': <ConsignmentDetailPage />,
  'V-08': <InventoryPage />,
  'V-09a': <SettlementsPage />,
  'V-09b': <StatementPage />,
  'V-10a': <ExpiryPage />,
  'V-10b': <UnsoldPage />,
  'V-11': <DemandPage />,
  'V-12a': <DamagedGoodsPage />,
  'V-12b': <ReportsPage />,
  'V-13a': <ScorecardPage />,
  'V-13b': <LicencesPage />,
  'V-14a': <TeamPage />,
  'V-14b': <RepsPage />,
  'V-15': <BookObjectivePage />,
  'V-16': <BookPlacementPage />,
  'V-17a': <BookCreativePage />,
  'V-17b': <BookPayPage />,
  'V-18': <BookingsPage />,
  'V-19': <StudioPage />,
  'V-20a': <CampaignsPage />,
  'V-20b': <WalletPage />,
  'V-21': <PerformancePage />,
  'V-22': <LiquidationPage />,
  'V-23a': <FlashSalePage />,
  'V-23b': <ProposalPage />,
  'V-24a': <ComboPage />,
  'V-24b': <BxgyPage />,
  'V-25a': <TerritoryEventPage />,
  'V-25b': <YearEndPage />,
  'V-26a': <Day180Page />,
  'V-26b': <LiquidationReportPage />,
  'V-27': <LeadsPage />,
  'V-28a': <CallPage />,
  'V-28b': <AssistedOrderPage />,
  'V-29a': <FunnelPage />,
  'V-29b': <AvailabilityPage />,
};

const vendorRoutes: RouteObject[] = SCREENS.filter(
  (s) => s.audience === 'vendor' && s.route !== null && s.route !== '/',
).map((s) => ({
  path: (s.route ?? '').slice(1),
  element: <RoleGate screen={s.code}>{BUILT[s.code]}</RoleGate>,
}));

/** Public onboarding: light theme, no sign-in. */
const PUBLIC: Record<string, RouteObject['element']> = {
  'V-01a': <ApplyPage />,
  'V-01b': <DocumentsPage />,
  'V-02a': <StatusPage />,
};

const publicRoutes: RouteObject[] = SCREENS.filter((s) => s.audience === 'public' && s.code.startsWith('V-')).map(
  (s) => ({ path: s.route ?? '', element: PUBLIC[s.code] }),
);

export const router = createBrowserRouter([
  { path: '/sign-in', element: <SignInPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/first-sign-in', element: <FirstSignInPage /> },
  ...publicRoutes,
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [{ index: true, element: <HomeGate /> }, ...vendorRoutes, { path: '*', element: <NotFound /> }],
      },
    ],
  },
]);
