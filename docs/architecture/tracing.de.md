# Tracing

[Architekturübersicht](README.de.md) · [English](tracing.md)

## Span-Erzeugung und Export

```mermaid
flowchart LR
    Auto["Automatische NodeSDK-Instrumentierung"] --> End["Beendeter Span"]
    Mon["MonitoringTelemetry monitor.evaluate"] --> End
    End --> Scope["TenantSpanContextProcessor.onEnd"]
    Scope --> Batch["BatchSpanProcessor"]
    Batch --> Exporter["TenantSpanExporter und OTLPTraceExporter"]
    Exporter -->|"OTLP HTTP JSON /v1/traces :4318"| Internal["Collector traces"]
    Client["Trace-SDK des Kunden"] -->|"OTLP HTTP /api/ingest/v1/traces :3001"| Gateway["IngestionMiddleware"]
    Gateway -->|"OTLP HTTP /v1/traces :4319"| External["Collector traces/ingestion"]
    Internal -->|"ClickHouse-Exporter TCP :9000"| DB[("otel_traces")]
    External -->|"ClickHouse-Exporter TCP :9000"| DB
```

[tracing.ts](../../apps/backend/src/tracing.ts) startet den `NodeSDK` mit `getNodeAutoInstrumentations()` und konfiguriert einen `BatchSpanProcessor` ohne projektspezifische Queue-, Zeit- oder Sampling-Einstellungen. Die im Lockfile aufgelöste SDK-Version puffert standardmäßig 2.048 Spans, exportiert höchstens 512 je Batch und verwendet 5.000 ms planmäßige Verzögerung und 30.000 ms Export-Timeout. Das SDK liest Überschreibungen aus `OTEL_BSP_MAX_QUEUE_SIZE`, `OTEL_BSP_MAX_EXPORT_BATCH_SIZE`, `OTEL_BSP_SCHEDULE_DELAY` und `OTEL_BSP_EXPORT_TIMEOUT`. Der NodeSDK liest `OTEL_TRACES_SAMPLER`, sofern gesetzt, und verwendet sonst einen parentbasierten Sampler, der Root-Spans immer erfasst. Die Collector-Konfiguration enthält keinen Sampling-Prozessor. Siehe [Backend-Abhängigkeiten](../../apps/backend/package.json), [Lockfile](../../yarn.lock) und [Collector-Konfiguration](../../infra/charts/observability/templates/collector-config.yaml). [MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) erzeugt den aktiven Span `monitor.evaluate` mit Monitor-ID und Signaltyp, speichert den Tenant-Kontext und setzt bei Auswertungsfehlern ERROR. [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) unterdrückt Tracing bei ClickHouse-Aufrufen. Damit bleiben interne Lesezugriffe, Health-Pings und Schema-Wartung außerhalb dieses Instrumentierungspfads.

[TenantSpanContextProcessor](../../apps/backend/src/common/telemetry/tenant-traces.ts) bestimmt die Zuordnung am Ende des Spans. [tenant-context.ts](../../apps/backend/src/common/telemetry/tenant-context.ts) hält sie in einer `WeakMap` für das konkrete Span-Objekt und fällt auf den Request-Kontext zurück. Der JWT-Guard ordnet den aktiven Span ausdrücklich dem verifizierten Scope zu. Der Evaluator tut das für seinen eigenen Span. Anschließend dient die Organisation aus der Deployment-Resource als Fallback. Für das Team gelten in Reihenfolge Katalogzuordnung, erfasster Scope, Resource-Team und Leerstring. `TenantSpanExporter` kopiert den beendeten Span und führt die Zuordnung mit Span- und Resource-Attributen zusammen. Elternkontext, IDs, Zeitangaben, Status und Ereignisse bleiben erhalten. [Tests](../../apps/backend/src/common/telemetry/tenant-traces.test.ts) prüfen die Zuordnung bei gleicher Trace-ID für verschiedene Spans.

`OTLPTraceExporter` sendet den Batch an `OTEL_EXPORTER_OTLP_ENDPOINT` plus `/v1/traces`, bei gesetztem Token mit Bearer-Header. Externe Spans behalten ihre Trace-Struktur und laufen durch die [Ingestion](ingestion.de.md). Der Collector setzt die Kundenzuordnung auf Resource-Ebene und bündelt beide Pfade für Inserts in `otel_traces`. Siehe [Pipeline-Einstellungen](telemetry-pipeline.de.md) und [Speicherschema](clickhouse.de.md).

## Trace-Listen, Detail und Korrelation

| API                                                            | Abfrage und Darstellung                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/traces`                                              | `getTraces` schränkt die Zeilen nach Tenant und Filtern ein und aggregiert dann nach `TraceId`. Es bevorzugt einen Span ohne Eltern-ID und wählt dann den frühesten Zeitstempel. Service- und Textfilter prüfen die gruppierten Spans. ERROR hat Vorrang vor OK und UNSET. Die Dauer reicht vom frühesten Beginn bis zum spätesten Ende der ausgewählten Zeilen und wird in Nanosekunden angegeben. |
| `GET /api/traces/detail?traceId=…`, `GET /api/traces/:traceId` | Beide rufen `getTraceById` auf, suchen die ID im Tenant-Scope und liefern bis zu 500 nach Zeitstempel sortierte Spans. Die Abfrage berücksichtigt das Environment und die globalen Filter. Das Detail kann ohne Zeitfenster der Liste direkt über die ID geladen werden.                                                                                                                            |
| `GET /api/services/:service/metrics`                           | Die Abfrage ermittelt im erforderlichen Zeitfenster Anzahl, Mittelwert, p50, p95, p99 und Fehlerzahl aus Spans ohne Parent-ID oder mit Span-Kind Server. Diese Service-Kennzahlen stammen aus Traces.                                                                                                                                                                                               |

Die Endpunkte und Aggregationen sind in [TracesController](../../apps/backend/src/modules/telemetry/controllers/traces.controller.ts), [ServicesController](../../apps/backend/src/modules/telemetry/controllers/services.controller.ts) und [ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) implementiert.

Der [Traces Explorer](../../apps/frontend/src/features/traces/traces-page.tsx) listet die Übersichten. Die [Trace-Detailansicht](../../apps/frontend/src/features/traces/components/trace-detail-sheet.tsx) baut aus `ParentSpanId`, Zeitstempel und Dauer einen Wasserfall und zeigt ausgewählte Span-Attribute. Filter und Detaillimit können Spans und ihre Eltern ausblenden. Die [Korrelationszelle in der Logs-Tabelle](../../apps/frontend/src/features/logs/components/logs-components.tsx) öffnet bei gültiger `TraceId` dieselbe Ansicht im aktuellen Untersuchungsscope. Beide Signale speichern Trace- und Span-IDs. Der Browser fragt das Detail per ID ab und die API wendet den Tenant-Scope erneut an. Der Metrics Explorer bietet keinen Trace-Drilldown über Exemplars.
