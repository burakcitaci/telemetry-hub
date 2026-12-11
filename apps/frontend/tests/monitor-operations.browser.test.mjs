import assert from 'node:assert/strict';
import test from 'node:test';
import { browserFixture } from './browser-harness.mjs';

const button = label => "[...document.querySelectorAll('button')].find(button => button.textContent.trim() === " + JSON.stringify(label) + ")";
const choose = (selector, value) => `{
  const element = document.querySelector(${JSON.stringify(selector)});
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(element, ${JSON.stringify(value)});
  element.dispatchEvent(new Event('change', { bubbles: true }));
}`;

test('team overview connects notification routing, maintenance, alert triage, and monitor templates', { timeout: 60_000 }, async () => {
  const browser = await browserFixture();
  try {
    await browser.navigate('/org/demo/admin/teams/platform?case=operations&env=production');
    await browser.viewport(320, 620);
    await browser.wait("document.querySelector('h1')?.textContent === 'Platform'");
    await browser.wait("document.body.textContent.includes('Owned services') && document.body.textContent.includes('API telemetry')");
    assert.equal(
      await browser.evaluate("window.__requests.some(request => request.url.endsWith('/notifications'))"),
      false,
    );
    await browser.evaluate("document.querySelector('main a[href*=\"/notifications\"]').click()");
    await browser.wait("Boolean(document.querySelector('select[name=destination]'))");
    assert.equal(await browser.evaluate("location.pathname + location.search"), '/org/demo/admin/teams/platform/notifications?env=production');
    assert.equal(await browser.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), true);
    await browser.evaluate(choose('select[name=destination]', 'ops'));
    await browser.evaluate(button('Save routing') + '.click()');
    await browser.wait("Boolean(" + button('Send test to saved destination') + ") && !" + button('Send test to saved destination') + ".disabled");
    await browser.evaluate(button('Send test to saved destination') + '.click()');
    await browser.wait("document.querySelector('[aria-label=\"Test delivery history\"]')?.textContent.includes('SENT')");
    await browser.evaluate("[...document.querySelectorAll('main a')].find(link => link.textContent === 'Back to team').click()");
    await browser.wait("document.querySelector('h1')?.textContent === 'Platform'");
    await browser.evaluate("[...document.querySelectorAll('a')].find(link => link.textContent === 'Schedule maintenance').click()");
    await browser.wait("document.querySelector('main')?.textContent.includes('No maintenance windows yet.')");
    assert.equal(await browser.evaluate("Boolean(document.querySelector('input[name=starts_at]'))"), false);
    await browser.evaluate(button('Schedule maintenance') + '.click()');
    await browser.wait("Boolean(document.querySelector('input[name=starts_at]'))");
    assert.equal(await browser.evaluate("document.querySelector('select[name=team_id]').value"), 'platform');
    assert.equal(await browser.evaluate(`(() => {
      const dialog = document.querySelector('[role=dialog]');
      const bounds = dialog.getBoundingClientRect();
      return [...dialog.querySelectorAll('form input, form select, form button')].every(control => {
        const rect = control.getBoundingClientRect();
        return rect.left >= bounds.left && rect.right <= bounds.right;
      });
    })()`), true);
    await browser.evaluate(`{
      const form = document.querySelector('input[name=starts_at]').form;
      form.elements.name.value = 'Deploy API';
      form.elements.starts_at.value = '2099-01-01T10:00';
      form.elements.ends_at.value = '2099-01-01T11:00';
      form.requestSubmit();
    }`);
    const maintenanceCards = "document.querySelector('main [data-slot=data-table-cards]')";
    await browser.wait(`!document.querySelector('[role=dialog]') && ${maintenanceCards}?.textContent.includes('Deploy API') && ${maintenanceCards}.textContent.includes('Scheduled')`);
    await browser.wait("document.activeElement.textContent.trim() === 'Schedule maintenance'");
    const filterWindows = (value) => browser.evaluate(`{
      const input = document.querySelector('main input[aria-label="Search maintenance windows…"]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }`);
    await filterWindows('missing-window');
    await browser.wait("document.querySelector('main')?.textContent.includes('No results.')");
    await filterWindows('Deploy');
    await browser.wait(`${maintenanceCards}?.textContent.includes('Deploy API')`);
    await browser.evaluate(button('Cancel window') + '.click()');
    await browser.wait("document.querySelector('[role=alertdialog]')?.textContent.includes('Deploy API')");
    await browser.evaluate(button('Confirm') + '.click()');
    await browser.wait(`${maintenanceCards}?.textContent.includes('Cancelled')`);
    assert.equal(await browser.evaluate("Boolean(" + button('Cancel window') + ")"), false);
    await browser.evaluate('history.back()');
    await browser.wait("document.querySelector('h1')?.textContent === 'Platform'");
    await browser.viewport(1280);
    await browser.evaluate("[...document.querySelectorAll('a')].find(link => link.textContent === 'Open team alert history').click()");
    await browser.wait("Boolean(" + button('Manage alert') + ")");
    await browser.evaluate(button('Manage alert') + '.click()');
    await browser.wait("Boolean(" + button('Acknowledge') + ")");
    await browser.evaluate(button('Acknowledge') + '.click()');
    await browser.wait("document.body.textContent.includes('Acknowledged by admin@example.test')");
    await browser.evaluate('history.back()');
    await browser.wait("document.querySelector('h1')?.textContent === 'Platform'");
    await browser.evaluate("[...document.querySelectorAll('a')].find(link => link.textContent === 'New monitor').click()");
    await browser.wait("Boolean(document.querySelector('select[name=template]'))");
    await browser.evaluate(choose('select[name=template]', 'latency'));
    await browser.wait("document.querySelector('input[name=field]')?.value === 'duration_ms'");
    await browser.evaluate(`{
      const form = document.querySelector('input[name=field]').form;
      form.elements.name.value = 'Checkout latency';
      document.querySelector('button[value=preview]').click();
    }`);
    await browser.wait("document.body.textContent.includes('Would fire')");
    const request = await browser.evaluate("window.__requests.find(request => request.url === '/monitors/preview')");
    const rule = JSON.parse(request.body);
    assert.equal(rule.signal_type, 'TRACE');
    assert.equal(rule.aggregation, 'P95');
    assert.equal(rule.field, 'duration_ms');
    assert.equal(rule.threshold, 500);
    assert.equal(rule.team_id, 'platform');
  } finally { await browser.close(); }
});
