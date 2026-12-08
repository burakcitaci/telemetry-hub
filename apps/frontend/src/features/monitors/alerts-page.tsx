import { Link, useSearchParams } from 'react-router-dom';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FeatureHeader } from '@/shared/components/feature-header';
import { PageLayout } from '@/shared/components/page-layout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { ALERT_VIEWS, alertView } from './alert-inbox';
import { AlertEvidenceSheet } from './components/alert-evidence-sheet';
import { AlertHistory } from './components/alert-history';

export default function AlertsPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { session } = useAuth();
  const filterGroup = useRef<HTMLDivElement>(null);
  const team = params.get('team') ?? undefined;
  const monitor = params.get('monitor') ?? undefined;
  const alert = params.get('alert');
  const view = alertView(params);
  const base = '/org/' + session?.tenantSlug;
  const withoutTeam = new URLSearchParams(params);
  withoutTeam.delete('team');

  return (
    <PageLayout>
      <FeatureHeader title={t('nav.alerts')} description={team ? <>
        {t('alerts.team', { team })} · <Link to={{ search: withoutTeam.toString() }} className="underline">{t('alerts.allTeams')}</Link>
      </> : undefined} />
      <div ref={filterGroup} className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t('alerts.filters')}>
        {ALERT_VIEWS.map(option => <Button key={option} type="button" size="sm"
          variant={view === option ? 'secondary' : 'outline'} aria-pressed={view === option}
          onClick={() => setParams(current => {
            const next = new URLSearchParams(current);
            next.set('view', option);
            return next;
          })}>{t('alerts.view.' + option)}</Button>)}
      </div>
      <div className="mt-3 rounded-md border px-4 pt-2">
        <AlertHistory key={JSON.stringify([team, monitor, view])} team={team} monitorId={monitor} view={view} />
      </div>
      {alert && <AlertEvidenceSheet key={alert} id={alert} base={base}
        onClose={() => {
          setParams(current => {
            const next = new URLSearchParams(current);
            next.delete('alert');
            return next;
          }, { replace: true });
        }}
        onFocusFallback={() => filterGroup.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus()} />}
    </PageLayout>
  );
}
