import type { TenantScope } from '../auth/auth.types';
import type { AlertEvent, Monitor, MonitorRuntime } from './monitor.model';
import type { SignalQuery } from './signal-adapter';

type SignalScope = Pick<Monitor, 'team_id' | 'service' | 'env'>;
export type AlertRuleSnapshot = Pick<SignalQuery, 'query' | 'aggregation' | 'metric_name' | 'field'> & SignalScope & {
  ignored_keys?: string[];
};
export type StoredAlertEvent = AlertEvent & { evidence?: AlertRuleSnapshot };

export function captureAlertRule(monitor: Monitor, warnings: MonitorRuntime['warnings']): AlertRuleSnapshot {
  const { query, aggregation, metric_name, field, team_id, service, env } = monitor;
  const ignoredKeys = [...new Set(warnings.map(warning => warning.key))];
  return { query, aggregation, metric_name, field, team_id, service, env,
    ...(ignoredKeys.length && { ignored_keys: ignoredKeys }) };
}

export function monitorSignalScope(tenantSlug: string, selection: SignalScope): TenantScope {
  return { tenantSlug, role: 'admin', teamFilter: selection.team_id, serviceFilter: selection.service, envFilter: selection.env };
}

export function evaluationWindow(event: AlertEvent) {
  const to = new Date(event.fired_at);
  const from = new Date(to.getTime() - event.window_seconds * 1000);
  return { from, to };
}
