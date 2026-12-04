# FarmX Vendor Portal

Web app for vendor companies (Design Book Part 3, Screen List C-01–C-03 and V-01a–V-29b). Same stack
as `admin-panel/` (React 19, Vite 6, Tailwind 4, TanStack Query, Radix, recharts); its own
`node_modules` and lockfile. Nothing here imports from `admin-panel/` or `backend/`.

```bash
npm install
npm run dev        # http://localhost:5175 ; /v1 is proxied to VITE_API_BASE_URL (default http://localhost:3000)
npm run typecheck && npm run lint && npm test && npm run build
npm run gen:ops    # src/api/ops.ts from the API List CSV
npm run workbook   # Documents/FarmX – Vendor, Warehouse & Logistics API List.xlsx (CSVs are never written)
```

## Layout

```
src/
  api/          client (single replay after 401, Idempotency-Key, If-Match), session (tokens in memory),
                ops.ts (generated: API List #1–204), vendor.ts (useVendorQuery / useVendorList / useVendorAction)
  config/       screens.ts (every screen part and the API rows it calls), navigation.ts, lookup.ts
  components/   ui/ (primitives), common/ (shared widgets), data/ (Panel, Section, PendingApi, DataTable,
                Donut, position, DateRangeFilter, Segmented), layout/
  features/     one folder per feature: pages, parts/, hooks, types
                auth · shell · notifications · home · consignments · planned (temporary)
```

## Honest data

Every documented endpoint is in `src/api/ops.ts`. Only rows with a `live` path (existing backend routes,
set in `scripts/gen-ops.mjs`) make requests. A part whose endpoint is not built shows a **PendingApi** card:
its shape, the method/path/row it waits for, and what it will show. A normal `npm run build` has no
sample data (the build fails if any leaks in). When the backend ships an endpoint: add its row to `LIVE`
in `scripts/gen-ops.mjs`, run `npm run gen:ops`, check the field names in the feature's `types.ts`.

## Sample data (demo mode)

`npm run dev` and `npm run build:demo` (output `dist-demo/`, `VITE_DEMO=true` from `.env.demo`) load
`src/demo/`: one fictional vendor whose sample data answers every endpoint that is not built yet. The top
bar shows a "Demo data" badge instead of the pending cards. Buttons succeed, and lists change in memory
until the page reloads. Razorpay never opens: payments and top-ups succeed at once. Demo sign-ins (shown on
the sign-in page, password `Demo@12345`): `demo@`, `marketing@`, `viewer@`, `field@vendor.test`. Built
endpoints still call the real backend. Delete `src/demo/` once the vendor service is live.

## Sign-in for review

Vendor users sign in with the JSON flow (`/v1/auth/auth/admin/login`, MFA mandatory). Create one in the
admin panel: a role with audience VENDOR named e.g. "Vendor Administrator" (also: Marketing, Viewer,
Field Executive), then a user of type VENDOR with that role. First sign-in asks for the authenticator app,
then a new password.

Tokens live in memory only (shared between open tabs): reloading the last open tab signs out until
auth-service offers a vendor cookie session.
