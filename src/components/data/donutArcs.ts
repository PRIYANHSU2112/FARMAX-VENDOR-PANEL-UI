export interface DonutPart {
  key: string;
  label: string;
  value: number;
  color: string;
}

export const R = 42;
export const C = 2 * Math.PI * R;

/** Arc length and start of each part (a small gap between arcs). */
export function arcs(parts: readonly DonutPart[]) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 1.2 : 0;
  let start = 0;
  return parts.map((p) => {
    const len = total === 0 ? 0 : (Math.max(0, p.value) / total) * C;
    const arc = { ...p, dash: Math.max(0, len - gap), start, share: total === 0 ? 0 : p.value / total };
    start += len;
    return arc;
  });
}
