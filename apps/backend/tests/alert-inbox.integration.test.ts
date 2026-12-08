import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MONITOR_NOTIFIER, type Notifier } from '../dist/modules/monitors/notifier.js';
import { ClickhouseService } from '../dist/modules/telemetry/services/clickhouse.service.js';
import { unifiedMonitorApp } from './helpers/unified-monitor-app';

test('the inbox filters and pairs transitions before paging, with immutable tenant-scoped evidence', async context => {
  const fixture = await unifiedMonitorApp({ MONITOR_INITIAL_DELAY_SECONDS: 3600, MONITOR_CHECK_INTERVAL_SECONDS: 3600 });
  try {
    const cookie = await fixture.login('demo');
    const other = await fixture.login('other');
    const request = async (path: string, method = 'GET', body?: unknown) => {
      const response = await fixture.call(path, method, body, cookie);
      assert.ok(response.ok, `${method} ${path} returned ${response.status}`);
      return response.json();
    };
    const originalQuery = 'severity_text:ERROR http.status_code:503 unknown.key:fixture';
    const rule = { name: 'Checkout errors', signal_type: 'LOG', query: originalQuery, aggregation: 'COUNT',
      comparator: 'GT', threshold: 10, window_seconds: 300, service: 'checkout', env: 'prod' };
    const monitor = await request('/monitors', 'POST', rule);
    const evaluate = (id: string) => request(`/monitors/${id}/evaluate`, 'POST');
    const inbox = (view: string, filter = '') => request('/alerts/inbox?view=' + view + filter);
    await evaluate(monitor.id);
    const [firing] = (await inbox('open')).items;
    assert.equal(firing.inbox_state, 'OPEN');
    assert.equal('evidence' in firing, false);
    assert.equal('evidence' in fixture.notifications[0], false);

    const assignee = fixture.store.users('demo')[0];
    await request(`/alerts/${firing.id}/triage`, 'PATCH', { version: 0, action: 'assign', assignee_id: assignee.id });
    await request(`/alerts/${firing.id}/triage`, 'PATCH', { version: 1, action: 'acknowledge' });
    assert.deepEqual((await inbox('assigned')).items.map((item: { id: string }) => item.id), [firing.id]);
    assert.deepEqual((await inbox('unacknowledged')).items, []);

    const second = await request('/monitors', 'POST', { ...rule, name: 'Worker errors' });
    await evaluate(second.id);
    const prioritized = await inbox('open', '&limit=1');
    assert.equal(prioritized.items[0].monitor_id, second.id);
    assert.equal(prioritized.next_offset, 1);
    assert.equal((await inbox('open', '&limit=1&offset=1')).items[0].id, firing.id);

    await request('/monitors/' + monitor.id, 'PATCH', { query: 'severity_text:WARN', window_seconds: 120 });
    const detail = `/alerts/${firing.id}`;
    const evidence = await request(detail + '/evidence');
    assert.equal(evidence.rule.query, originalQuery);
    assert.equal(evidence.rule.service, 'checkout');
    assert.equal(evidence.rule.env, 'prod');
    assert.deepEqual(evidence.rule.ignored_keys, ['unknown.key']);
    assert.equal(evidence.value, 12);
    assert.equal(Date.parse(evidence.to) - Date.parse(evidence.from), 300_000);
    assert.equal((await fixture.call(detail + '/evidence', 'GET', undefined, other)).status, 404);
    assert.equal((await fixture.call(detail + '/recheck', 'GET', undefined, other)).status, 404);
    assert.deepEqual((await (await fixture.call('/alerts/inbox', 'GET', undefined, other)).json()).items, []);
    assert.equal((await fixture.call('/alerts/inbox?view=invalid', 'GET', undefined, cookie)).status, 400);

    const clickhouse = fixture.app.get(ClickhouseService);
    const execute = clickhouse.executeTenantQuery.bind(clickhouse);
    let checkedParams: Record<string, unknown> | undefined;
    context.mock.method(clickhouse, 'executeTenantQuery', (...[scope, sql, params, settings]: Parameters<typeof execute>) => {
      checkedParams = params;
      return execute(scope, sql, params, settings);
    });
    fixture.state.value = 6;
    assert.deepEqual(await request(detail + '/recheck'), { value: 6, unit: 'logs', estimated: false });
    assert.equal(checkedParams?.queryValue0, 'ERROR');
    assert.equal(checkedParams?.queryValue1, '503');
    assert.equal(checkedParams?.since, Date.parse(evidence.from));
    assert.equal(checkedParams?.until, Date.parse(evidence.to));
    assert.equal((await request(detail + '/evidence')).value, 12);

    const notifier = fixture.app.get<Notifier>(MONITOR_NOTIFIER);
    context.mock.method(notifier, 'notify', async () => { throw new Error('test delivery failure'); });
    await evaluate(monitor.id);
    const paired = await inbox('delivery-failed', '&limit=1');
    assert.equal(paired.items[0].id, firing.id);
    assert.equal(paired.items[0].inbox_state, 'RECOVERED');
    assert.equal(paired.items[0].recovery.notification.status, 'FAILED');
    assert.equal(paired.next_offset, null);
    assert.deepEqual((await inbox('assigned')).items, []);
    assert.equal((await inbox('all')).items.length, 2);
    assert.deepEqual((await request('/alerts?monitor_id=' + monitor.id)).items.map((item: { state: string }) => item.state),
      ['RECOVERED', 'FIRING']);
    await request('/monitors/' + second.id, 'PATCH', { enabled: false });
    assert.deepEqual((await inbox('open')).items, []);
    assert.equal((await inbox('all', '&monitor_id=' + second.id)).items[0].inbox_state, 'INACTIVE');
  } finally { await fixture.app.close(); }
});
