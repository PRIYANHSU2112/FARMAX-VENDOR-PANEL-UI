import type { Decimal, IsoDateTime } from '@/api/types';

/* UI data needs of V-08 (Design Book p9). No schema is documented: confirm with the backend. */

/** GET /nodes (API #16): the nodes holding the vendor's stock, with their zones. */
export interface NodeInfo {
  nodeId: string;
  name: string;
  status: 'OK' | 'DEGRADED';
  zones: { zoneId: string; name: string }[];
}

/** GET /vendor/inventory/summary (API #73). */
export interface InventorySummary {
  nodes: { nodeId: string; name: string; units: number; value: Decimal; status: 'OK' | 'DEGRADED'; note: string | null }[];
}

export type BinState = 'GREEN' | 'AMBER' | 'RED' | 'QUARANTINE' | 'EMPTY' | 'OTHER';

/** GET /vendor/inventory/nodes/{nodeId}/zones/{zoneId}/bin-map (API #75). OTHER = another vendor's bin (blank). */
export interface BinMap {
  bins: { binId: string; aisle: string; rack: string; shelf: string; code: string; state: BinState; units: number }[];
}

/** GET /vendor/inventory/bins/{binId} (API #76). */
export interface BinDetail {
  binId: string;
  code: string;
  batches: { batch: string; item: string; expiry: string; units: number; reserved: number }[];
  scans: { at: IsoDateTime; by: string; units: number }[];
  lastScanAt: IsoDateTime | null;
  /** Last scan older than the node's cycle-count window. */
  stale: boolean;
}

/** GET /vendor/inventory (API #74). */
export interface InventoryRow {
  rowId: string;
  item: string;
  batch: string;
  expiry: string;
  location: string;
  onHand: number;
  reserved: number;
  available: number;
  status: 'AVAILABLE' | 'QUARANTINED' | 'EXPIRED';
}
