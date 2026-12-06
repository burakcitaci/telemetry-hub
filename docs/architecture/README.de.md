# Architektur von Telemetry Hub

[English](README.md)

Beginne mit der [Plattformübersicht](overview.de.md) und verfolge dann ein Signal von der Quelle bis zum Dashboard. Die Quellcode-Links führen zur Implementierung und zu den maßgeblichen Deployment-Einstellungen.

| Thema                                           | Inhalt                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------- |
| [Plattformübersicht](overview.de.md)            | Komponentengrenzen, Kubernetes und Compose, Frontend und Query-API               |
| [Telemetrie-Pipeline](telemetry-pipeline.de.md) | Receiver, Collector-Prozessoren, Batching und Zustellung                         |
| [Logging](logging.de.md)                        | NestJS-Logger, Tenant-Zuordnung, OTLP-Export, ClickHouse und Logs Explorer       |
| [Tracing](tracing.de.md)                        | Span-Erzeugung und -Zuordnung, Trace-Aggregation, Wasserfall und Log-Korrelation |
| [Metriken](metrics.de.md)                       | Quellen, periodischer Export, Metriktypen, Abfragen und Visualisierung           |
| [ClickHouse](clickhouse.de.md)                  | Schema-Verantwortung, Aufbewahrung, SQL-Beispiele und Ausfallverhalten           |
| [Multi-Tenancy](multi-tenancy.de.md)            | Organisationsidentität, Teams, Telemetriekontext und Lesefilter                  |
| [Ingestion](ingestion.de.md)                    | Key-Lebenszyklus, OTLP-Gateway und vertrauenswürdige Metadaten                   |
| [Sicherheit](security.de.md)                    | Implementierte Maßnahmen, Vertrauensgrenzen und offene Deployment-Entscheidungen |

Die [erweiterte Kind-Anleitung](../advanced-setup.de.md) beschreibt die Installation und Anwendungsanbindung. Die [Betriebsdokumentation](../operations.md) behandelt Verifikation, Backups und Wiederherstellung. Die [Monitor-API](../../apps/backend/src/modules/monitors/README.md) und die [Infrastrukturstatus-API](../infrastructure-status.md) dokumentieren ihre jeweiligen Verträge.
