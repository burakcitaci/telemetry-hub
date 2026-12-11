import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { gzipSync } from 'node:zlib';
import { collectorConfig, helmSecretsFor, root } from './setup.mjs';

const clickhouseImage = 'clickhouse/clickhouse-server:26.3.17.56';
const collectorImage =
  'ghcr.io/open-telemetry/opentelemetry-collector-releases/opentelemetry-collector-contrib:0.153.0';

const id = randomBytes(6).toString('hex');
const project = 'telemetry-journey-' + id;
const tenantSlug = 'journey';
const email = 'journey@example.test';
const password = randomBytes(24).toString('hex');
const team = 'backend';
const envName = 'journey';
const service = 'fixture-' + id;
const directory = await mkdtemp(join(tmpdir(), project + '-'));
const configPath = join(directory, 'collector.yaml');
const containers = [];
let network;
let builtImage;
let base;
let cookie;

function docker(args, env = process.env) {
  const result = spawnSync('docker', args, {
    cwd: root,
    env,
    encoding: 'utf8',
    windowsHide: true,
    timeout: 360_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error('Docker command failed (' + args[0] + ')\n' + result.stdout + result.stderr);
  }
  return result.stdout.trim();
}

function startContainer(name, image, { options = [], env = {}, command = [] } = {}) {
  const container = docker(
    [
      'create',
      '--name',
      `${project}-${name}`,
      '--network',
      network,
      '--network-alias',
      name,
      ...Object.keys(env).flatMap((key) => ['--env', key]),
      ...options,
      image,
      ...command,
    ],
    { ...process.env, ...env },
  );
  containers.push(container);
  docker(['start', container]);
  return container;
}

function reportDocker(args, showOutput = false) {
  try {
    const output = docker(args);
    if (showOutput && output) console.error(output);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

async function request(path, { method = 'GET', body, key, contentEncoding } = {}) {
  const headers = {};
  if (body) headers['content-type'] = 'application/json';
  if (contentEncoding) headers['content-encoding'] = contentEncoding;
  if (cookie && !key) headers.cookie = cookie;
  if (key) headers['x-api-key'] = key;
  const json = body && JSON.stringify(body);
  const response = await fetch(base + path, {
    method,
    headers,
    body: json && contentEncoding === 'gzip' ? gzipSync(json) : json,
    signal: AbortSignal.timeout(15_000),
  });
  if (path === '/api/auth/login') cookie = response.headers.getSetCookie()[0]?.split(';')[0];
  assert.ok(
    response.ok,
    method +
      ' ' +
      path +
      ' returned ' +
      response.status +
      ' ' +
      (response.ok ? '' : await response.text()),
  );
  const result = await response.json();
  return result.data ?? result;
}

function unixNano(time) {
  return (BigInt(time) * 1_000_000n).toString();
}

function logRecord(time, message, severityText = 'INFO') {
  return { timeUnixNano: unixNano(time), severityText, body: { stringValue: message } };
}

function traceSpan(time, traceId, name) {
  return {
    traceId,
    spanId: randomBytes(8).toString('hex'),
    name,
    kind: 2,
    startTimeUnixNano: unixNano(time),
    endTimeUnixNano: unixNano(time + 20),
    status: { code: 1 },
  };
}

async function eventually(check, timeout = 75_000) {
  const deadline = Date.now() + timeout;
  let lastError;
  do {
    try {
      return await check();
    } catch (error) {
      lastError = error;
      await delay(1_500);
    }
  } while (Date.now() < deadline);
  throw lastError;
}

async function verifyJourney() {
  await request('/api/auth/login', { method: 'POST', body: { tenantSlug, email, password } });
  assert.ok(cookie, 'login returned a session cookie');
  const { key } = await request('/api/admin/ingestion-keys', {
    method: 'POST',
    body: { name: service, teamId: team, env: envName, expiresInDays: 1 },
  });
  const resource = { attributes: [{ key: 'service.name', value: { stringValue: service } }] };
  const now = Date.now();
  const older = now - 60_000;
  const marker = 'historical match ' + id;
  const traceId = randomBytes(16).toString('hex');
  const logRecords = [logRecord(older, marker, 'ERROR')];
  for (let index = 0; index < 205; index++) {
    logRecords.push(logRecord(older + 10_000 + index, 'newer log ' + index));
  }
  await request('/api/ingest/v1/logs', {
    method: 'POST',
    key,
    contentEncoding: 'gzip',
    body: { resourceLogs: [{ resource, scopeLogs: [{ scope: { name: 'fixture' }, logRecords }] }] },
  });
  await request('/api/ingest/v1/traces', {
    method: 'POST',
    key,
    body: {
      resourceSpans: [
        {
          resource,
          scopeSpans: [
            {
              scope: { name: 'fixture' },
              spans: [
                traceSpan(older, traceId, 'historical span'),
                traceSpan(now - 1_000, randomBytes(16).toString('hex'), 'newer span'),
              ],
            },
          ],
        },
      ],
    },
  });

  const range = {
    from: new Date(older - 10_000).toISOString(),
    to: new Date(now).toISOString(),
    service,
    env: envName,
  };
  const logs = '/api/logs?';
  await eventually(async () => {
    const batch = await request(logs + new URLSearchParams({ ...range, limit: '200' }));
    assert.equal(batch.length, 200);
    assert.ok(batch.every((row) => row.Body !== marker));
  });
  const matches = await request(
    logs + new URLSearchParams({ ...range, q: id, statuses: 'ERROR', limit: '1' }),
  );
  assert.deepEqual(
    matches.map((row) => row.Body),
    [marker],
  );
  await eventually(async () => {
    const traces = await request(
      '/api/traces?' +
        new URLSearchParams({
          ...range,
          to: new Date(older + 1_000).toISOString(),
          q: 'historical',
          statuses: 'OK',
        }),
    );
    assert.deepEqual(
      traces.map((row) => row.TraceId),
      [traceId],
    );
  });
  const activity = await request(
    '/api/ingestion-status?' + new URLSearchParams({ service, env: envName, team }),
  );
  assert.ok(activity.find((row) => row.signal === 'logs')?.latest);
  assert.ok(activity.find((row) => row.signal === 'traces')?.latest);

  const rule = {
    name: 'Fixture log alert',
    signal_type: 'LOG',
    query: 'severity_text:ERROR',
    aggregation: 'COUNT',
    comparator: 'GT',
    threshold: 0,
    window_seconds: 300,
    service,
    team_id: team,
    env: envName,
  };
  const preview = await request('/api/monitors/preview', { method: 'POST', body: rule });
  assert.equal(preview.state, 'FIRING');
  assert.equal(preview.value, 1);
  assert.deepEqual((await request('/api/alerts')).items, []);
  const { id: monitorId } = await request('/api/monitors', { method: 'POST', body: rule });
  await eventually(async () => {
    const { items } = await request(
      '/api/alerts?' + new URLSearchParams({ monitor_id: monitorId }),
    );
    assert.equal(items.length, 1);
    assert.equal(items[0].state, 'FIRING');
    assert.equal(items[0].value, 1);
    assert.equal(items[0].service, service);
    assert.equal(items[0].team_id, team);
    assert.equal(items[0].env, envName);
  });
  console.log(
    'Verified OTLP log/trace ingestion, historical search, onboarding status, and a persisted monitor transition.',
  );
}

try {
  const providedImage = process.argv[2];
  const backendImage = providedImage || project;
  const generated = await helmSecretsFor({
    org: tenantSlug,
    team,
    email,
    password,
    port: 5000,
    apiPort: 3001,
  });
  await writeFile(configPath, collectorConfig());
  if (!providedImage) {
    docker(['build', '-f', 'apps/backend/Dockerfile', '-t', backendImage, '.']);
    builtImage = backendImage;
  }
  network = docker(['network', 'create', project]);
  const [auth, ingestion] = generated.items;
  const clickhouse = startContainer('clickhouse', clickhouseImage, {
    env: { CLICKHOUSE_SKIP_USER_SETUP: '1' },
  });
  await eventually(
    () => docker(['exec', clickhouse, 'clickhouse-client', '--query', 'SELECT 1']),
    150_000,
  );
  startContainer('collector', collectorImage, {
    env: { INGESTION_COLLECTOR_TOKEN: ingestion.stringData.INGESTION_COLLECTOR_TOKEN },
    options: ['--mount', `type=bind,source=${configPath},target=/etc/otelcol/config.yaml,readonly`],
    command: ['--config=/etc/otelcol/config.yaml'],
  });
  const backend = startContainer('backend', backendImage, {
    options: ['--publish', '127.0.0.1::3001'],
    env: {
      ...auth.stringData,
      ...ingestion.stringData,
      INGESTION_KEYS_JSON: '[]',
      INGESTION_COLLECTOR_ENDPOINT: 'http://collector:4319',
      CLICKHOUSE_HOST: 'clickhouse',
      CLICKHOUSE_PORT: '8123',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://collector:4318',
      DEPLOY_ENV: 'local',
      MONITOR_NOTIFIER: 'dummy',
      MONITOR_WEBHOOK_URL: '',
      MONITOR_TEAM_DESTINATIONS: '{}',
    },
  });
  const address = docker(['port', backend, '3001/tcp']);
  assert.match(address, /^127\.0\.0\.1:\d+$/);
  base = 'http://' + address;
  await eventually(async () => {
    const response = await fetch(base + '/health/ready', { signal: AbortSignal.timeout(5_000) });
    assert.ok(response.ok, 'backend returned HTTP ' + response.status);
  }, 150_000);
  await verifyJourney();
} catch (error) {
  for (const container of containers) reportDocker(['logs', '--tail', '25', container], true);
  throw error;
} finally {
  try {
    if (containers.length) reportDocker(['rm', '--force', '--volumes', ...containers.reverse()]);
    if (network) reportDocker(['network', 'rm', network]);
    if (builtImage) reportDocker(['image', 'rm', builtImage]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
