import { useEffect, useState } from "react";
import {
  countHosts, countResources, metricValue, selectedHost, STATUS_LABELS,
  type InfrastructureHost, type InfrastructureSnapshot,
} from "./model";
import { cpuText, memoryText } from './resource-usage';
import { InfrastructureResources, InfrastructureStatus } from './resource-tables';
import { FeatureHeader } from '@/shared/components/feature-header';
import { PageLayout } from '@/shared/components/page-layout';

interface DashboardProps {
  snapshot: InfrastructureSnapshot;
  loading?: boolean;
  error?: string | null;
  updatedAt?: number | null;
}

export function InfrastructureDashboard({ snapshot, loading = false, error, updatedAt }: DashboardProps) {
  const host = selectedHost(snapshot.nodes, null);
  const history = useMetricHistory(host, snapshot.collectedAt);
  return <PageLayout className="infrastructure-dashboard" aria-label="Infrastructure monitoring" aria-busy={loading}>
    <DashboardHeader updatedAt={updatedAt} error={error} />
    <CountBar snapshot={snapshot} />
    {error && <p className="infra-notice" role="alert">{error} {updatedAt
      ? "Showing last successful snapshot — data is stale." : "No snapshot available."}</p>}
    <div className="infra-dashboard-grid">
      <div className="infra-core-view">
        <InfrastructureResources snapshot={snapshot} />
        <NodeOverview host={host} history={history} loading={loading} error={error} />
      </div>
      <HostMetrics host={host} metricsAvailable={snapshot.metricsAvailable} />
    </div>
  </PageLayout>;
}

function DashboardHeader({ updatedAt, error }: Pick<DashboardProps, "updatedAt" | "error">) {
  return (
    <FeatureHeader title="Infrastructure" description="Kubernetes cluster"
      actions={<span className="infra-freshness" role="status">
        <span className={error ? 'infra-indicator is-stale' : 'infra-indicator'} aria-hidden="true" />
        {error ? 'Stale' : updatedAt ? 'Polling' : 'Connecting'}
        {updatedAt && <time dateTime={new Date(updatedAt).toISOString()}> · {new Date(updatedAt).toLocaleTimeString()}</time>}
      </span>}
    />
  );
}

function CountBar({ snapshot }: Pick<DashboardProps, "snapshot">) {
  const status = countHosts(snapshot.nodes);
  const counts = countResources(snapshot);
  return <div className="infra-counts" aria-label="Infrastructure resource summary">
    {Object.entries(counts).map(([label, count]) => <div key={label}><strong>{count}</strong><span>{label}</span></div>)}
    {(["ok", "warning", "critical"] as const).map((state) => <div key={state}>
      <span className={`infra-status-dot status-${state}`} /><strong>{status[state]}</strong>
      <span>{STATUS_LABELS[state]} nodes</span></div>)}
  </div>;
}

function NodeOverview({ host, history, loading, error }: { host: InfrastructureHost | null;
  history: MetricHistory; loading: boolean; error?: string | null }) {
  return <section className="infra-card infra-node-overview" aria-label="Node overview">
    <div><span className="infra-eyebrow">NODE OVERVIEW</span><h2>{host?.hostname ?? "No node available"}</h2>
      {host && <InfrastructureStatus status={host.status} />}
      {!host && <p className="infra-muted">{loading ? "Loading Kubernetes nodes…" : error ? "Waiting for Kubernetes data." : "No Kubernetes nodes found."}</p>}
    </div>
    <Sparkline label="CPU" values={history.cpu} current={host?.metrics.cpu} />
    <Sparkline label="Memory" values={history.ram} current={host?.metrics.ram} />
  </section>;
}

interface MetricHistory { cpu: number[]; ram: number[] }
function useMetricHistory(host: InfrastructureHost | null, collectedAt: string): MetricHistory {
  const [history, setHistory] = useState<MetricHistory>({ cpu: [], ram: [] });
  useEffect(() => {
    if (!host || !collectedAt) return;
    setHistory((previous) => ({ cpu: appendMetric(previous.cpu, host.metrics.cpu),
      ram: appendMetric(previous.ram, host.metrics.ram) }));
  }, [host?.id, host?.metrics.cpu, host?.metrics.ram, collectedAt]);
  return history;
}

function appendMetric(values: number[], value: number | null) {
  return value == null ? values : [...values, value].slice(-20);
}

function Sparkline({ label, values, current }: { label: string; values: number[]; current?: number | null }) {
  const points = values.map((value, index) => `${index * 100 / Math.max(1, values.length - 1)},${30 - value * .3}`).join(" ");
  return <div className="infra-spark"><div><span>{label}</span><strong>{current == null ? "—" : `${current}%`}</strong></div>
    {values.length > 1 ? <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-label={`${label} recent usage`}>
      <polyline points={points} /></svg> : <span className="infra-spark-empty">Awaiting metric history</span>}
  </div>;
}

function HostMetrics({ host, metricsAvailable }: { host: InfrastructureHost | null; metricsAvailable: boolean }) {
  return <aside className="infra-card infra-details" aria-label="Selected host metrics"><div className="infra-details-sticky">
    <div className="infra-section-label"><span>HOST DETAILS</span>{host && <InfrastructureStatus status={host.status} />}</div>
    <h2>{host?.hostname ?? "No host selected"}</h2><p className="infra-host-id">{host?.id ?? "Host details appear here."}</p>
    {!metricsAvailable && host && <div className="infra-metrics-warning"><strong>Node metrics unavailable</strong>
      <span>CPU and memory require Kubernetes Metrics API.</span><a href="https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/" target="_blank" rel="noreferrer">Configure Metrics API ↗</a></div>}
    <MetricRow label="CPU" value={host?.metrics.cpu} /><MetricRow label="Memory" value={host?.metrics.ram} />
    {host?.capacity && <dl className="infra-node-facts">
      <div><dt>CPU used / capacity</dt><dd>{cpuText(host.usage?.cpuCores)} / {cpuText(host.capacity.cpuCores)}</dd></div>
      <div><dt>Memory used / capacity</dt><dd>{memoryText(host.usage?.memoryBytes)} / {memoryText(host.capacity.memoryBytes)}</dd></div>
      <div><dt>Allocatable CPU / memory</dt><dd>{cpuText(host.allocatable?.cpuCores)} / {memoryText(host.allocatable?.memoryBytes)}</dd></div>
      {host.usage?.observedAt && <div><dt>Metric sample</dt><dd>{new Date(host.usage.observedAt).toLocaleTimeString()} · {host.usage.window}</dd></div>}
      {host.info && <><div><dt>Operating system</dt><dd>{host.info.os} · {host.info.architecture}</dd></div>
        <div><dt>Kubelet</dt><dd>{host.info.kubelet}</dd></div><div><dt>Runtime</dt><dd>{host.info.runtime}</dd></div></>}
    </dl>}
    <MetricRow label="Disk" note="Not reported by Kubernetes Metrics API" />
    <MetricRow label="Network" note="Not provided by this endpoint" />
  </div></aside>;
}

function MetricRow({ label, value, note }: { label: string; value?: number | null; note?: string }) {
  const percent = value === undefined ? null : metricValue(value);
  return <div className="infra-metric"><div><span>{label}</span><strong title={percent === null ? "unobserved" : undefined}>
    {percent === null ? "—" : `${percent}%`}</strong></div>{percent === null
      ? <span className="infra-muted">{note ?? "unobserved"}</span>
      : <div className="infra-progress" role="progressbar" aria-label={`${label} usage`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span className={percent >= 95 ? "status-critical" : percent >= 80 ? "status-warning" : "status-ok"} style={{ width: `${percent}%` }} /></div>}
  </div>;
}
