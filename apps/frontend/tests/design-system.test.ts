import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { chartSeriesColor } from '../src/shared/lib/chart-theme';

const sourceRoot = new URL('../src/', import.meta.url);
const rules = [
  ['raw color', /#[0-9a-f]{3,8}\b|\b(?:rgb|hsl|oklch|lab)a?\(\s*[+-]?\d/i],
  [
    'palette utility',
    /\b(?:bg|text|border|ring|stroke|fill|outline|decoration)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3})\b/,
  ],
  ['arbitrary font size', /\btext-\[\d+(?:\.\d+)?(?:px|rem|em)\]/],
  [
    'arbitrary spacing',
    /\b(?:[mp][trblxyse]?|gap(?:-[xy])?|space-[xy])-\[-?\d+(?:\.\d+)?(?:px|rem|em)\]/,
  ],
] as const;

test('TASK-DS-09: frontend visuals use design tokens and shared table markup', () => {
  const violations: string[] = [];
  for (const entry of readdirSync(sourceRoot, { recursive: true })) {
    const path = entry.replaceAll('\\', '/');
    if (!/\.(css|tsx?)$/.test(path) || path === 'index.css') continue;
    const source = readFileSync(new URL(path, sourceRoot), 'utf8');
    source.split('\n').forEach((line, index) => {
      if (/design-system-exception:\s+\S/.test(line)) return;
      for (const [label, pattern] of rules) {
        if (pattern.test(line)) violations.push(path + ':' + (index + 1) + ' ' + label);
      }
      if (path !== 'components/ui/table.tsx' && /<table\b/.test(line)) {
        violations.push(path + ':' + (index + 1) + ' use the shared table');
      }
    });
  }
  assert.deepEqual(violations, []);
});

test('TASK-DS-07: series colors use the categorical palette and survive reordered input', () => {
  const series = ['api', 'worker', 'collector'];
  const colors = new Map(series.map((id) => [id, chartSeriesColor(id)]));
  assert.ok(new Set(colors.values()).size > 1);
  for (const id of series.reverse()) {
    assert.equal(chartSeriesColor(id), colors.get(id));
    assert.match(chartSeriesColor(id), /^hsl\(var\(--chart-[1-5]\)\)$/);
  }
});
