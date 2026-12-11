import type { CSSProperties } from 'react';

const seriesPalette = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

export function chartSeriesColor(id: string) {
  let index = 0;
  for (const character of id) {
    index = (31 * index + character.charCodeAt(0)) % seriesPalette.length;
  }
  return seriesPalette[index];
}

export const chartAxis = {
  tick: {
    fill: 'hsl(var(--muted-foreground))',
    fontSize: 'var(--font-size-caption)',
    fontFamily: 'inherit',
  },
  tickLine: false,
  axisLine: false,
};

export const chartGrid = {
  vertical: false,
  stroke: 'hsl(var(--border))',
  strokeDasharray: '3 3',
};

export const chartTooltipStyle: CSSProperties = {
  background: 'hsl(var(--popover))',
  color: 'hsl(var(--popover-foreground))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 'var(--radius)',
  fontSize: 'var(--font-size-caption)',
};
