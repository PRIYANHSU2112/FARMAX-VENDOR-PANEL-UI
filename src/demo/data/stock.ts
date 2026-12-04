import type { DamageCase, IncidentDetail, IncidentRow } from '@/features/damaged-goods/types';
import type { ConsignmentDetail, ConsignmentRow, ConsignmentSummary, ReceiptView } from '@/features/consignments/types';
import type { ExpiredStock, ExpiryBatch, ExpirySummary, Tier, UnsoldLot } from '@/features/expiry/types';
import type { BinDetail, BinMap, BinState, InventoryRow, InventorySummary, NodeInfo } from '@/features/inventory/types';

import { at, csvFile, dec, find, list, newId, pdfFile, refuse, type Handlers } from '../kit';
import {
  ageOf,
  BATCHES,
  CONSIGNMENTS,
  DEGRADED_NOTE,
  daysLeftOf,
  fiscalQuarter,
  isFlagged,
  ladderTierOf,
  nodeById,
  NODES,
  photo,
  positionOf,
  unsoldOf,
  type Batch,
} from '../world';

// ── Damage incidents (V-12a), newest first: the two newest wait for the vendor's election ──

const damagedBatches = BATCHES.filter((b) => b.damaged > 0).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
const RESPONSIBILITY = ['VENDOR', 'FARMX', 'CARRIER'] as const;
const STATUSES = ['AWAITING_ELECTION', 'AWAITING_ELECTION', 'RETURN_CHOSEN', 'DESTROY_CHOSEN', 'CLOSED'] as const;

const effectOf = (i: Pick<IncidentDetail, 'responsibility' | 'election' | 'returnFreight' | 'destructionFee' | 'units'>, cost: number) => {
  if (i.responsibility === 'FARMX') return `FarmX pays: ₹${(i.units * cost).toLocaleString('en-IN')} credited in the next payout`;
  if (i.responsibility === 'CARRIER') return `Carrier claim filed: ₹${(i.units * cost).toLocaleString('en-IN')} credited when it settles`;
  if (i.election === 'RETURN') return `Return freight ₹${Number(i.returnFreight).toLocaleString('en-IN')} debited from the next payout`;
  if (i.election === 'DESTROY') return `Destruction fee ₹${Number(i.destructionFee).toLocaleString('en-IN')} debited from the next payout`;
  return 'The debit follows your election';
};

export const INCIDENTS: (IncidentDetail & { cost: number; cold: boolean })[] = damagedBatches.map((b, i) => {
  const status = STATUSES[Math.min(i, STATUSES.length - 1)] as IncidentRow['status'];
  const responsibility = i < 2 ? 'VENDOR' : (RESPONSIBILITY[i % 3] as IncidentRow['responsibility']);
  const election = status === 'RETURN_CHOSEN' ? 'RETURN' : status === 'DESTROY_CHOSEN' || status === 'CLOSED' ? 'DESTROY' : null;
  const base = {
    incidentId: `DMG-${String(731 + i * 4)}`,
    consignmentId: b.consignmentId,
    item: b.item,
    batch: b.batch,
    units: b.damaged,
    responsibility,
    status,
    reportedAt: at(-ageOf(b), 15, 20),
    returnFreight: dec(450 + b.damaged * 55),
    destructionFee: dec(180 + b.damaged * 30),
    election,
  } as const;
  const cold = b.category === 'VACCINE';
  return {
    ...base,
    settlementEffect: effectOf(base, b.cost),
    photos: [
      { url: photo('Inbound check: outer carton crushed', 18), takenAt: at(-ageOf(b), 11, 5), lat: 17.4486, lng: 78.3908, capturedBy: 'Dock team, ' + nodeById(b.nodeId).name },
      { url: photo(`Batch ${b.batch}: damaged units set aside`, 28), takenAt: at(-ageOf(b), 11, 9), lat: 17.4486, lng: 78.3908, capturedBy: 'Dock team, ' + nodeById(b.nodeId).name },
      { url: photo('Quarantine bay: tagged and sealed', 200), takenAt: at(-ageOf(b), 12, 40), lat: 17.4487, lng: 78.391, capturedBy: 'QC desk' },
    ],
    logger: cold
      ? Array.from({ length: 12 }, (_, h) => ({ at: at(-ageOf(b), 6 + h), tempC: h === 4 || h === 5 ? 9.6 - h * 0.2 : 4.2 + ((h * 7) % 5) / 10 }))
      : [],
    note:
      responsibility === 'VENDOR'
        ? 'Found at receipt: the outer cartons were crushed in transit before they reached the dock.'
        : responsibility === 'FARMX'
          ? 'Damaged while moving racks in storage; FarmX takes the loss.'
          : 'Wet pallet on arrival; the carrier signed the exception note.',
    cost: b.cost,
    cold,
  };
});

const incidentRow = ({ photos: _p, logger: _l, note: _n, returnFreight: _r, destructionFee: _d, election: _e, cost: _c, cold: _k, ...row }: (typeof INCIDENTS)[number]): IncidentRow => row;
const caseOf = (i: (typeof INCIDENTS)[number]): DamageCase => ({
  incidentId: i.incidentId,
  units: i.units,
  returnFreight: i.returnFreight,
  destructionFee: i.destructionFee,
  election: i.election,
});

// ── Consignments (V-07a/b) ──

const linesOf = (id: string) => BATCHES.filter((b) => b.consignmentId === id);
const stateOf = (b: Batch) =>
  isFlagged(b) ? 'flagged' : unsoldOf(b) > 0 ? 'unsoldInDate' : b.sold > b.settled ? 'soldNotSettled' : 'settled';

function consignmentRow(id: string): ConsignmentRow {
  const c = find(CONSIGNMENTS, (x) => x.consignmentId === id, 'Consignment');
  const lines = linesOf(id);
  const flags: ConsignmentRow['flags'] = [];
  if (c.ageDays <= 7) flags.push({ kind: 'new', label: 'New' });
  const worst = lines.filter((b) => unsoldOf(b) > 0).sort((a, b) => ladderTierOf(b) - ladderTierOf(a))[0];
  if (worst !== undefined && ladderTierOf(worst) > 0)
    flags.push({ kind: 'expiry', label: ladderTierOf(worst) > 3 ? `Expired ${worst.batch}` : `Tier ${String(ladderTierOf(worst))} batch ${worst.batch}` });
  const damaged = lines.reduce((s, b) => s + b.damaged, 0);
  if (damaged > 0) flags.push({ kind: 'damaged', label: `${String(damaged)} damaged` });
  if (c.ageDays >= 150 && lines.some((b) => unsoldOf(b) > 0)) flags.push({ kind: 'day150', label: 'Day 150' });
  const open = lines.some((b) => unsoldOf(b) > 0 || b.sold > b.settled);
  return {
    consignmentId: c.consignmentId,
    node: nodeById(c.nodeId).name,
    receivedAt: c.receivedAt,
    status: open ? 'open' : 'closed',
    value: dec(lines.reduce((s, b) => s + b.received * b.cost, 0)),
    units: lines.reduce((s, b) => s + b.received, 0),
    position: positionOf(lines),
    flags,
  };
}

const grn = new Map<string, string>();
const grnUrl = (id: string) => {
  let url = grn.get(id);
  if (url === undefined) {
    const doc = pdfFile(`GRN-${id}`, `Goods receipt note ${id}`, linesOf(id).map((b) => `${b.batch}  ${b.item}  received ${String(b.received)}  damaged ${String(b.damaged)}`));
    url = URL.createObjectURL(doc.data as Blob);
    grn.set(id, url);
  }
  return url;
};

// ── Inventory (V-08) ──

type Row = InventoryRow & { nodeId: string };
const location = (b: Batch) => {
  const node = nodeById(b.nodeId);
  return `${node.name} · ${node.zones.find((z) => z.zoneId === b.zoneId)?.name ?? ''} · ${b.bin}`;
};
const inventoryRows = (): Row[] =>
  BATCHES.flatMap((b) => {
    const rows: Row[] = [];
    const onHand = unsoldOf(b);
    if (onHand > 0) {
      const expired = daysLeftOf(b) < 0;
      const reserved = expired ? 0 : Math.round(onHand * 0.12);
      rows.push({ rowId: `${b.batchId}-A`, nodeId: b.nodeId, item: b.item, batch: b.batch, expiry: b.expiresOn, location: location(b), onHand, reserved, available: onHand - reserved, status: expired ? 'EXPIRED' : 'AVAILABLE' });
    }
    const held = INCIDENTS.find((i) => i.batch === b.batch && i.status === 'AWAITING_ELECTION');
    if (held !== undefined)
      rows.push({ rowId: `${b.batchId}-Q`, nodeId: b.nodeId, item: b.item, batch: b.batch, expiry: b.expiresOn, location: `${nodeById(b.nodeId).name} · Quarantine bay`, onHand: held.units, reserved: 0, available: 0, status: 'QUARANTINED' });
    return rows;
  });

const binStateOf = (b: Batch): BinState => {
  const t = ladderTierOf(b);
  return t === 0 ? 'GREEN' : t <= 2 ? 'AMBER' : 'RED';
};

function binMap(nodeId: string, zoneId: string): BinMap {
  const ours = BATCHES.filter((b) => b.nodeId === nodeId && b.zoneId === zoneId && unsoldOf(b) > 0);
  const bins: BinMap['bins'] = [];
  let n = 0;
  for (const aisle of ['A', 'B', 'C', 'D'])
    for (let rack = 1; rack <= 6; rack++)
      for (let shelf = 1; shelf <= 3; shelf++) {
        const code = `${aisle}-${String(rack).padStart(2, '0')}-${String(shelf)}`;
        const here = ours.filter((b) => b.bin === code);
        n += 1;
        const worst = here.sort((a, b) => ladderTierOf(b) - ladderTierOf(a))[0];
        bins.push({
          binId: `${zoneId}:${code}`,
          aisle,
          rack: String(rack).padStart(2, '0'),
          shelf: String(shelf),
          code,
          state: worst !== undefined ? binStateOf(worst) : (n * 7) % 11 === 0 ? 'QUARANTINE' : (n * 5) % 3 === 0 ? 'EMPTY' : 'OTHER',
          units: here.reduce((s, b) => s + unsoldOf(b), 0),
        });
      }
  return { bins };
}

function binDetail(binId: string): BinDetail {
  const [zoneId = '', code = ''] = binId.split(':');
  const here = BATCHES.filter((b) => b.zoneId === zoneId && b.bin === code && unsoldOf(b) > 0);
  const stale = zoneId.startsWith('Z-WGL');
  const last = stale ? -41 : -2;
  const units = here.reduce((s, b) => s + unsoldOf(b), 0);
  return {
    binId,
    code,
    batches: here.map((b) => ({ batch: b.batch, item: b.item, expiry: b.expiresOn, units: unsoldOf(b), reserved: Math.round(unsoldOf(b) * 0.12) })),
    scans: [last, last - 7, last - 14].map((d, i) => ({ at: at(d, 7 + i, 30), by: i === 1 ? 'Cycle count, Lakshmi' : 'Cycle count, Ramesh', units: Math.max(0, units + (i === 2 ? 4 : 0)) })),
    lastScanAt: at(last, 7, 30),
    stale,
  };
}

// ── Expiry (V-10a/b) ──

const tierOf = (b: Batch): Tier => {
  const d = daysLeftOf(b);
  return d < 0 ? 'EXPIRED' : d <= 30 ? 'RED' : d <= 90 ? 'AMBER' : 'GREEN';
};
const DISCOUNT: readonly (number | null)[] = [null, 10, 20, 35];
const writeOffOf = (b: Batch) => {
  const d = daysLeftOf(b);
  if (d < 0) return unsoldOf(b) * b.cost;
  return Math.max(0, unsoldOf(b) - b.weeklyOfftake * (d / 7)) * b.cost;
};
const expiryRow = (b: Batch): ExpiryBatch & { nodeId: string } => {
  const t = ladderTierOf(b);
  return {
    batchId: b.batchId,
    nodeId: b.nodeId,
    item: b.item,
    batch: b.batch,
    node: nodeById(b.nodeId).name,
    shelfLifeLeftPct: Math.max(0, Math.round((daysLeftOf(b) / b.shelfDays) * 100)),
    daysLeft: daysLeftOf(b),
    tier: tierOf(b),
    ladderStep: t >= 1 && t <= 3 ? t : null,
    discountPct: DISCOUNT[t] ?? null,
    weeklyOfftake: b.weeklyOfftake,
    projectedWriteOff: dec(writeOffOf(b)),
  };
};
export const openBatches = () => BATCHES.filter((b) => unsoldOf(b) > 0);
export const projectedWriteOff = () => openBatches().reduce((s, b) => s + writeOffOf(b), 0);

export const stock: Handlers = {
  getNodes: (): NodeInfo[] => NODES.map(({ nodeId, name, status, zones }) => ({ nodeId, name, status, zones })),

  getVendorConsignmentsSummary: (): ConsignmentSummary => ({
    openCount: CONSIGNMENTS.filter((c) => consignmentRow(c.consignmentId).status === 'open').length,
    position: positionOf(BATCHES),
  }),
  getVendorConsignments: (input) => {
    const state = input.query.state as string | undefined;
    const rows = CONSIGNMENTS.map((c) => consignmentRow(c.consignmentId)).filter(
      (r) => state === undefined || r.position.some((p) => p.state === state && p.units > 0),
    );
    return list(rows, { ...input, query: { ...input.query, state: undefined } }, 'receivedAt');
  },
  getVendorConsignmentsById: ({ params }): ConsignmentDetail => {
    const row = consignmentRow(params.id ?? '');
    const lines = linesOf(row.consignmentId);
    const worst = lines.filter((b) => unsoldOf(b) > 0).sort((a, b) => ladderTierOf(b) - ladderTierOf(a))[0];
    const awaiting = INCIDENTS.find((i) => i.consignmentId === row.consignmentId && i.status === 'AWAITING_ELECTION');
    return {
      consignmentId: row.consignmentId,
      node: row.node,
      receivedAt: row.receivedAt,
      risk:
        awaiting !== undefined
          ? `${String(awaiting.units)} damaged units wait for your election`
          : worst !== undefined && ladderTierOf(worst) > 0
            ? `${ladderTierOf(worst) > 3 ? 'Expired' : `Tier ${String(ladderTierOf(worst))}`} batch ${worst.batch}: ${String(Math.abs(daysLeftOf(worst)))} days ${daysLeftOf(worst) < 0 ? 'past expiry' : 'left'}`
            : null,
      position: row.position,
      lines: lines.map((b) => ({
        lineId: b.batchId,
        item: b.item,
        batch: b.batch,
        expiresOn: b.expiresOn,
        received: b.received,
        settled: b.settled,
        notSettled: b.sold - b.settled,
        unsold: unsoldOf(b),
        value: dec(b.received * b.cost),
        state: stateOf(b),
      })),
    };
  },
  getVendorConsignmentsByIdReceipt: ({ params }): ReceiptView => {
    const id = params.id ?? '';
    const lines = linesOf(id);
    if (lines.length === 0) refuse('Consignment was not found.', 'NOT_FOUND');
    const c = find(CONSIGNMENTS, (x) => x.consignmentId === id, 'Consignment');
    const received = lines.reduce((s, b) => s + b.received, 0);
    const short = c.ageDays % 3 === 0 ? 4 : 0;
    const awaiting = INCIDENTS.find((i) => i.consignmentId === id && i.status === 'AWAITING_ELECTION');
    const node = nodeById(c.nodeId);
    return {
      expected: received + short,
      received,
      damaged: lines.reduce((s, b) => s + b.damaged, 0),
      short,
      photos: ['Dock 2: unloading', 'Batch labels checked', 'Pallets counted and wrapped'].map((caption, i) => ({
        url: photo(`${caption} (${node.city})`, 150 + i * 40),
        takenAt: at(-c.ageDays, 9 + i, 15 + i * 12),
        lat: node.city === 'Hyderabad' ? 17.4486 : node.city === 'Vijayawada' ? 16.5062 : 17.9689,
        lng: node.city === 'Hyderabad' ? 78.3908 : node.city === 'Vijayawada' ? 80.648 : 79.5941,
      })),
      grnUrl: grnUrl(id),
      damage: awaiting === undefined ? null : caseOf(awaiting),
    };
  },

  getVendorInventorySummary: (): InventorySummary => ({
    nodes: NODES.map((n) => {
      const held = BATCHES.filter((b) => b.nodeId === n.nodeId);
      return {
        nodeId: n.nodeId,
        name: n.name,
        units: held.reduce((s, b) => s + unsoldOf(b), 0),
        value: dec(held.reduce((s, b) => s + unsoldOf(b) * b.cost, 0)),
        status: n.status,
        note: n.status === 'DEGRADED' ? DEGRADED_NOTE : null,
      };
    }),
  }),
  getVendorInventory: (input) =>
    list(inventoryRows(), { ...input, query: { ...input.query, nodeId: input.query.node, node: undefined } }),
  getVendorInventoryNodesByNodeIdZonesByZoneIdBinMap: ({ params }): BinMap => binMap(params.nodeId ?? '', params.zoneId ?? ''),
  getVendorInventoryBinsByBinId: ({ params }): BinDetail => binDetail(params.binId ?? ''),
  getVendorInventoryExport: ({ query }) => {
    const rows = inventoryRows().filter((r) => query.node === undefined || r.nodeId === query.node);
    return query.format === 'pdf'
      ? pdfFile('farmx-inventory', 'Live inventory', rows.slice(0, 34).map((r) => `${r.batch}  ${r.item}  ${r.location}  on hand ${String(r.onHand)}  ${r.status}`))
      : csvFile('farmx-inventory', rows.map(({ nodeId: _n, rowId: _r, ...r }) => r));
  },
  postVendorInventoryDiscrepancies: ({ body }) => {
    if (!(Number(body.expectedUnits) >= 0) || !(Number(body.seenUnits) >= 0)) refuse('Units must be whole numbers.');
    return { discrepancyId: newId('DSC'), status: 'OPEN' };
  },

  getVendorExpirySummary: (): ExpirySummary => {
    const tiers: Tier[] = ['GREEN', 'AMBER', 'RED', 'EXPIRED'];
    const open = openBatches();
    return {
      tiers: tiers.map((tier) => {
        const of = open.filter((b) => tierOf(b) === tier);
        return { tier, value: dec(of.reduce((s, b) => s + unsoldOf(b) * b.cost, 0)), units: of.reduce((s, b) => s + unsoldOf(b), 0), batches: of.length };
      }),
      projectedWriteOff: dec(projectedWriteOff()),
      quarter: fiscalQuarter(),
    };
  },
  getVendorExpiryBatches: (input) =>
    list(
      openBatches()
        .filter((b) => daysLeftOf(b) >= 0)
        .sort((a, b) => daysLeftOf(a) - daysLeftOf(b))
        .map(expiryRow),
      { ...input, query: { ...input.query, nodeId: input.query.node, node: undefined } },
    ),
  getVendorExpirySixMonthUnsold: (input) =>
    list(
      openBatches()
        .filter((b) => ageOf(b) >= 120)
        .sort((a, b) => ageOf(b) - ageOf(a))
        .map((b): UnsoldLot => {
          const age = ageOf(b);
          return {
            lotId: b.batchId,
            item: b.item,
            batch: b.batch,
            node: nodeById(b.nodeId).name,
            receivedAt: b.receivedAt,
            ageDays: age,
            day150At: at(150 - age).slice(0, 10),
            day180At: at(180 - age).slice(0, 10),
            units: unsoldOf(b),
            value: dec(unsoldOf(b) * b.cost),
            storageAccrued: dec(unsoldOf(b) * 0.6 * Math.max(0, age - 150)),
          };
        }),
      input,
    ),
  getVendorExpiryExpired: (input) =>
    list(
      openBatches()
        .filter((b) => daysLeftOf(b) < 0)
        .map((b): ExpiredStock => {
          const ago = -daysLeftOf(b);
          return {
            batchId: b.batchId,
            item: b.item,
            batch: b.batch,
            node: nodeById(b.nodeId).name,
            expiredOn: b.expiresOn,
            units: unsoldOf(b),
            value: dec(unsoldOf(b) * b.cost),
            status: ago <= 7 ? 'BLOCKED' : ago <= 30 ? 'AWAITING_DISPOSITION' : 'DISPOSED',
          };
        }),
      input,
    ),

  getVendorDamageIncidents: (input) => list(INCIDENTS.map(incidentRow), input, 'reportedAt'),
  getVendorDamageIncidentsById: ({ params }): IncidentDetail => {
    const { cost: _c, cold: _k, ...detail } = find(INCIDENTS, (i) => i.incidentId === params.id, 'Damage incident');
    return detail;
  },
  postVendorDamageIncidentsByIdElection: ({ params, body }) => {
    const incident = find(INCIDENTS, (i) => i.incidentId === params.id, 'Damage incident');
    if (incident.status !== 'AWAITING_ELECTION') refuse('This incident already has an election.', 'CONFLICT');
    const election = body.election === 'RETURN' ? 'RETURN' : body.election === 'DESTROY' ? 'DESTROY' : refuse('Choose return or destroy.');
    incident.election = election;
    incident.status = election === 'RETURN' ? 'RETURN_CHOSEN' : 'DESTROY_CHOSEN';
    incident.settlementEffect = effectOf(incident, incident.cost);
    return caseOf(incident);
  },
};
