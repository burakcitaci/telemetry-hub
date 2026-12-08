import type { DatabaseSync } from 'node:sqlite';
import type { TenantScope } from '../auth/auth.types';
import type { StoredAlertEvent } from './alert-evidence';
import type { HistoricalAlertEvent } from './legacy-alert';
import type { AlertPageQuery } from './monitor-alert-history';

export const ALERT_INBOX_VIEWS = ['open', 'unacknowledged', 'assigned', 'delivery-failed', 'all'] as const;
export type AlertInboxView = typeof ALERT_INBOX_VIEWS[number];
export interface AlertInboxQuery extends AlertPageQuery { view?: AlertInboxView; }
type InboxState = 'OPEN' | 'RECOVERED' | 'INACTIVE' | 'HISTORY';

export function decodeAlert(body: string): HistoricalAlertEvent {
  const { evidence: _evidence, ...alert } = JSON.parse(body) as HistoricalAlertEvent & Pick<StoredAlertEvent, 'evidence'>;
  return alert;
}

export function listAlertInbox(db: DatabaseSync, scope: TenantScope, query: AlertInboxQuery, cutoff: string) {
  const limit = query.limit ?? 50, offset = query.offset ?? 0;
  const rows = db.prepare(`
    WITH transitions AS (
      SELECT event.*,
        json_extract(body, '$.state') AS transition_state,
        lag(json_extract(body, '$.state')) OVER monitor_order AS previous_state,
        lead(id) OVER monitor_order AS next_id
      FROM monitor_alert_events event
      WHERE org = :org AND fired_at >= :cutoff AND (:monitor IS NULL OR monitor_id = :monitor)
        AND legacy_event_id IS NULL
      WINDOW monitor_order AS (PARTITION BY monitor_id ORDER BY transition_revision)
    ), inbox AS (
      SELECT event.id, event.body, coalesce(recovery.fired_at, event.fired_at) AS latest_at, recovery.body AS recovery_body,
        CASE
          WHEN recovery.id IS NOT NULL OR event.transition_state = 'RECOVERED' THEN 'RECOVERED'
          WHEN event.next_id IS NULL AND json_extract(monitor.body, '$.enabled') = 1 THEN 'OPEN'
          ELSE 'INACTIVE'
        END AS inbox_state,
        (:admin = 1 OR json_extract(event.body, '$.team_id') IS NULL
          OR json_extract(event.body, '$.team_id') = :team) AS can_triage
      FROM transitions event
      LEFT JOIN monitor_alert_events recovery ON recovery.org = event.org AND recovery.id = event.next_id
        AND event.transition_state = 'FIRING' AND json_extract(recovery.body, '$.state') = 'RECOVERED'
      LEFT JOIN monitors monitor ON monitor.org = event.org AND monitor.id = event.monitor_id
      WHERE event.transition_state = 'FIRING' OR event.previous_state IS NOT 'FIRING'
      UNION ALL
      SELECT id, body, fired_at, NULL, 'HISTORY', 0 FROM monitor_alert_events
      WHERE org = :org AND fired_at >= :cutoff AND (:monitor IS NULL OR monitor_id = :monitor)
        AND legacy_event_id IS NOT NULL AND :view = 'all'
    )
    SELECT body, recovery_body, inbox_state FROM inbox
    WHERE (:filterTeam IS NULL OR json_extract(body, '$.team_id') = :filterTeam)
      AND CASE :view
        WHEN 'open' THEN inbox_state = 'OPEN'
        WHEN 'unacknowledged' THEN inbox_state = 'OPEN' AND can_triage
          AND json_extract(body, '$.triage.acknowledgment') IS NULL
        WHEN 'assigned' THEN inbox_state = 'OPEN' AND can_triage
          AND json_extract(body, '$.triage.assignee.id') = :user
        WHEN 'delivery-failed' THEN json_extract(body, '$.notification.status') = 'FAILED'
          OR json_extract(recovery_body, '$.notification.status') = 'FAILED'
        ELSE 1
      END
    ORDER BY inbox_state = 'OPEN' DESC,
      (inbox_state = 'OPEN' AND can_triage AND json_extract(body, '$.triage.acknowledgment') IS NULL) DESC,
      latest_at DESC, id DESC
    LIMIT :limit OFFSET :offset
  `).all({
    org: scope.tenantSlug, cutoff, monitor: query.monitor_id ?? null, filterTeam: query.team_id ?? null,
    admin: scope.role === 'admin' ? 1 : 0, team: scope.teamId ?? null, user: scope.sub ?? null,
    view: query.view ?? 'open', limit: limit + 1, offset,
  });
  const items = rows.slice(0, limit).map(row => {
    const alert = decodeAlert(String(row.body));
    const recovery = row.recovery_body ? JSON.parse(String(row.recovery_body)) as StoredAlertEvent : undefined;
    return { ...alert, inbox_state: row.inbox_state as InboxState,
      ...(recovery && { recovery: { id: recovery.id, fired_at: recovery.fired_at, notification: recovery.notification } }) };
  });
  return { items, limit, offset, next_offset: rows.length > limit ? offset + limit : null };
}
