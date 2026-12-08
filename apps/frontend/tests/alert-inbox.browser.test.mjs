import assert from 'node:assert/strict';
import test from 'node:test';
import { browserFixture } from './browser-harness.mjs';

const button = label => `[...document.querySelectorAll('button')].find(button => button.textContent.trim() === ${JSON.stringify(label)})`;
const investigate = "[...document.querySelectorAll('a')].find(link => link.textContent === 'Investigate')";
const dialog = "document.querySelector('[role=dialog]')";

test('the alert inbox filters recoveries and reopens exact alert evidence from its URL', { timeout: 60_000 }, async () => {
  const browser = await browserFixture();
  try {
    await browser.navigate('/org/demo/alerts?case=alert-inbox&team=platform');
    await browser.wait(`Boolean(${investigate})`);
    assert.equal(await browser.evaluate(`${button('Open')}.getAttribute('aria-pressed')`), 'true');
    await browser.evaluate(`${button('Assigned to me')}.click()`);
    await browser.wait("document.body.innerText.includes('No open alerts are assigned to you.')");
    await browser.evaluate(`${button('Delivery failed')}.click()`);
    await browser.wait("document.body.innerText.includes('Recovery delivery FAILED')");
    assert.equal(await browser.evaluate("window.__requests.findLast(request => request.url === '/alerts/inbox').params.team_id"), 'platform');
    await browser.evaluate(`${investigate}.focus(); ${investigate}.click()`);
    await browser.wait(`${dialog}?.textContent.includes('severity_text:ERROR http.status_code:503')`);
    assert.equal(await browser.evaluate(`${dialog}.querySelector('a').pathname`), '/org/demo/logs');
    const path = await browser.evaluate('location.pathname + location.search');
    await browser.navigate(path);
    await browser.wait(`${dialog}?.textContent.includes('15 logs')`);
    await browser.evaluate(`${button('Recheck telemetry')}.click()`);
    await browser.wait(`${dialog}?.textContent.includes('Current result for the original window is 8 logs.')`);
    await browser.key('Escape');
    await browser.wait(`!${dialog}`);
    assert.equal(await browser.evaluate("document.activeElement.textContent.trim()"), 'Delivery failed');
    assert.equal(await browser.evaluate("new URLSearchParams(location.search).get('alert')"), null);
  } finally { await browser.close(); }
});
