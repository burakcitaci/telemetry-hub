import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { QueryError } from '@/shared/components/view-skeleton';
import { api, unwrap } from '@/shared/api/client';
import { alertExplorerLink, type AlertSignal } from '../alert-inbox';

type EvidenceScope = { team_id?: string; service?: string; env?: string };
type Measurement = { value: number | null; unit?: string; estimated?: boolean };
type Evidence = EvidenceScope & Measurement & {
  monitor_name: string;
  signal_type: AlertSignal;
  state: 'FIRING' | 'RECOVERED';
  comparator: string;
  threshold: number;
  from: string;
  to: string;
  rule: (EvidenceScope & { query: string; aggregation: string; field?: string; metric_name?: string; ignored_keys?: string[] }) | null;
};

const comparators: Record<string, string> = { GT: '>', GTE: '≥', LT: '<', LTE: '≤' };
const explorerLabels = { LOG: 'nav.logs', METRIC: 'nav.metrics', TRACE: 'nav.traces' } as const;

export function AlertEvidenceSheet({ id, base, onClose, onFocusFallback }: {
  id: string; base: string; onClose: () => void; onFocusFallback: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [evidence, setEvidence] = useState<Evidence>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [checking, setChecking] = useState(false);
  const [recheckFailed, setRecheckFailed] = useState(false);
  const [result, setResult] = useState<Measurement>();
  const recheck = useRef<AbortController | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const endpoint = '/alerts/' + encodeURIComponent(id);

  useEffect(() => {
    const request = new AbortController();
    setFailed(false);
    api.get(endpoint + '/evidence', { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setEvidence(unwrap(data)); })
      .catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => { request.abort(); recheck.current?.abort(); };
  }, [endpoint, revision]);

  async function checkAgain() {
    if (recheck.current) return;
    const request = new AbortController();
    recheck.current = request;
    setChecking(true);
    setRecheckFailed(false);
    setResult(undefined);
    try {
      const { data } = await api.get(endpoint + '/recheck', { signal: request.signal });
      if (!request.signal.aborted) setResult(unwrap(data));
    } catch {
      if (!request.signal.aborted) setRecheckFailed(true);
    } finally {
      recheck.current = null;
      if (!request.signal.aborted) setChecking(false);
    }
  }

  const format = (entry: Measurement) => entry.value === null ? t('alerts.noData') :
    (entry.estimated ? '≈ ' : '') + new Intl.NumberFormat(i18n.language, { maximumSignificantDigits: 17 }).format(entry.value)
    + (entry.unit ? ' ' + entry.unit : '');

  const rule = evidence?.rule;
  const scope = rule ?? evidence;
  return <Sheet open onOpenChange={open => { if (!open) onClose(); }}>
    <SheetContent aria-describedby={undefined} className="w-full overflow-y-auto sm:max-w-lg"
      onOpenAutoFocus={() => { opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        if (opener.current?.isConnected && opener.current !== document.body) opener.current.focus();
        else onFocusFallback();
      }}>
      <SheetTitle>{evidence?.monitor_name ?? t('alerts.evidence')}</SheetTitle>
      {evidence && <SheetDescription className="mt-1">
        {t('alerts.window', { from: new Date(evidence.from).toLocaleString(i18n.language),
          to: new Date(evidence.to).toLocaleString(i18n.language) })}
      </SheetDescription>}
      {failed && <div className="mt-4"><QueryError title={t('alerts.evidenceFailed')}
        message={t('alerts.loadRetry')} onRetry={() => setRevision(value => value + 1)} /></div>}
      {!evidence && !failed && <p className="mt-4 text-sm text-muted-foreground" role="status">{t('alerts.evidenceLoading')}</p>}
      {evidence && scope && <div className="mt-5 space-y-4">
        <dl className="grid grid-cols-2 gap-3 rounded-md border p-4 text-sm">
          <div><dt className="text-muted-foreground">{t('alerts.observed')}</dt><dd className="font-medium tabular-nums">{format(evidence)}</dd></div>
          <div><dt className="text-muted-foreground">{t('alerts.threshold')}</dt><dd className="font-medium tabular-nums">
            {comparators[evidence.comparator] ?? evidence.comparator} {evidence.threshold}
          </dd></div>
          <div className="col-span-2"><dt className="text-muted-foreground">{t('alerts.scope')}</dt>
            <dd className="break-words">{[scope.team_id, scope.service, scope.env].filter(Boolean).join(' · ') || t('alerts.organizationScope')}</dd></div>
        </dl>
        {rule ? <section className="space-y-2 text-sm" aria-label={t('alerts.evaluatedRule')}>
          <h3 className="font-medium">{t('alerts.evaluatedRule')}</h3>
          <p className="break-words text-muted-foreground">{[evidence.signal_type, rule.aggregation, rule.metric_name, rule.field].filter(Boolean).join(' · ')}</p>
          <pre className="whitespace-pre-wrap break-words rounded-md bg-muted p-3 text-xs">{rule.query || t('alerts.noRuleFilter')}</pre>
          {!!rule.ignored_keys?.length && <p className="break-words text-muted-foreground">
            {t('alerts.ignoredKeys', { keys: rule.ignored_keys.join(', ') })}
          </p>}
        </section> : <p className="text-sm text-muted-foreground">{t('alerts.noSnapshot')}</p>}
        <div className="flex flex-wrap gap-2">
          {rule && <Button onClick={() => void checkAgain()} disabled={checking}>{t(checking ? 'alerts.rechecking' : 'alerts.recheck')}</Button>}
          <Button asChild variant="outline"><Link to={alertExplorerLink(base, evidence.signal_type, evidence.from, evidence.to, scope)}>
            {t('alerts.openExplorer', { name: t(explorerLabels[evidence.signal_type]) })}
          </Link></Button>
        </div>
        {result && <p role="status" className="text-sm">{t('alerts.recheckResult', { value: format(result) })}</p>}
        {recheckFailed && <p role="alert" className="text-sm text-destructive">{t('alerts.recheckFailed')}</p>}
      </div>}
    </SheetContent>
  </Sheet>;
}
