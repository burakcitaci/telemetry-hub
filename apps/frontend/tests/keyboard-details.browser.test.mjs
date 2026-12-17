import assert from "node:assert/strict";
import test from "node:test";
import { browserFixture } from "./browser-harness.mjs";
test("FE-B1: Enter/Space opens log, trace and monitor details without nested double activation", { timeout: 60000 }, async () => {
  const browser = await browserFixture();
  try {
    for (const feature of ["logs", "traces", "monitors"]) {
      await browser.navigate("/org/demo/" + feature);
      const selector = "tbody button[data-slot=data-table-open-row]";
      await browser.wait(`Boolean(document.querySelector('${selector}')) && !document.body.innerText.includes('Loading')`);
      assert.equal(await browser.evaluate(`document.querySelector('${selector}').closest('tr').getAttribute('role')`), null);
      if (feature === "monitors") {
        assert.equal(await browser.evaluate("document.querySelector('thead th').textContent.trim()"), "Monitor");
        assert.match(await browser.evaluate(`document.querySelector('${selector}').textContent`), /Fixture monitor/);
      }
      await browser.evaluate(`document.querySelector('${selector}').focus()`);
      await browser.key(feature === "monitors" ? " " : "Enter", feature === "monitors" ? "Space" : "Enter", feature === "monitors" ? 32 : 13);
      await browser.wait("Boolean(document.querySelector('[role=dialog]'))");
      assert.equal(await browser.evaluate("document.querySelectorAll('[role=dialog]').length"), 1);
    }
    await browser.navigate("/org/demo/logs");
    await browser.wait("Boolean(document.querySelector('button[aria-label^=\"Open trace \" ]'))");
    await browser.evaluate("document.querySelector('button[aria-label^=\"Open trace \" ]').focus()");
    await browser.key("Enter");
    await browser.wait("Boolean(document.querySelector('[role=dialog]'))");
    assert.equal(await browser.evaluate("document.querySelectorAll('[role=dialog]').length"), 1);
    assert.match(await browser.evaluate("document.querySelector('[role=dialog]').innerText"), /Trace details/);
    assert.doesNotMatch(await browser.evaluate("document.querySelector('[role=dialog]').innerText"), /Log details/);
    await browser.navigate("/org/demo/monitors");
    const menuButton = `document.querySelector('button[aria-label="Actions for Fixture monitor"]')`;
    await browser.wait(`Boolean(${menuButton})`);
    await browser.evaluate(`${menuButton}.focus()`);
    await browser.key("Enter");
    await browser.wait("document.activeElement?.textContent.trim() === 'Mute'");
    await browser.key("Enter");
    await browser.wait("window.__requests.some(request => request.url === '/monitors/monitor-a/mute')");
    assert.equal(await browser.evaluate("Boolean(document.querySelector('[role=dialog]'))"), false);
    await browser.navigate("/org/demo/monitors");
    await browser.wait(`Boolean(${menuButton})`);
    await browser.evaluate(`window.confirm = () => false; ${menuButton}.focus()`);
    await browser.key("Enter");
    await browser.wait("document.activeElement?.getAttribute('role') === 'menuitem'");
    await browser.key("End");
    await browser.wait("document.activeElement?.textContent.trim() === 'Delete'");
    await browser.key("Enter");
    assert.equal(await browser.evaluate("Boolean(document.querySelector('[role=dialog]'))"), false);
  } finally { await browser.close(); }
});
