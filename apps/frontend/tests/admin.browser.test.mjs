import assert from 'node:assert/strict';
import test from 'node:test';
import { browserFixture } from './browser-harness.mjs';

function button(label, root = 'document') {
  return `[...${root}.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
}

const rows = "document.querySelector('main table tbody')";
const fitsViewport = 'document.documentElement.scrollWidth <= document.documentElement.clientWidth';

test(
  'Administration overview links to focused pages without fetching lists',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    try {
      await browser.navigate('/org/demo/admin?env=production');
      await browser.viewport(390);
      await browser.wait("document.querySelector('main h1')?.textContent === 'Administration'");
      assert.deepEqual(
        await browser.evaluate(
          `[...document.querySelectorAll('main nav a')].map(link => link.pathname)`,
        ),
        [
          '/org/demo/admin/users',
          '/org/demo/admin/teams',
          '/org/demo/admin/ingestion-keys',
        ],
      );
      assert.equal(
        await browser.evaluate("Boolean(document.querySelector('main form, main table'))"),
        false,
      );
      assert.equal(
        await browser.evaluate(
          "window.__requests.some(request => request.url.startsWith('/admin/'))",
        ),
        false,
      );

      await browser.evaluate(
        'document.querySelector(\'main nav a[href*="/admin/users"]\').click()',
      );
      await browser.wait(
        `${rows}?.textContent.includes('admin@example.test')`,
      );
      assert.equal(
        await browser.evaluate("document.querySelector('main input').placeholder"),
        'Search users…',
      );
      assert.equal(await browser.evaluate(`Boolean(${button('View')})`), true);
      assert.equal(await browser.evaluate('location.search'), '?env=production');
      assert.equal(await browser.evaluate("Boolean(document.querySelector('main form'))"), false);
      assert.equal(
        await browser.evaluate(
          "window.__requests.some(request => request.url === '/admin/ingestion-keys')",
        ),
        false,
      );
      assert.equal(
        await browser.evaluate(fitsViewport),
        true,
      );
      await browser.evaluate('history.back()');
      await browser.wait("document.querySelector('main h1')?.textContent === 'Administration'");
    } finally {
      await browser.close();
    }
  },
);

test('Teams scrolls horizontally on phones and preserves sort and row actions on desktop', { timeout: 60000 }, async () => {
  const browser = await browserFixture();
  try {
    await browser.navigate('/org/demo/admin/teams?case=team-flow');
    await browser.viewport(680, 720);
    await browser.wait("document.querySelector('main h1')?.textContent === 'Teams'");
    assert.equal(
      await browser.evaluate(`(() => {
        const title = document.querySelector('main h1');
        const maintenance = document.querySelector('main header a[href$="/maintenance"]');
        const center = (node) => {
          const rect = node.getBoundingClientRect();
          return rect.top + rect.height / 2;
        };
        return Math.abs(center(title) - center(maintenance)) <= 1;
      })()`),
      true,
    );
    await browser.viewport(320, 640);
    await browser.wait(`${rows}?.children.length === 2`);
    assert.equal(await browser.evaluate(fitsViewport), true);
    assert.equal(await browser.evaluate(`(() => {
      const viewport = document.querySelector('main [data-slot=table-scroll]');
      return viewport.scrollWidth > viewport.clientWidth && viewport.tabIndex === 0;
    })()`), true);

    await browser.evaluate(`${button('Sort')}.focus()`);
    await browser.key('Enter');
    await browser.wait("Boolean(document.querySelector('[role=menuitemradio]'))");
    await browser.evaluate(`[...document.querySelectorAll('[role=menuitemradio]')]
      .find(item => item.textContent.trim() === 'Team name, ascending').click()`);
    await browser.wait(`${rows}?.firstElementChild.querySelector('a').textContent === 'Operations'`);

    await browser.evaluate("document.getElementById('edit-team-operations').click()");
    await browser.wait("document.querySelector('[role=dialog] input[name=name]')?.value === 'Operations'");
    await browser.viewport(1280);
    await browser.wait("document.querySelector('main tbody tr a')?.textContent === 'Operations'");
    assert.equal(await browser.evaluate("document.querySelector('main th[aria-sort=ascending]')?.textContent"), 'Team name');
    assert.equal(await browser.evaluate("document.querySelectorAll('#edit-team-operations').length"), 1);
    await browser.evaluate(`${button('Cancel', "document.querySelector('[role=dialog]')")}.click()`);
    await browser.wait("document.activeElement.id === 'edit-team-operations'");
  } finally {
    await browser.close();
  }
});

test('Users distinguishes initial loading from an empty list', { timeout: 60000 }, async () => {
  const browser = await browserFixture();
  try {
    await browser.navigate('/org/demo/admin/users?case=admin-loading');
    await browser.wait(
      "document.querySelector('main [aria-busy=true]')?.textContent.includes('Loading administration')",
    );
    assert.equal(
      await browser.evaluate(
        "document.querySelector('main').textContent.includes('No users yet.')",
      ),
      false,
    );
    await browser.wait(
      "document.querySelector('main table')?.textContent.includes('admin@example.test')",
    );
  } finally {
    await browser.close();
  }
});

test(
  'Administration retries a failed list and keeps the form draft after a failed save',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    try {
      await browser.navigate('/org/demo/admin/users?case=admin-retry');
      await browser.wait("document.body.innerText.includes('Fixture admin load failed')");
      await browser.evaluate(`${button('Wiederholen')}.click()`);
      await browser.wait(
        `!${button('Create user')}?.disabled && Boolean(${button('Create user')})`,
      );
      await browser.evaluate(`${button('Create user')}.click()`);
      await browser.wait("Boolean(document.querySelector('[role=dialog] input[name=email]'))");
      await browser.evaluate(`(() => {
      document.querySelector('[role=dialog] input[name=email]').value = 'new@example.test';
      document.querySelector('[role=dialog] input[name=password]').value = 'example-password';
      document.querySelector('[role=dialog] button[type=submit]').click();
    })()`);
      await browser.wait(
        "document.querySelector('[role=dialog] [role=alert]')?.textContent.includes('Fixture user save failed')",
      );
      assert.equal(
        await browser.evaluate("document.querySelector('[role=dialog] input[name=email]').value"),
        'new@example.test',
      );
      await browser.evaluate("document.querySelector('[role=dialog] button[type=submit]').click()");
      await browser.wait(
        "!document.querySelector('[role=dialog]') && document.querySelector('main table')?.textContent.includes('new@example.test')",
      );
      await browser.wait("document.activeElement.textContent.trim() === 'Create user'");
      await browser.evaluate(`${button('Edit')}.click()`);
      await browser.wait("document.querySelector('[role=dialog] input[name=email]')?.readOnly");
      await browser.evaluate(
        `${button('Cancel', "document.querySelector('[role=dialog]')")}.click()`,
      );
      await browser.wait("document.activeElement.textContent.trim() === 'Edit'");
    } finally {
      await browser.close();
    }
  },
);

test(
  'Ingestion keys opens application setup and keeps the table focused on existing keys',
  { timeout: 60000 },
  async () => {
    const browser = await browserFixture();
    const connect = `document.querySelector('main header a[href*="/connect"]')`;
    const toolbar = "document.querySelector('[data-slot=data-table-toolbar]')";
    try {
      await browser.navigate('/org/demo/admin/ingestion-keys?case=multiple-teams&teamId=operations');
      await browser.viewport(320, 640);
      await browser.wait(`${connect}?.textContent.trim() === 'Connect an application'`);
      assert.equal(await browser.evaluate(`Boolean(${button('Generate key')})`), false);
      assert.equal(
        await browser.evaluate("Boolean(document.querySelector('main select[name=keyOwner]'))"),
        false,
      );
      await browser.evaluate(`${connect}.click()`);
      await browser.wait("location.pathname === '/org/demo/connect'");
      await browser.wait("document.querySelector('select[name=team]')?.value === 'operations'");

      await browser.evaluate(`document.querySelector('input[name=service]').value = 'worker';
        document.querySelector('main form').requestSubmit()`);
      await browser.wait(
        "document.querySelector('main pre')?.textContent.includes('OTEL_SERVICE_NAME=worker')",
      );
      const request = await browser.evaluate(
        "window.__requests.find(request => request.url === '/admin/ingestion-keys' && request.method === 'post')",
      );
      assert.deepEqual(JSON.parse(request.body), {
        name: 'worker',
        teamId: 'operations',
        env: 'local',
        expiresInDays: 30,
      });
      await browser.evaluate(`Object.defineProperty(navigator, 'clipboard', { configurable: true,
        value: { writeText: async value => { window.__copiedSettings = value; } } });
        ${button('Copy OpenTelemetry settings')}.click();`);
      await browser.wait("document.body.innerText.includes('Settings copied.')");
      assert.match(await browser.evaluate('window.__copiedSettings'), /x-api-key=fixture_generated/);

      await browser.evaluate('history.back()');
      await browser.wait(`${rows}?.textContent.includes('worker')`);
      assert.equal(await browser.evaluate(fitsViewport), true);
      assert.deepEqual(
        await browser.evaluate(
          `[...${toolbar}.querySelectorAll('input, button, select')].map(control =>
            control.placeholder || control.textContent.trim())`,
        ),
        ['Search ingestion keys…', 'Sort'],
      );
      assert.deepEqual(
        await browser.evaluate(
          "[...document.querySelectorAll('main th')].map(heading => heading.textContent.trim())",
        ),
        ['Name', 'Expires', 'Status', 'Actions'],
      );
      assert.match(await browser.evaluate(`${rows}.textContent`), /worker.*\(30 days left\).*Active/);

      await browser.evaluate(`${button('Revoke')}.click()`);
      await browser.wait(
        "document.querySelector('[role=alertdialog]')?.textContent.includes('worker for Operations')",
      );
      assert.equal(
        await browser.evaluate("window.__requests.some(request => request.method === 'delete')"),
        false,
      );
      await browser.evaluate(
        `${button('Confirm', "document.querySelector('[role=alertdialog]')")}.click()`,
      );
      await browser.wait(`${rows}?.textContent.includes('Revoked')`);
      assert.equal(await browser.evaluate(`Boolean(${button('Revoke')})`), false);
    } finally {
      await browser.close();
    }
  },
);
