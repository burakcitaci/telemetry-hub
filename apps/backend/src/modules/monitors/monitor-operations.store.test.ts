import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { MonitorOperationsStore, type TestDelivery } from './monitor-operations.store';

test('a failed prune rolls back the new receipt and allows retry', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const store = new MonitorOperationsStore(db);
  const delivery = (sequence: number): TestDelivery => ({
    id: String(sequence),
    destination: 'on-call',
    at: new Date(sequence * 1000).toISOString(),
    status: 'PENDING',
  });

  for (let sequence = 1; sequence <= 20; sequence++) {
    store.saveDelivery('demo', 'platform', delivery(sequence));
  }
  store.saveDelivery('other-org', 'platform', delivery(1));
  store.saveDelivery('demo', 'other-team', delivery(1));
  const before = store.deliveries('demo', 'platform');

  db.exec(`CREATE TRIGGER reject_delivery_prune BEFORE DELETE ON monitor_test_delivery
    BEGIN SELECT RAISE(ABORT, 'delivery prune failed'); END`);
  assert.throws(() => store.saveDelivery('demo', 'platform', delivery(21)), /delivery prune failed/);
  assert.deepEqual(store.deliveries('demo', 'platform'), before);

  db.exec('DROP TRIGGER reject_delivery_prune');
  store.saveDelivery('demo', 'platform', delivery(21));
  assert.deepEqual(store.deliveries('demo', 'platform'), [delivery(21), ...before.slice(0, -1)]);
  assert.deepEqual(store.deliveries('other-org', 'platform'), [delivery(1)]);
  assert.deepEqual(store.deliveries('demo', 'other-team'), [delivery(1)]);
});
