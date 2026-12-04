/* UI data needs of V-14b / V-29b (Design Book p18, p33). No schema is documented: confirm with the backend. */

export type CallType = 'VOICE' | 'VIDEO' | 'FARM_VISIT';

export interface Window {
  /** 1 = Monday … 6 = Saturday */
  weekday: number;
  /** HH:mm on a 30-minute step */
  start: string;
  end: string;
}

/** GET /vendor/reps/availability?weekStart=&repId= (API #117). */
export interface RepWeek {
  reps: {
    repId: string;
    name: string;
    dailyCap: number;
    callTypes: CallType[];
    pinCodes: string[];
    /** Back-up rep that takes the leads during leave. */
    backupRep: string | null;
    windows: Window[];
    slots: { slotId: string; date: string; start: string; end: string; state: 'BOOKED' | 'OPEN' | 'VISIT' | 'BLOCKED'; label: string | null }[];
  }[];
}
