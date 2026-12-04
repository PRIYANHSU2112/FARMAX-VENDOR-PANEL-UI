import type { DashboardView } from '@/features/home/types';
import { TOOL } from '@/features/liquidation/parts/labels';
import type { SearchHit } from '@/features/shell/SearchPalette';

import { at, dec, nowIso, seeded, type Handlers } from '../kit';
import { BATCHES, COMPANY, CONSIGNMENTS, NODES, PRODUCTS, daysLeftOf, ladderTierOf, nodeById, positionOf, unsoldOf } from '../world';
import { adsSnapshot, campaignHits } from './ads';
import { catalogueChecks } from './catalogue';
import { leadCounts, leadHits } from './leads';
import { flagged } from './liquidation';
import { POS, SETTLEMENT } from './money';
import { LICENCES } from './ops';
import { projectedWriteOff } from './stock';

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const shortDate = (iso: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(new Date(iso));

/** Months between from and to (3 to 12, ending at `to`), for the off-take chart. */
function months(query: Record<string, unknown>) {
  const to = typeof query.to === 'string' && query.to !== '' ? new Date(`${query.to}T12:00:00`) : new Date();
  const from = typeof query.from === 'string' && query.from !== '' ? new Date(`${query.from}T12:00:00`) : new Date(to.getFullYear(), to.getMonth() - 5, 1);
  const span = Math.min(12, Math.max(3, (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth() + 1));
  return Array.from({ length: span }, (_, i) => new Date(to.getFullYear(), to.getMonth() - (span - 1 - i), 15));
}

const TIER = ['safe', 'tier1', 'tier2', 'tier3', 'tier3'] as const;

export const home: Handlers = {
  getVendorDashboard: ({ query }): DashboardView => {
    const open = BATCHES.filter((b) => unsoldOf(b) > 0);
    const next = SETTLEMENT.next();
    const ads = adsSnapshot();
    const leads = leadCounts();
    const flaggedRows = flagged().filter((f) => f.locked === null);
    const expiry = TIER.slice(0, 4).map((tier) => ({
      tier,
      value: dec(open.filter((b) => TIER[ladderTierOf(b)] === tier).reduce((s, b) => s + unsoldOf(b) * b.cost, 0)),
    }));
    return {
      asOf: new Date(Date.now() - 60_000).toISOString(),
      position: positionOf(BATCHES),
      settlement: {
        settledToday: dec(SETTLEMENT.settledToday()),
        inTodaysRun: dec(SETTLEMENT.inTodaysRun()),
        deductions: dec(SETTLEMENT.deductions()),
        nextPayout: next === undefined ? null : { at: `${next.runDate}T16:00:00+05:30`, amount: next.net, account: COMPANY.bank },
        runClosesAt: at(0, 16),
      },
      ads,
      flagged: flaggedRows.slice(0, 6).map((f) => ({ batchId: f.batchId, sku: f.sku, batch: f.batch, daysToExpiry: f.daysToExpiry, tool: f.recommendedTool === null ? 'Review' : TOOL[f.recommendedTool].label })),
      leads: leads
        .rows()
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((l) => ({ leadId: l.leadId, farm: l.farmBand, score: String(l.score), territory: l.territory, slaDueAt: l.slaDueAt ?? nowIso() })),
      licences: LICENCES.filter((l) => l.daysLeft <= 90)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .map((l) => ({ licenceId: l.licenceId, name: l.label, expiresOn: l.expiresOn, daysLeft: l.daysLeft })),
      stockByNode: NODES.map((n, i) => {
        const held = open.filter((b) => b.nodeId === n.nodeId);
        return {
          nodeId: n.nodeId,
          node: n.name,
          units: held.reduce((s, b) => s + unsoldOf(b), 0),
          value: dec(held.reduce((s, b) => s + unsoldOf(b) * b.cost, 0)),
          fillPercent: n.status === 'DEGRADED' ? null : [68, 54, 41][i] ?? 50,
          cold: n.cold,
        };
      }),
      expiry,
      projectedWriteOff: dec(projectedWriteOff()),
      offtake: months(query).map((d) => {
        const r = seeded(d.getFullYear() * 100 + d.getMonth());
        const season = [0, 1, 9, 10, 11].includes(d.getMonth()) ? 1.25 : 0.9;
        const lastYear = Math.round((2600 + r.int(0, 900)) * season);
        return { month: MONTH.format(d), thisYear: Math.round(lastYear * (1.08 + r.next() * 0.22)), lastYear };
      }),
      counts: { catalogueChecks: catalogueChecks(), flaggedBatches: flaggedRows.length, openLeads: leads.open },
    };
  },

  getSearch: ({ query }): SearchHit[] => {
    const q = String(query.q ?? '').trim().toLowerCase();
    if (q.length < 2) return [];
    const has = (...text: (string | null | undefined)[]) => text.some((t) => (t ?? '').toLowerCase().includes(q));
    const groups: SearchHit[][] = [
      PRODUCTS.filter((p) => has(p.name, p.sku, p.code)).map((p) => ({ kind: 'SKU', id: p.itemId, title: p.name, subtitle: `${p.sku} · ${p.pack}` })),
      BATCHES.filter((b) => has(b.batch, b.item, b.batchId)).map((b) => ({ kind: 'BATCH', id: b.batchId, title: `${b.item}`, subtitle: `Batch ${b.batch} · ${nodeById(b.nodeId).name} · ${String(daysLeftOf(b))} days left`, consignmentId: b.consignmentId })),
      CONSIGNMENTS.filter((c) => has(c.consignmentId, nodeById(c.nodeId).name)).map((c) => ({ kind: 'CONSIGNMENT', id: c.consignmentId, title: c.consignmentId, subtitle: `${nodeById(c.nodeId).name} · received ${shortDate(c.receivedAt)}` })),
      POS.filter((p) => has(p.number, p.node, p.poId)).map((p) => ({ kind: 'PO', id: p.poId, title: p.number, subtitle: `${p.node} · ${p.status.replace(/_/g, ' ').toLowerCase()}` })),
      campaignHits()
        .filter((c) => has(c.title, c.id))
        .map((c) => ({ kind: 'CAMPAIGN', ...c })),
      leadHits()
        .filter((l) => has(l.title, l.subtitle))
        .map((l) => ({ kind: 'LEAD', ...l })),
    ];
    return groups.flatMap((g) => g.slice(0, 5)).slice(0, 20);
  },
};
