# Telemetry Hub architecture

[Deutsch](README.de.md)

Start with the [platform overview](overview.md), then follow a signal from its producer to the dashboard. The source links point to the code and deployment settings that define the behavior.

| Topic                                       | What it covers                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------- |
| [Platform overview](overview.md)            | Component boundaries, Kubernetes and Compose, frontend and query API            |
| [Telemetry pipeline](telemetry-pipeline.md) | Receiver selection, Collector processors, batching and delivery                 |
| [Logging](logging.md)                       | NestJS logger, tenant attribution, OTLP export, ClickHouse and Logs Explorer    |
| [Tracing](tracing.md)                       | Span creation and attribution, trace aggregation, waterfall and log correlation |
| [Metrics](metrics.md)                       | Producers, periodic export, metric types, queries and visualization             |
| [ClickHouse](clickhouse.md)                 | Schema ownership, retention, SQL examples and failure behavior                  |
| [Multi-tenancy](multi-tenancy.md)           | Organization identity, teams, telemetry context and read filters                |
| [Ingestion](ingestion.md)                   | Key lifecycle, OTLP gateway contract and trusted metadata                       |
| [Security](security.md)                     | Implemented controls, trust boundaries and open deployment decisions            |

Use the [advanced Kind guide](../advanced-setup.en.md) to install the stack or connect an application. The [operations guide](../operations.md) covers verification, backups and recovery. The [monitor API reference](../../apps/backend/src/modules/monitors/README.md) and [infrastructure status reference](../infrastructure-status.md) describe their respective contracts.
