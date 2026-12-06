# Logging

[Architekturübersicht](README.de.md) · [English](logging.md)

## Interne Log-Erzeugung und Export

```mermaid
flowchart LR
    Nest["NestJS und LoggerMiddleware / LoggingInterceptor"] --> CLS["CentralLoggerService"]
    CLS -->|"logs.getLogger und emit"| LP["Globaler LoggerProvider"]
    Mon["MonitoringTelemetry"] -->|"logs.getLogger monitoring und emit"| LP
    LP --> TCP["TenantLogContextProcessor"]
    TCP -->|"Zuordnung bei emit erfassen"| Batch["BatchLogRecordProcessor"]
    Batch --> Tenant["TenantLogExporter"]
    Tenant --> OTLP["OTLPLogExporter"]
    OTLP -->|"HTTP JSON POST /v1/logs :4318 + Bearer"| Col["Collector-Pipeline logs"]
    Col -->|"Natives TCP :9000"| DB[("default.otel_logs")]
```

[main.ts](../../apps/backend/src/main.ts) importiert [tracing.ts](../../apps/backend/src/tracing.ts) vor der NestJS-Initialisierung und registriert den [CentralLoggerService](../../apps/backend/src/common/logger/central-logger.service.ts) über `app.useLogger`. [LoggerMiddleware](../../apps/backend/src/common/middleware/logger.middleware.ts) erzeugt lokalen Request-Zustand und schreibt bei Abschluss der Response einen INFO-Eintrag mit Methode, Pfad, Status und IP. [LoggingInterceptor](../../apps/backend/src/common/interceptors/logging.interceptor.ts) erzeugt DEBUG-Einträge bei Eingang und erfolgreichem Abschluss sowie ERROR-Einträge mit Fehlermeldung und Stack im Fehlerfall. Diese Pfade speichern URLs und IPs als Attribute. `MonitoringTelemetry` kann direkt mit dem Instrumentation Scope `monitoring` schreiben. Siehe [Monitor-Telemetrie](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts).

`CentralLoggerService` ermittelt den globalen OTel-Logger bei Bedarf. Der Name des Instrumentation Scope kommt aus `OTEL_SERVICE_NAME` oder lautet `backend-service`. Der Service ruft `emit` mit Severity-Nummer und -Text, formatiertem Body und Attributen auf. Strings bleiben erhalten, ein `Error` liefert seine Meldung und andere Werte laufen durch `JSON.stringify`. `logWithAttributes` ergänzt freie Attribute, `error` setzt `stack_trace` und `verbose` nutzt Severity `DEBUG2` und das Attribut `level: verbose`. Das SDK erzeugt den LogRecord und überträgt einen aktiven Span-Kontext. Synchrone Fehler beim Schreiben meldet der Service mit `console.error`. Konsolenausgaben durchlaufen den `emit`-Pfad des Service nicht. Siehe [CentralLoggerService](../../apps/backend/src/common/logger/central-logger.service.ts) und [SDK-Bootstrap](../../apps/backend/src/tracing.ts).

1. `tracing.ts` erzeugt einen eigenständigen `LoggerProvider` mit der gemeinsamen Resource und registriert ihn mit `logs.setGlobalLoggerProvider(loggerProvider)`. Der Logger erfasst zuerst den Kontext und bündelt danach die Records.
2. `TenantLogContextProcessor.onEmit` übernimmt die Organisation aus dem vertrauenswürdigen Request- oder Worker-Kontext und fällt auf `org.slug` der Resource zurück. Wenn eine Organisation vorhanden ist, stammt das Team aus der Service-Katalogzuweisung, dem Kontext, der Resource oder zuletzt einem Leerstring. Der Prozessor speichert die Zuordnung in einer `WeakMap` am Record und setzt die gleichen Log-Attribute. Ohne Organisation bleibt der Record unverändert.
3. `BatchLogRecordProcessor` puffert bis zu 2.000 Records im Arbeitsspeicher, exportiert höchstens 10 je Batch und verwendet 1.000 ms planmäßige Verzögerung und 10.000 ms Export-Timeout.
4. `TenantLogExporter` liest die Zuordnung am Record, führt sie mit der exportierten Resource zusammen und kopiert SDK-Felder wie Body, Zeitstempel, Severity, Span-Kontext, Attribute und Instrumentation Scope ausdrücklich. So bleiben Getter-Felder erhalten und die Zuordnung bleibt unabhängig vom Kontext zum Zeitpunkt des Exports.
5. Der darunterliegende `OTLPLogExporter` serialisiert HTTP-JSON und sendet es an den konfigurierten Endpoint mit `/v1/logs`. Mit gesetztem Token sendet er den Bearer-Header. Die interne Collector-Pipeline normalisiert das Environment, bündelt Daten und exportiert an ClickHouse sowie an die grundlegende Debug-Ausgabe. Der Exporter übermittelt die Inserts und ClickHouse speichert die Zeilen in `otel_logs`.

Quellen für Verarbeitung und Zustellung sind [tenant-logs.ts](../../apps/backend/src/common/telemetry/tenant-logs.ts), [tenant-context.ts](../../apps/backend/src/common/telemetry/tenant-context.ts), [tracing.ts](../../apps/backend/src/tracing.ts) und die [Collector-Konfiguration](../../infra/charts/observability/templates/collector-config.yaml). `tracing.ts` setzt folgende Batch-Werte:

```ts
      maxExportBatchSize: 10,
      maxQueueSize: 2000,
      exportTimeoutMillis: 10000,
      scheduledDelayMillis: 1000,
```

Nest aktiviert Shutdown-Hooks. `CentralLoggerService.onApplicationShutdown` ruft das zwischengespeicherte `shutdownTelemetry()` auf. Es beendet den NodeSDK und leert und beendet separat den eigenständigen LoggerProvider. Das greift beim geordneten Herunterfahren. Ein sofortiger Prozessabbruch oder ein fehlgeschlagener Flush kann gepufferte Records verlieren.

## Kunden-Logs

Kunden-SDKs senden OTLP-Log-Payloads mit einem API-Key an `/api/ingest/v1/logs`. Sie verwenden eigene Logger und Provider. Das Gateway leitet die Payload an `4319` weiter. Der Collector setzt die Zuordnung aus geprüften Headern. `logs/ingestion` nutzt denselben ClickHouse-Exporter und dieselbe Tabelle wie interne Logs. Body und Log-Attribute bleiben Daten des Produzenten, auch bei tenantähnlichen Signalattributen. Die Zeilenzuordnung stammt aus der Resource-Map. Siehe [Ingestion](ingestion.de.md) und [Collector-Konfiguration](../../infra/charts/observability/templates/collector-config.yaml).

## Abfrage und Darstellung

[LogsController](../../apps/backend/src/modules/telemetry/controllers/logs.controller.ts) bietet authentifizierten Browser-Sitzungen `GET /api/logs` an. [ClickhouseService.getLogs](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) kombiniert Organisationsisolation mit optionalen Team-, Service-, Environment-, Severity-, Text- und Zeitfiltern. Der Suchtext wird mit Body, Service, Severity-Text und Trace-ID verglichen. Die Abfrage sortiert absteigend nach Zeitstempel mit weiteren Sortierspalten und begrenzt das Ergebnis über Limit und Offset. Standard sind 100, maximal 500 Zeilen. Die SQL-Projektion enthält Ereigniszeit, IDs, Schweregrad, Body sowie Resource-, Scope- und Log-Attribute. Siehe [ClickHouse-Spalten und SQL](clickhouse.de.md).

[Logs-API-Client](../../apps/frontend/src/features/logs/api.ts) und [Explorer-Hook](../../apps/frontend/src/features/logs/hooks/use-logs.tsx) laden die Zeilen. Die [Logs-Tabelle](../../apps/frontend/src/features/logs/components/logs-components.tsx) öffnet bei einer gültigen, von null verschiedenen 32-stelligen hexadezimalen `TraceId` das Trace-Detail. Die [Detailansicht](../../apps/frontend/src/features/logs/components/log-detail-sheet.tsx) zeigt Log-Body, Korrelations-IDs und Attributgruppen. Der Trace-Link kann leer bleiben, wenn Spans durch Sampling entfallen sind, die TTL überschritten haben oder außerhalb des aktiven Filters liegen.
