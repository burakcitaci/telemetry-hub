import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { api, unwrap } from '@/shared/api/client';
import { AlertTriagePanel, type AlertTriage } from './alert-triage-panel';
import { QueryError } from '@/shared/components/view-skeleton';
import { alertLink, type AlertSignal, type AlertView } from '../alert-inbox';

type Delivery = { status: string; reason?: string; destination?: string };

type AlertEvent = {
  id: string;
  monitor_id: string;
  monitor_name: string | null;
  signal_type: AlertSignal | null;
  state: string;
  value: number | null;
  threshold: number | null;
  window_seconds: number | null;
  fired_at: string;
  unit: string | null;
  estimated?: boolean;
  team_id?: string;
  service?: string;
  env?: string;
  notification?: Delivery;
  triage?: AlertTriage;
  inbox_state?: 'OPEN' | 'RECOVERED' | 'INACTIVE' | 'HISTORY';
  recovery?: { id: string; fired_at: string; notification?: Delivery };
};
type AlertPage = { items: AlertEvent[]; next_offset: number | null };
const LIMIT = 20;
function AlertRow({ event, base, search, onTriage }: {
  event: AlertEvent; base: string; search: string; onTriage?: () => void;
}) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [managing, setManaging] = useState(false);
  const [updated, setUpdated] = useState<AlertTriage>();
  const triage = updated && (updated.version > (event.triage?.version ?? 0)) ? updated : event.triage;
  const canTriage = event.state === 'FIRING' && !!event.signal_type
    && (session?.role === 'admin' || !event.team_id || event.team_id === session?.teamId);
  const state = event.inbox_state && event.inbox_state !== 'HISTORY' ? t('alerts.state.' + event.inbox_state) : event.state;
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
      <div className="min-w-0 space-y-1">
        <p className="break-words font-medium">{event.monitor_name ?? 'Legacy monitor'} <span
          className={(event.inbox_state ? event.inbox_state === 'OPEN' : event.state === 'FIRING') ? 'text-destructive' : 'text-muted-foreground'}>· {state}</span></p>
        <p className="text-xs text-muted-foreground">
          {[new Date(event.fired_at).toLocaleString(), event.service, event.team_id, event.env].filter(Boolean).join(' · ')}
        </p>
        {event.value != null && <p>{event.estimated ? '≈ ' : ''}{event.value} {event.unit}
          {event.threshold != null && ' · Threshold ' + event.threshold}</p>}
        {event.notification && <p className="text-xs text-muted-foreground">Delivery {event.notification.status}
          {event.notification.destination && ' · ' + event.notification.destination}
          {event.notification.reason && ' · ' + event.notification.reason}</p>}
        {event.recovery && <p className="text-xs text-muted-foreground">
          {t('alerts.recoveredAt', { time: new Date(event.recovery.fired_at).toLocaleString() })}
          {event.recovery.notification && ' · ' + t('alerts.recoveryDelivery', { status: event.recovery.notification.status })}
        </p>}
        {triage?.acknowledgment && <p className="text-xs text-muted-foreground">Acknowledged by {triage.acknowledgment.by}</p>}
        {triage?.assignee && <p className="text-xs text-muted-foreground">Assigned to {triage.assignee.email}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {event.signal_type && <Button asChild size="sm" variant="outline">
          <Link to={alertLink(base, search, event.id)}>{t('alerts.investigate')}</Link>
        </Button>}
        {event.recovery && <Button asChild size="sm" variant="ghost">
          <Link to={alertLink(base, search, event.recovery.id)}>{t('alerts.inspectRecovery')}</Link>
        </Button>}
        {canTriage && <Button size="sm" variant="outline" aria-expanded={managing} onClick={() => setManaging(value => !value)}>
          {managing ? 'Close triage' : 'Manage alert'}
        </Button>}
      </div>
      {managing && <AlertTriagePanel id={event.id} admin={session?.role === "admin"} onChange={triage => {
        setUpdated(triage);
        onTriage?.();
      }} />}
    </li>
  );
}

export function AlertHistory({ monitorId, team, view }: { monitorId?: string; team?: string; view?: AlertView }) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const location = useLocation();
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ offset: number; page: AlertPage }>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    api.get(view ? '/alerts/inbox' : '/alerts', {
      params: { monitor_id: monitorId, team_id: team, view, limit: LIMIT, offset }, signal: controller.signal,
    })
      .then(({ data }) => { if (!controller.signal.aborted) setResult({ offset, page: unwrap(data) }); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [monitorId, team, view, offset, revision]);

  const refresh = () => setRevision(value => value + 1);
  const page = result?.offset === offset ? result.page : undefined;
  const search = view ? location.search : new URLSearchParams({ view: 'all', ...(monitorId && { monitor: monitorId }) }).toString();
  if (failed) return <QueryError title={t('alerts.loadFailed')} message={t('alerts.loadRetry')} onRetry={refresh} />;
  if (!page) return <p role="status" className="py-3 text-sm text-muted-foreground">{t('alerts.loading')}</p>;
  return (
    <section aria-label={view ? t('nav.alerts') : t('alerts.history')}>
      {page.items.length ? <ul className="divide-y">{page.items.map(event =>
        <AlertRow key={event.monitor_id + ':' + event.id} event={event} search={search}
          onTriage={view ? refresh : undefined} base={'/org/' + session?.tenantSlug} />)}</ul>
        : <p className="py-3 text-sm text-muted-foreground">{t(view ? 'alerts.empty.' + view : 'alerts.empty.all')}</p>}
      <div className="flex flex-wrap gap-2 py-3">
        {offset > 0 && <Button size="sm" variant="outline" onClick={() => setOffset(Math.max(0, offset - LIMIT))}>{t('explorer.previous')}</Button>}
        {page.next_offset != null && <Button size="sm" variant="outline" onClick={() => setOffset(page.next_offset!)}>{t('explorer.next')}</Button>}
        <Button size="sm" variant="outline" onClick={refresh}>{t('alerts.refresh')}</Button>
      </div>
    </section>
  );
}
