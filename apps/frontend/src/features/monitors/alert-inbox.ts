export const ALERT_VIEWS = ['open', 'unacknowledged', 'assigned', 'delivery-failed', 'all'] as const;
export type AlertView = typeof ALERT_VIEWS[number];
export type AlertSignal = 'LOG' | 'METRIC' | 'TRACE';

export function alertView(search: URLSearchParams): AlertView {
  const view = search.get('view');
  return ALERT_VIEWS.find(option => option === view) ?? 'open';
}

export function alertLink(base: string, search: string, id: string): string {
  const params = new URLSearchParams(search);
  params.set('alert', id);
  return base + '/alerts?' + params;
}

const signalRoutes = { LOG: 'logs', METRIC: 'metrics', TRACE: 'traces' } as const;

export function alertExplorerLink(base: string, signal: AlertSignal, from: string, to: string,
  scope: { team_id?: string; service?: string; env?: string }): string {
  const params = new URLSearchParams({ range: from + ' to ' + to });
  if (scope.team_id) params.set('team', scope.team_id);
  if (scope.service) params.set('globalService', scope.service);
  if (scope.env) params.set('env', scope.env);
  return base + '/' + signalRoutes[signal] + '?' + params;
}
