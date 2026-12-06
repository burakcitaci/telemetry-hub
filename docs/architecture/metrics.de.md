# Metriken

[Architekturübersicht](README.de.md) · [English](metrics.md)

## Quellen und periodischer Export

```mermaid
flowchart LR
    Auto["NodeSDK-Instrumentierungen"] --> Meter["Globaler MeterProvider"]
    Mon["MonitoringTelemetry mit Histogrammen und Countern"] --> Meter
    Meter --> Reader["PeriodicExportingMetricReader"]
    Reader --> Partition["TenantMetricExporter / partitionTenantMetrics"]
    Partition -->|"HTTP JSON POST /v1/metrics :4318"| Internal["Collector metrics"]
    Customer["Messwerte eines Kunden"] -->|"OTLP HTTP /api/ingest/v1/metrics :3001"| Gateway["IngestionMiddleware"]
    Gateway -->|"OTLP HTTP /v1/metrics :4319"| External["Collector metrics/ingestion"]
    Internal -->|"ClickHouse-Exporter TCP :9000"| DB[("otel_metrics_*")]
    External -->|"ClickHouse-Exporter TCP :9000"| DB
    DB -->|"ClickHouse HTTP :8123"| Api["MetricsService / MetricsController"]
    Api -->|"GET /api/metrics und /api/metrics/detail"| UI["Metrics Explorer"]
```

[tracing.ts](../../apps/backend/src/tracing.ts) registriert den `PeriodicExportingMetricReader` beim MeterProvider des NodeSDK. Das Exportintervall beträgt 15.000 ms, die Frist des Readers 8.000 ms und der Transport-Timeout von `TenantMetricExporter` 10.000 ms. Der Exporter sendet HTTP-JSON an die OTLP-Basisadresse plus `/v1/metrics` und übergibt bei gesetztem Token den gemeinsamen Bearer-Header. `flushMetrics()` ruft `forceFlush()` am Reader auf. Der SDK-Shutdown läuft über den [Shutdown-Hook des Loggers](../../apps/backend/src/common/logger/central-logger.service.ts).

[MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) erstellt zwei Dauer-Histogramme in Sekunden (`monitoring.evaluation.duration` und `monitoring.cycle.duration`) sowie Counter für Auswertungen, Auswertungsfehler, Alerts und Benachrichtigungen. Je nach Instrument setzt es Dimensionen wie `signal_type`, `outcome`, `state` oder `status`. Die Instrumente übergeben aktuell keine ausdrückliche Tenant-Zuordnung je Datenpunkt. Ein aktiver Log- oder Span-Kontext während der Auswertung ordnet einem Metrikpunkt für sich genommen keinen Tenant zu.

[partitionTenantMetrics](../../apps/backend/src/common/telemetry/tenant-metrics.ts) gruppiert Punkte nach `org.slug` und `team.id`. Ein Punkt mit einer Organisation als String bestimmt seine Gruppe und verwendet als Team-Fallback den Leerstring. Andernfalls liefert die Deployment-Resource Organisation und Team. Die Gruppenzuordnung wird in die jeweilige Resource kopiert. Die ursprünglichen Punktattribute und Instrumentation Scopes bleiben erhalten. Der Exporter überträgt die Gruppen parallel und meldet den ersten gemeldeten Fehler oder bei durchgehendem Erfolg ein Erfolgsergebnis. Leere Exporte gelten als erfolgreich. Oberhalb des Readers gibt es keine weitere Anwendungsqueue.

Kunden-SDKs exportieren Messungen über das [OTLP-Gateway](ingestion.de.md). Der Collector setzt die Kunden-Zuordnung in der Resource vor dem Batching und nutzt für beide Pfade dieselbe Tabellenbasis. Gauge, Sum und explizites Histogramm sind für das Tenant-Schema erforderlich. Exponential Histogram und Summary können im Inventar auftauchen, wenn die Tabellen existieren. Das Explorer-Detail liest Gauge, Sum und explizite Histogramme. Siehe [Collector-Konfiguration](../../infra/charts/observability/templates/collector-config.yaml), [Schema](clickhouse.de.md) und [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts).

## Abfrage und Visualisierung

| API                                              | Verhalten                                                                                                                                                                                                                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/metrics`                               | Ermittelt kompatible Tabellen aus ClickHouse-Metadaten, sucht darin eindeutige Service-/Metrikpaare im Tenant-, Zeit- und Environment-Scope und paginiert anschließend die kombinierten Ergebnisse im Backend. Ein Tabellenfehler führt zu HTTP 503 mit Angaben zu den betroffenen Tabellen.         |
| `GET /api/metrics/detail?service=…&metric=…`     | Liest Gauge, Sum und Histogramm parallel mit einem Limit je Tabelle (Controller-Vorgabe 1.000). Normalisiert Resource- und Punkt-Maps, Werte und Histogramm-Buckets. Liefert eine zeitlich sortierte gemeinsame Liste mit Anzahl und Truncation-Flag. Ein Fehler einer Datenquelle liefert HTTP 503. |
| `GET /api/metrics/statistics?service=…&metric=…` | Berechnet Statistiken aus einer begrenzten Detailabfrage. Histogramm-Quantile nutzen gewichtete Bucket-Grenzen. Werte, die vom unbeschränkten Overflow-Bucket abhängen, und die Standardabweichung bei Overflow erhalten `null`. Die Verteilung wird als unvollständig markiert.                     |
| Weitere `/api/metrics`-Routen                    | Discovery, servicespezifische Available-, Scope- und Statistics-Routen sowie spezialisierte Abfragen für HTTP, GC, Speicher und Vergleiche. Filter und Typen hängen von der jeweiligen Abfrage ab.                                                                                                   |

Siehe [MetricsController](../../apps/backend/src/modules/telemetry/controllers/metrics.controller.ts), [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) und [Zeitfenster-Normalisierung](../../apps/backend/src/modules/telemetry/services/telemetry-time-window.ts). Im Speicher sind Punktattribute `Attributes` und die Herkunftsattribute `ResourceAttributes` getrennt. Das Detail-SQL erhält `AggregationTemporality` für Sum- und Histogramm-Zeilen und projiziert Gauge-Werte direkt.

Der [Metrics-Explorer-Hook](../../apps/frontend/src/features/metrics/hooks/use-metrics.tsx) lädt Katalog und ausgewählte Zeitreihe über Service- und Metriknamen. Er gruppiert über Facetten wie `host.name` und kann optional alle 30 Sekunden aktualisieren. Die [Wertauswahl](../../apps/frontend/src/features/metrics/model.ts) zeigt Gauge- und Sum-Werte und berechnet bei Histogramm-Punkten mit positiver Anzahl `sum / count`. Die [Diagrammansicht](../../apps/frontend/src/features/metrics/components/metrics-view.tsx) nutzt die Stichproben für Diagramme, Kennzahlen und eine Datentabelle. Dieser Pfad berechnet keine Counter-Raten und verwendet Exemplars nicht zur Trace-Navigation. [Service-Übersichten](tracing.de.md#trace-listen-detail-und-korrelation) leiten Request-Kennzahlen unabhängig davon aus Spans ab.
