# Speicherung in ClickHouse

[Architekturübersicht](README.de.md) · [English](clickhouse.md)

## Schema-Verantwortung

Der [ClickHouse-Exporter des Collectors](../../infra/charts/observability/templates/collector-config.yaml) erstellt das Telemetrie-Basisschema (`create_schema: true`) und sendet Inserts über natives TCP `9000`. Ziel ist `default` mit `otel_logs`, `otel_traces` und dem Präfix `otel_metrics`. ClickHouse führt DDL und Inserts aus und speichert die entstandenen Datenparts. SDK und Ingestion-Gateway senden OTLP. SQLite ist der separate Plattformspeicher für Identitäten, Konfiguration und Monitor-Betrieb.

[ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) verbindet sich per HTTP, üblicherweise mit `clickhouse:8123`. Die Konfiguration verwendet `CLICKHOUSE_HOST`, `CLICKHOUSE_PORT`, `CLICKHOUSE_DATABASE`, `CLICKHOUSE_USERNAME`, `CLICKHOUSE_PASSWORD` und `CLICKHOUSE_TIMEOUT`. Die Vorgaben sind `clickhouse`, `8123`, `default`, `default`, leeres Passwort und 30.000 ms. Eine Änderung nur an der Backend-Datenbank lässt das Exportziel des Collectors unverändert. Siehe [clickhouse.config.ts](../../apps/backend/src/config/clickhouse.config.ts) und [URL-Konstruktion](../../apps/backend/src/modules/telemetry/services/clickhouse-url.ts).

Beim Start prüft der Service die Tabellen für Logs und Traces und meldet fehlende Tabellen oder Verbindungsfehler als Warnung. Die erste Tenant-Abfrage benötigt die fünf Pflicht-Tabellen für Logs, Traces, Gauge, Sum und Histogramm. Sie prüft außerdem auf Exponential Histogram und Summary und führt für vorhandene Zieltabellen folgende Klauseln per `ALTER TABLE` aus:

```sql
ADD COLUMN IF NOT EXISTS org_slug String MATERIALIZED ResourceAttributes['org.slug'],
ADD COLUMN IF NOT EXISTS team_id String MATERIALIZED ResourceAttributes['team.id']
```

Der Prozess teilt eine laufende Schema-Promise. Bei Fehlern wird sie zurückgesetzt und die nächste Abfrage kann es erneut versuchen. Nach erfolgreicher Initialisierung bleibt sie bis zum Neustart im Cache. Später erstellte oder ersetzte Tabellen können einen separaten Schema-Abgleich oder einen Backend-Neustart erfordern. Die Anwendung ergänzt diese zwei materialisierten Spalten, der Collector stellt die Basistabellen bereit. Abfragen sind damit auf beide Komponenten angewiesen. `IF NOT EXISTS` repariert vorhandene abweichende Definitionen nicht. Siehe [Schema-Verantwortung und Wiederherstellung](../operations.md#task-ops-4--schema-ownership-backup-and-restore).

## Tabellen und Datentypen im Deployment

Das [Chart](../../infra/charts/observability/values.yaml) verwendet Collector Contrib `0.153.0` und ClickHouse `26.3.17.56`. Die Basis-DDL stammt aus dem Exporter-Image. Die folgenden Typen wurden über `system.columns` und `system.tables` im lokalen Kind-Deployment dieser Versionen geprüft. [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) und [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) definieren die von der Anwendung gelesenen Spalten. Nach einem Upgrade oder einer Volume-Wiederherstellung ist die laufende Instanz maßgeblich.

| Tabelle in `default`                 | Datenspalten                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `otel_logs`                          | `Timestamp DateTime64(9)`; `TraceId`, `SpanId`, `Body`, `EventName`, `ScopeName` vom Typ `String`; `TraceFlags`, `SeverityNumber` vom Typ `UInt8`; `SeverityText`, `ServiceName`, `ResourceSchemaUrl`, `ScopeSchemaUrl`, `ScopeVersion` vom Typ `LowCardinality(String)`; `ResourceAttributes`, `ScopeAttributes`, `LogAttributes` vom Typ Attribut-Maps.    |
| `otel_traces`                        | `Timestamp DateTime64(9)`; `TraceId`, `SpanId`, `ParentSpanId`, `TraceState`, `StatusMessage` vom Typ `String`; `Duration UInt64` in ns; `SpanName`, `SpanKind`, `ServiceName`, `ScopeName`, `ScopeVersion`, `StatusCode` vom Typ `LowCardinality(String)`; `ResourceAttributes`, `SpanAttributes` als Maps; verschachtelte `Events.*` und `Links.*` Arrays. |
| `otel_metrics_gauge`                 | Gemeinsame Metrikspalten plus `Value Float64` und Exemplars.                                                                                                                                                                                                                                                                                                 |
| `otel_metrics_sum`                   | Gemeinsame Metrikspalten plus `Value Float64`, `AggregationTemporality Int32`, `IsMonotonic Bool` und Exemplars.                                                                                                                                                                                                                                             |
| `otel_metrics_histogram`             | Gemeinsame Metrikspalten plus `Count UInt64`, `Sum`, `Min`, `Max` vom Typ `Float64`, `BucketCounts Array(UInt64)`, `ExplicitBounds Array(Float64)`, `AggregationTemporality Int32` und Exemplars.                                                                                                                                                            |
| `otel_metrics_exponential_histogram` | Gemeinsame Metrikspalten plus `Count`, `ZeroCount` vom Typ `UInt64`, `Sum`, `Min`, `Max` vom Typ `Float64`, `Scale`, `PositiveOffset`, `NegativeOffset`, `AggregationTemporality` vom Typ `Int32`, positive und negative Bucket Arrays of `UInt64` und Exemplars.                                                                                            |
| `otel_metrics_summary`               | Gemeinsame Metrikspalten plus `Count UInt64`, `Sum Float64` und verschachtelte `ValueAtQuantiles.Quantile` / `ValueAtQuantiles.Value` Arrays of `Float64`.                                                                                                                                                                                                   |

Die Attribut-Maps verwenden `Map(LowCardinality(String), String)`. `ResourceAttributes` enthält Produzenten-Metadaten wie `service.name` und `deployment.environment.name` sowie auf dem Ingestion-Pfad die vertrauenswürdigen Werte für `org.slug` und `team.id`. In `LogAttributes` liegen Eintragsdaten wie `context`, `url` und `stack_trace`. `SpanAttributes` beschreibt einzelne Spans, `Attributes` bei Metriken einzelne Datenpunkte. Scope-Spalten beschreiben den Instrumentation Scope. Tenantähnliche Schlüssel in Signal-Maps gehen nicht in die materialisierten Zuordnungsspalten ein.

Gemeinsame Metrikspalten sind `StartTimeUnix` und `TimeUnix` (`DateTime64(9)`), `ServiceName` (`LowCardinality(String)`), `MetricName`, `MetricDescription`, `MetricUnit`, `ResourceSchemaUrl`, `ScopeName`, `ScopeVersion`, `ScopeSchemaUrl` (`String`), `ResourceAttributes`, `ScopeAttributes`, `Attributes` (Maps) und `Flags`, `ScopeDroppedAttrCount` (`UInt32`). Soweit vorhanden, enthält `Exemplars.*` Arrays für gefilterte Attribut-Maps, Zeitstempel, Werte sowie Span- und Trace-IDs.

Die beobachtete Tabelle `otel_logs` enthält zusätzlich vom Exporter materialisierte Spalten für `deployment.environment.name` und ausgewählte Kubernetes-Resource-Schlüssel. Der Exporter erzeugt die Hilfstabelle `otel_traces_trace_id_ts` mit `TraceId String` und `Start`/`End DateTime`. Die Materialized View `otel_traces_trace_id_ts_mv` befüllt sie. Die aktuelle Trace-Detail-API fragt `otel_traces` direkt ab. Die beobachteten Datentabellen verwenden MergeTree und tägliche Partitionen über `Timestamp` bzw. `TimeUnix`. Die Hilfstabelle partitioniert über `Start`.

## Aufbewahrung, Batches und Ausfälle

- **Aufbewahrung.** Der Exporter konfiguriert `ttl: 168h`. Die beobachteten MergeTree-Signaltabellen verwenden sieben Tage ab `Timestamp` für Logs und Traces und ab `TimeUnix` für Metriken. Die Hilfstabelle verwendet `Start`. Die TTL-Bereinigung läuft asynchron. Zeitfilter der Anwendung, SQLite-Alert-Aufbewahrung und Backup-Strategie sind davon unabhängig. Vorhandene DDL kann von der aktuellen Konfiguration abweichen.
- **Exportpuffer.** Der Collector-Batch nutzt 10 s Timeout und 512 als Sendegrenze. Der Exporter hat 30 s Schreib- und 10 s Verbindungs-Timeout. Die Sendequeue ist aktiviert, mit Größe 5.000 und 10 Consumern. Eine Storage-Erweiterung ist nicht konfiguriert. Wiederholungen starten bei 5 s, mit maximal 30 s Intervall und 300 s Gesamtzeit.
- **Verfügbarkeit.** Kurze ClickHouse-Ausfälle können innerhalb der Puffer- und Retry-Grenzen abgefangen werden. Queue-Überlauf, ausgeschöpfte Fristen, dauerhafte Schema- oder Berechtigungsfehler und Prozessneustarts können Telemetrie verlieren. Eine OTLP-Bestätigung kann der Abfragbarkeit vorausgehen. ClickHouse-PVCs und Compose-Volumes schützen bereits gespeicherte Daten bei üblichen Neustarts, solange die Volumes erhalten bleiben. Siehe [Chart-Deployment](../../infra/charts/observability/templates/clickhouse-deployment.yaml), [Compose](../../compose.yaml) und [Backup und Wiederherstellung](../operations.md#task-ops-4--schema-ownership-backup-and-restore).
- **Leseverhalten.** Readiness prüft ClickHouse per Ping. Fehlende Tabellen können Tenant-Abfragen weiterhin blockieren. Ressourcenlimits können Anfragen unter Last abbrechen. Log- und Trace-Listen erlauben 200.000 gelesene Zeilen, 64 MiB gelesene Daten, 500 Ergebniszeilen, 8 MiB Ergebnisdaten, 10 s Ausführungszeit und 256 MiB Query-Speicher. Überschreitungen führen zu einem Fehler. Andere Lesezugriffe können abweichende Limits verwenden. Siehe [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts).

## SQL-Beispiele für Leseabfragen

Die Platzhalter werden über einen ClickHouse-Client gebunden. Die Beispiele zeigen Prädikate und zentrale Spalten. Die API bezieht `tenant` aus der Sitzung und kann zusätzliche Filter ergänzen, etwa die Team-Auswahl über den Service-Katalog. Direkte Datenbankabfragen unterliegen den eigenen Zugriffsrechten des Operators.

```sql
SELECT Timestamp, ServiceName, SeverityText, TraceId, Body
FROM default.otel_logs
WHERE org_slug = {tenant:String}
  AND team_id = {team:String}
  AND Timestamp >= now() - INTERVAL 1 HOUR
ORDER BY Timestamp DESC
LIMIT 100;

SELECT TraceId, SpanId, ParentSpanId, SpanName, Duration
FROM default.otel_traces
WHERE org_slug = {tenant:String} AND TraceId = {traceId:String}
ORDER BY Timestamp
LIMIT 500;

SELECT TimeUnix, Value, Attributes
FROM default.otel_metrics_gauge
WHERE org_slug = {tenant:String}
  AND ServiceName = {service:String}
  AND MetricName = {metric:String}
ORDER BY TimeUnix DESC
LIMIT 100;
```

Logs und Traces lassen sich über gespeicherte `TraceId` und `SpanId` korrelieren. Das UI fragt Traces über ihre ID im aktuellen Scope ab. Metriken können Organisation, Team, Service, Umgebung und Zeitdimension teilen. Gespeicherte Exemplars bilden im Metrics Explorer keinen signalübergreifenden Join. Siehe [Multi-Tenancy](multi-tenancy.de.md), [Tracing](tracing.de.md) und [Metriken](metrics.de.md).
