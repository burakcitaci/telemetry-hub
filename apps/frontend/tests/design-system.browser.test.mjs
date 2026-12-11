import assert from 'node:assert/strict';
import test from 'node:test';
import { browserFixture } from './browser-harness.mjs';

async function assertThemeContrast(browser) {
  const pairs = [
    ['foreground', 'background', 4.5],
    ['muted-foreground', 'card', 4.5],
    ['muted-foreground', 'selected', 4.5],
    ['primary', 'primary-foreground', 4.5],
    ['information', 'card', 4.5, true],
    ['warning', 'card', 4.5, true],
    ['destructive', 'card', 4.5, true],
    ['success', 'card', 4.5, true],
    ['input', 'input-surface', 3],
    ['ring', 'card', 3],
  ];
  const ratios = await browser.evaluate(`(() => {
    const theme = getComputedStyle(document.documentElement);
    const canvas = document.createElement('canvas').getContext('2d');
    const token = (name) => 'hsl(' + theme.getPropertyValue('--' + name).trim() + ')';
    const luminance = (color) => {
      canvas.fillStyle = color;
      canvas.fillRect(0, 0, 1, 1);
      const rgb = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((value) => value / 255);
      const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    };
    return ${JSON.stringify(pairs)}.map(([text, surface, minimum, tint]) => {
      const ink = token(text);
      const background = tint
        ? 'color-mix(in srgb, ' + ink + ' 10%, ' + token(surface) + ')'
        : token(surface);
      const foreground = luminance(ink);
      const base = luminance(background);
      return { text, surface, minimum, ratio: (Math.max(foreground, base) + 0.05) / (Math.min(foreground, base) + 0.05) };
    });
  })()`);
  for (const { text, surface, minimum, ratio } of ratios) {
    assert.ok(
      ratio >= minimum,
      text + ' on ' + surface + ' has ' + ratio.toFixed(2) + ':1 contrast',
    );
  }
}

test(
  'TASK-DS-08: compact tables scroll on phones and support themes and keyboard View controls',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    try {
      await browser.viewport(390, 844);
      await browser.navigate('/org/demo/logs');
      await browser.wait("Boolean(document.querySelector('[data-slot=data-table-row]'))");
      const table = "document.querySelector('[data-slot=data-table]')";
      const dimensions = await browser.evaluate(`(() => {
      const viewport = ${table}.querySelector('[data-slot=table-scroll]');
      return {
        scrolls: viewport.scrollWidth > viewport.clientWidth && viewport.tabIndex === 0,
        pageFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        input: ${table}.querySelector('input[type=search]').offsetHeight,
        button: ${table}.querySelector('[data-slot=data-table-toolbar] button').offsetHeight,
        row: viewport.querySelector('tbody tr[data-slot=data-table-row]').offsetHeight,
        header: viewport.querySelector('thead').offsetHeight,
      };
    })()`);
      assert.deepEqual(dimensions, {
        scrolls: true,
        pageFits: true,
        input: 36,
        button: 36,
        row: 32,
        header: 40,
      });

      const themeButton = `[...document.querySelectorAll('button[aria-label="Toggle color theme"]')]
      .find(button => button.getBoundingClientRect().width > 0)`;
      const surface = `getComputedStyle(${table}.querySelector('[data-slot=table-scroll]')).backgroundColor`;
      const initialColor = await browser.evaluate(surface);
      await assertThemeContrast(browser);
      await browser.evaluate(`${themeButton}.click()`);
      await browser.wait(`${surface} !== ${JSON.stringify(initialColor)}`);
      await assertThemeContrast(browser);

      const headers = `[...${table}.querySelectorAll('th')].map(heading => heading.textContent.trim())`;
      assert.ok((await browser.evaluate(headers)).includes('Severity'));
      await browser.evaluate(
        `${table}.querySelector('[data-slot=data-table-toolbar] button').focus()`,
      );
      await browser.key('Enter');
      await browser.wait("Boolean(document.querySelector('[role=menuitemcheckbox]'))");
      await browser.evaluate(`[...document.querySelectorAll('[role=menuitemcheckbox]')]
      .find(item => item.textContent.trim() === 'Severity').click()`);
      assert.ok(!(await browser.evaluate(headers)).includes('Severity'));

      await browser.navigate('/org/demo/admin/users');
      await browser.wait("Boolean(document.querySelector('[data-slot=data-table-row]'))");
      assert.equal(
        await browser.evaluate("document.querySelector('[data-slot=data-table-row]').offsetHeight"),
        44,
      );
      assert.equal(
        await browser.evaluate(
          'document.querySelector(\'button[aria-label="First page"]\').disabled',
        ),
        true,
      );
      assert.equal(
        await browser.evaluate(
          'document.querySelector(\'button[aria-label="Last page"]\').disabled',
        ),
        true,
      );
    } finally {
      await browser.close();
    }
  },
);

test(
  'TASK-DS-04: refreshing a table keeps the active page and new searches start at page one',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    const table = "document.querySelector('[data-slot=data-table]')";
    try {
      await browser.navigate('/org/demo/monitors?case=monitor-pagination');
      await browser.wait(`${table}?.textContent.includes('Page 1 of 2')`);
      await browser.evaluate(`${table}.querySelector('button[aria-label=Next]').click()`);
      await browser.wait(`${table}.textContent.includes('Page 2 of 2')`);
      const revision = await browser.evaluate(
        "window.__requests.filter(request => request.url === '/monitors').length",
      );
      await browser.evaluate(
        'document.querySelector(\'button[aria-label="Refresh monitors"]\').click()',
      );
      await browser.wait(`${table}.textContent.includes('Monitor 21 · Revision ${revision + 1}')`);
      assert.match(await browser.evaluate(`${table}.textContent`), /Page 2 of 2/);
      await browser.evaluate(`{
      const search = ${table}.querySelector('input[type=search]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'Monitor 24');
      search.dispatchEvent(new Event('input', { bubbles: true }));
    }`);
      await browser.wait(
        `${table}.textContent.includes('Page 1 of 1') && ${table}.textContent.includes('Monitor 24')`,
      );
    } finally {
      await browser.close();
    }
  },
);

test(
  'TASK-DS-06: infrastructure pod disclosures retain container evidence and namespace filtering',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    try {
      await browser.viewport(390, 844);
      await browser.navigate('/org/demo/infrastructure?case=infrastructure-table');
      await browser.wait(
        "document.querySelector('[role=tab][data-state=inactive]')?.textContent.includes('Pods')",
      );
      await browser.evaluate(
        "[...document.querySelectorAll('[role=tab]')].find(tab => tab.textContent.includes('Pods')).focus()",
      );
      await browser.key('Enter');
      const details =
        "document.querySelector('table[aria-label=Pods] button[data-slot=data-table-open-row]')";
      await browser.wait(`Boolean(${details})`);
      await browser.evaluate(`${details}.focus()`);
      await browser.key('Enter');
      await browser.wait(`${details}.getAttribute('aria-expanded') === 'true'`);
      assert.match(
        await browser.evaluate("document.querySelector('table[aria-label=Pods]').textContent"),
        /api:v1/,
      );
      assert.match(
        await browser.evaluate("document.querySelector('table[aria-label=Pods]').textContent"),
        /Usage not observed yet/,
      );
      await browser.evaluate(`{
      const namespace = document.querySelector('[aria-label="Kubernetes resources"] select');
      namespace.value = 'system';
      namespace.dispatchEvent(new Event('change', { bubbles: true }));
    }`);
      await browser.wait(
        "document.querySelector('table[aria-label=Pods]').textContent.includes('No pods found.')",
      );
    } finally {
      await browser.close();
    }
  },
);
