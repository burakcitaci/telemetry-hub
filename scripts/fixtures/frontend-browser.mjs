import assert from 'node:assert/strict';
import { demoLogin } from './frontend-backend.mjs';

export async function checkFrontendLogin(browser, origin) {
  await browser.wait("Boolean(document.getElementById('email'))");
  await browser.evaluate(`const values=${JSON.stringify(demoLogin)};
    for (const [id,value] of Object.entries(values)) {
      const input = document.getElementById(id);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);
      input.dispatchEvent(new Event('input',{bubbles:true}));
    }`);
  await browser.evaluate("document.querySelector('form').requestSubmit()");
  await browser.wait(
    "location.pathname.startsWith('/org/demo/') && document.body.innerText.includes('Log out')",
  );
  assert.equal(
    await browser.evaluate("fetch('/api/auth/session',{credentials:'include'}).then(r=>r.status)"),
    200,
  );
  const origins = await browser.evaluate(
    "performance.getEntriesByType('resource').filter(item=>new URL(item.name).pathname.startsWith('/api/')).map(item=>new URL(item.name).origin)",
  );
  assert.ok(
    origins.length > 0 && origins.every((value) => value === origin),
    'API requests must use the dashboard origin',
  );
}
