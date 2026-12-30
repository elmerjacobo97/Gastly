export function formatCompact(value: number) {
  if (value >= 1000) return `S/ ${(value / 1000).toFixed(1)}k`;
  return `S/ ${value.toFixed(0)}`;
}
