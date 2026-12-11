# Telemetrie-Pipeline

[Architekturübersicht](README.de.md) · [English](telemetry-pipeline.md)

## Quellen und Transport

Alle drei Signale laufen im Collector zusammen und nutzen dessen ClickHouse-Exporter. Das Backend erzeugt mit dem Node-OpenTelemetry-SDK eigene Telemetrie und leitet Kunden-OTLP über das [Ingestion-Gateway](ingestion.de.md) weiter. Die Query-API bildet einen eigenen Lesepfad.

| Verbindung                                 | Protokoll und Route                                                                                | Herkunft der Zuordnung                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Kunden-SDK → Gateway                       | OTLP/HTTP mit JSON oder Protobuf, `POST /api/ingest/v1/{logs,traces,metrics}`, Backend-Port `3001` | `X-API-Key` bestimmt Organisation, Team und optional Umgebung                          |
| Gateway → Collector                        | OTLP/HTTP mit akzeptiertem Medientyp, `POST /v1/{logs,traces,metrics}` auf `4319`                  | Internes Bearer-Token und vom Gateway erzeugte Metadaten                               |
| Backend-SDK → Collector                    | OTLP/HTTP JSON, `POST /v1/{logs,traces,metrics}`, standardmäßig auf `4318`                         | Internes Bearer-Token und Ressourcenzuordnung durch den Produzenten                    |
| Vertrauenswürdiger gRPC-Sender → Collector | OTLP/gRPC auf `4317`                                                                               | Derselbe interne Bearer-Authenticator. Das Backend-SDK nutzt HTTP.                     |
| Collector → ClickHouse                     | Natives TCP `9000`, Datenbank `default`                                                            | Exporter erstellt das Basisschema und sendet Inserts                                   |
| Query-API → ClickHouse                     | Standardmäßig HTTP `8123`                                                                          | API leitet Tenant-Filter aus der Sitzung ab, fragt Daten ab und ergänzt Tenant-Spalten |

Der [SDK-Bootstrap](../../apps/backend/src/tracing.ts) erzeugt Signal-URLs aus `OTEL_EXPORTER_OTLP_ENDPOINT` mit Fallback auf `http://localhost:4318` und setzt bei vorhandenem `INGESTION_COLLECTOR_TOKEN` den Bearer-Header. Die Resource enthält `service.name` (`OTEL_SERVICE_NAME`, Vorgabe `backend-service`), `service.version` (`OTEL_SERVICE_VERSION`, Vorgabe `1.0.0`), `deployment.environment.name` (`DEPLOY_ENV`, Vorgabe `production`), `host.name` und [Tenant-Attribute des Deployments](multi-tenancy.de.md). [main.ts](../../apps/backend/src/main.ts) lädt das Modul vor dem NestJS-Anwendungsaufbau. SDK-Einstellungen müssen deshalb schon beim Laden des Moduls in der Umgebung stehen.

## Collector-Pipelines

Die [Helm-Konfiguration des Collectors](../../infra/charts/observability/templates/collector-config.yaml) definiert sechs Pipelines. Der [CI-Telemetrietest](../../scripts/telemetry-journey.mjs) verwendet dieselbe Collector-Konfiguration in einem isolierten Testcontainer.

| Pipelines                                                 | Receiver                                               | Prozessoren in Reihenfolge                                                 | Exporter                                 |
| --------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------- | ---------------------------------------- |
| `logs`, `traces`, `metrics`                               | `otlp` (gRPC 4317, HTTP 4318)                          | `memory_limiter` → `resource/environment` → `batch`                        | `clickhouse`, `debug` (Basis-Detailgrad) |
| `logs/ingestion`, `traces/ingestion`, `metrics/ingestion` | `otlp/ingestion` (HTTP 4319, `include_metadata: true`) | `memory_limiter` → `resource/environment` → `resource/ingestion` → `batch` | `clickhouse`                             |

1. `memory_limiter` prüft einmal pro Sekunde und verwendet ein Limit von 192 MiB mit einer Spitze von 48 MiB. Bei Speicherdruck kann er Daten ablehnen.
2. `resource/environment` übernimmt `deployment.environment` nach `deployment.environment.name`, wenn der aktuelle Schlüssel fehlt.
3. `resource/ingestion` ersetzt die vom Client gelieferte Ressourcenzuordnung durch Gateway-Metadaten und setzt die Key-gebundene Umgebung, sofern vorhanden. Er läuft vor dem Batching, solange die Request-Metadaten verfügbar sind.
4. `batch` nutzt einen Timeout von 10 Sekunden und `send_batch_size: 512`. Die Größe löst den Versand aus. Die Konfiguration setzt keine separate maximale Batchgröße.
5. Der ClickHouse-Exporter verbindet sich mit `tcp://clickhouse:9000?dial_timeout=10s` und führt Inserts aus. Queue und Retries sind unter [ClickHouse](clickhouse.de.md) beschrieben. Der Debug-Exporter ergänzt die interne Collector-Ausgabe.

## Zustellung und Sichtbarkeit

Das Gateway reicht Status und Body des Collectors durch. Eine erfolgreiche Antwort bestätigt die Annahme an dieser Grenze. Daten können dabei noch gepuffert sein. Die Anwendung speichert weder externe OTLP-Payloads noch Ingestion-Belege in SQLite. Der Collector kann fehlgeschlagene Schreibvorgänge im konfigurierten Zeitbudget wiederholen. SDK-Puffer, Collector-Batch und Exporter-Queue liegen im eingecheckten Setup im Arbeitsspeicher. Neustarts, Überlast, ausgeschöpfte Retries und dauerhafte Schreibfehler können Daten verlieren lassen, die ClickHouse noch nicht erreicht haben. Das Gateway führt einen Weiterleitungsversuch mit zehn Sekunden Frist durch. Die Anwendung garantiert keine Deduplizierung. Siehe [Gateway-Implementierung](../../apps/backend/src/modules/ingestion/ingestion.middleware.ts) und [Collector-Konfiguration](../../infra/charts/observability/templates/collector-config.yaml).

Die Seiten zu [Logs](logging.de.md), [Traces](tracing.de.md) und [Metriken](metrics.de.md) verfolgen die gespeicherten Daten bis ins Dashboard. Der Entwicklungsablauf in [telemetry-journey.mjs](../../scripts/telemetry-journey.mjs) prüft Gateway-Ingestion und anschließende Abfragen.
