# Plattformübersicht

[Architekturübersicht](README.de.md) · [English](overview.md)

## Komponenten und Verantwortlichkeiten

```mermaid
flowchart LR
    Client["SDK einer externen Anwendung"] -->|"OTLP HTTP POST /api/ingest/v1/* + X-API-Key"| Gateway["NestJS IngestionMiddleware :3001"]
    SDK["OpenTelemetry-SDK des Backends"] -->|"OTLP HTTP JSON :4318 + Bearer"| Collector["OpenTelemetry Collector"]
    Gateway -->|"OTLP HTTP :4319 + Bearer und Tenant-Header"| Collector
    Collector -->|"Natives ClickHouse-TCP :9000, Inserts"| CH[("ClickHouse-Datenbank default")]
    Browser["React-Dashboard"] -->|"HTTP /api, Session-Cookie"| API["NestJS-Controller :3001"]
    API -->|"ClickHouse-HTTP :8123, Abfragen und Tenant-DDL"| CH
    Gateway -->|"Key-Hash nachschlagen"| SQLite[("PlatformStore / SQLite")]
    API -->|"Sessions, Teams, Katalog, Monitore"| SQLite
    API -->|"Inventar und metrics.k8s.io"| Kube["Kubernetes-API"]
```

- **Backend.** [AppModule](../../apps/backend/src/app.module.ts) bindet Auth, Ingestion, Telemetrie, Metriken, Health, Infrastruktur und Monitore ein. Der [Bootstrap](../../apps/backend/src/main.ts) registriert die binäre OTLP-Weiterleitung vor NestJS-Parsing, Validierung, Interceptoren und Exception-Filtern. [TelemetryModule](../../apps/backend/src/modules/telemetry/telemetry.module.ts) und [MetricsModule](../../apps/backend/src/modules/telemetry/metrics.module.ts) stellen die Abfrage-APIs bereit.
- **Frontend.** Der [React Router](../../apps/frontend/src/app/app.tsx) bindet authentifizierte Routen unter `/org/:tenant/*` ein und gleicht den Pfad mit der Sitzung ab. Der gemeinsame [Axios-Client](../../apps/frontend/src/shared/api/client.ts) nutzt `VITE_BACKEND_URL` mit Fallback auf `http://localhost:3001`, sendet Credentials und übergibt URL-Filter an Telemetrierouten. Der Tenant im SPA-Pfad dient der Navigation. Für die API bestimmt das verifizierte Cookie die Organisation.
- **Monitoring.** [MonitorsModule](../../apps/backend/src/modules/monitors/monitors.module.ts) verbindet Auswertung, Signaladapter und Benachrichtigungen. [MonitorEvaluatorService](../../apps/backend/src/modules/monitors/monitor-evaluator.service.ts) wertet Daten aus ClickHouse aus. Regeln, Zustand und Alert-Historie liegen in [SQLite](../../apps/backend/src/modules/monitors/sqlite-monitor.repository.ts). Benachrichtigungen und API sind in der [Monitor-Referenz](../../apps/backend/src/modules/monitors/README.md) beschrieben.
- **Infrastrukturstatus.** [KubernetesService](../../apps/backend/src/modules/infrastructure/kubernetes.service.ts) liest Inventar mit In-Cluster-Zugangsdaten oder lokaler Kubeconfig und ermittelt aktuelle Auslastung über `metrics.k8s.io`. Die [Status-API](../../apps/backend/src/modules/infrastructure/infrastructure.controller.ts) ist auf Admins beschränkt und besitzt einen eigenen Datenpfad neben den gespeicherten OTLP-Metriken. Siehe [Infrastrukturstatus](../infrastructure-status.md).

## Lesepfad des Dashboards

```mermaid
sequenceDiagram
    participant UI as React Feature-Hook
    participant HTTP as Gemeinsamer Axios-Client
    participant API as NestJS-Controller und TenantJwtGuard
    participant DB as ClickhouseService
    participant CH as ClickHouse HTTP :8123
    UI->>HTTP: Logs, Traces, Metriken oder Services laden
    HTTP->>API: GET /api/* mit Session-Cookie und optionalen Filtern
    API->>API: Sitzung prüfen und TenantScope ermitteln
    API->>DB: Parametrisierte Tenant-Abfrage erzeugen
    DB->>CH: JSONEachRow nach Prüfung des Tenant-Schemas abfragen
    CH-->>DB: Zeilen oder Abfragefehler
    DB-->>API: Ergebnis oder Fehler
    API-->>HTTP: JSON-Antwort der API
    HTTP-->>UI: Entpackte Daten für Tabellen und Details
```

[ClickhouseService](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) bedient Logs, Traces, Service-Erkennung und tracebasierte Service-Übersichten. [MetricsService](../../apps/backend/src/modules/telemetry/services/metrics.service.ts) erstellt metrikspezifische Abfragen für denselben mandantenfähigen Client. Der [Transform-Interceptor](../../apps/backend/src/common/interceptors/transform.interceptor.ts) hüllt reguläre Antworten in `{ data, timestamp, path, method }` ein, der [Frontend-API-Client](../../apps/frontend/src/shared/api/client.ts) entpackt `data`. Der [Filter-Hook](../../apps/frontend/src/shared/hooks/use-filter-options.ts) aktualisiert Facetten alle 30 Sekunden.

| Endpunkt                                             | Datenquelle und Verhalten                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/services`                                  | `DISTINCT ServiceName` über die erforderlichen Log-, Trace- und Metriktabellen. [Services-Controller](../../apps/backend/src/modules/telemetry/controllers/services.controller.ts)                                                                                                                                                       |
| `GET /api/services/:service/metrics`                 | Anzahl, Latenzen und Fehler aus Traces in einem erforderlichen Zeitfenster. [Trace-Aggregation](tracing.de.md#trace-listen-detail-und-korrelation)                                                                                                                                                                                       |
| `GET /api/filters`                                   | Service- und Environment-Optionen für die Organisation im abgefragten Zeitfenster, standardmäßig fünf Minuten. Statusoptionen hängen von der Quelle ab und berücksichtigen die anwendbaren Filter. Monitor-Facetten stammen aus SQLite. [Filters-Controller](../../apps/backend/src/modules/telemetry/controllers/filters.controller.ts) |
| `GET /api/environments?source=logs\|traces\|metrics` | Eindeutige, nicht leere Environment-Werte aus Resource-Attributen für das gewählte Signal. [Environments-Controller](../../apps/backend/src/modules/telemetry/controllers/environments.controller.ts)                                                                                                                                    |
| `GET /api/service-metadata`                          | Organisationsbezogene Katalogdaten aus SQLite. [Katalog-Controller](../../apps/backend/src/modules/auth/service-metadata.controller.ts)                                                                                                                                                                                                  |

[EventsController](../../apps/backend/src/modules/telemetry/controllers/events.controller.ts) stellt `GET /api/events/stream` bereit. Er prüft die Sitzung erneut und fragt jeweils drei Sekunden nach dem vorherigen Durchlauf Fingerprints für Logs und Traces ab. Die Abfrage überlappt um 15 Sekunden, um Collector-Verzögerungen zu berücksichtigen. Der Stream liefert Änderungsflags und alle 15 Sekunden einen Heartbeat. Der [EventSource-Client](../../apps/frontend/src/shared/api/event-stream.ts) übergibt Filter als Query-Parameter und der [Stream-Hook](../../apps/frontend/src/shared/hooks/use-telemetry-stream.ts) ruft den Explorer-Callback auf. Weitere GET-Requests laden die Zeilen. Metriken liegen außerhalb dieser SSE-Änderungserkennung.

## Kubernetes und lokale Entwicklung

```mermaid
flowchart LR
    Dev["Browser auf localhost:5000"] -->|"HTTP Port-Forward localhost:3001"| BackendSvc["backend ClusterIP :3001"]
    Sender["Instrumentierte Anwendung"] -->|"OTLP HTTP /api/ingest/v1/* :3001"| BackendSvc
    subgraph K8s["Kind-Namespace telemetry-hub"]
        BackendSvc --> Backend["backend Deployment"]
        Backend -->|"OTLP HTTP :4318 oder :4319"| Collector["Collector Deployment und ClusterIP :4317 / :4318 / :4319"]
        Backend -->|"HTTP :8123"| CH["ClickHouse Deployment und ClusterIP :8123 / :9000"]
        Collector -->|"Natives TCP :9000"| CH
        Secrets["Secrets backend-auth und telemetry-ingestion"] --> Backend
        Secrets -->|"Token aus telemetry-ingestion"| Collector
        Config["ConfigMap collector-config"] --> Collector
        Backend --> Platform[("SQLite-PVC 1 GiB")]
        CH --> Data[("ClickHouse-PVC 10 GiB")]
    end
    Backend -->|"ServiceAccount über Kubernetes-Client"| API["Kubernetes-API und metrics-server"]
```

| Modus                    | Frontend und API                                                                                                                                                                                     | Interne Abhängigkeiten                                                                                                                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kind-Schnellstart        | Vite läuft standardmäßig auf dem Host an Port `5000`; der Browser ruft das an `localhost:3001` weitergeleitete Backend auf. Das Chart enthält weder Frontend noch Ingress.                           | Services sind standardmäßig ClusterIP. SDK und Gateway nutzen Collector `4318` bzw. `4319`; ClickHouse liest über `8123` und empfängt Inserts über `9000`. Chart-Vorgaben sind `NODE_ENV=production` und `DEPLOY_ENV=production`. |
| Compose                  | Frontend standardmäßig auf Loopback-Port `5000`. nginx lauscht auf `8080` und leitet `/api/` an `backend:3001` weiter. Die API ist zusätzlich standardmäßig auf Loopback-Port `3001` veröffentlicht. | Collector und ClickHouse bleiben im Compose-Netz. Setup kann dieselbe Collector-Konfiguration für den Compose-Mount erzeugen. Das Backend setzt `NODE_ENV=production` und `DEPLOY_ENV=local`.                                     |
| Entwicklung auf dem Host | Vite und NestJS können getrennt laufen. Die [lokale Backend-Anleitung](../backend-dev-startup.md) beschreibt das frühzeitige Laden der Umgebung und den Zugriff auf Abhängigkeiten.                  | SDK und Gateway verwenden als Fallback `localhost:4318` bzw. `localhost:4319`. ClickHouse verwendet `clickhouse:8123` als Vorgabe. Ein Host-Prozess benötigt eine erreichbare Adresse und einen eigenen lokalen SQLite-Pfad.      |

Das [Kind-Deployment-Werkzeug für Anwendungen](../../scripts/deploy-backend.mjs) setzt im App-SDK `http://127.0.0.1:13001/api/ingest`. Ein lokaler Proxy-Sidecar leitet TCP an den Backend-Service auf Port `3001` weiter. Externe Clients verwenden den aus ihrem Netz erreichbaren Gateway-Endpunkt.

Das Standard-Chart startet je eine Replik für Backend, Collector und ClickHouse. Das Backend-Template erzwingt wegen SQLite eine Replik und nutzt bei Persistenz die Strategie `Recreate`. Beide PVCs sind standardmäßig aktiv. Ohne Persistenz steht `emptyDir` zur Verfügung. Die Backend-Probes nutzen `/health` und `/health/ready`. Readiness prüft die ClickHouse-Verbindung. Die erste Tenant-Abfrage benötigt zusätzlich die Telemetrietabellen und die Berechtigung für Tenant-Spalten. Die Collector-NetworkPolicy erlaubt eingehenden OTLP-Verkehr von Pods mit Backend-Label im selben Namespace, sofern das CNI sie durchsetzt.

Quellen: [Kind-Bootstrap](../../infra/kind/cluster-up.mjs), [Helm-Werte](../../infra/charts/observability/values.yaml), [Backend-Service](../../infra/charts/observability/templates/backend-service.yaml), [Backend-Deployment](../../infra/charts/observability/templates/backend-deployment.yaml), [Collector-Deployment](../../infra/charts/observability/templates/collector-deployment.yaml), [Collector-NetworkPolicy](../../infra/charts/observability/templates/collector-network-policy.yaml), [ClickHouse-Deployment](../../infra/charts/observability/templates/clickhouse-deployment.yaml), [RBAC](../../infra/charts/observability/templates/backend-rbac.yaml), [Health-Controller](../../apps/backend/src/modules/health/controllers/health.controller.ts), [Compose](../../compose.yaml), [Setup-Renderer](../../scripts/setup.mjs), [Vite](../../apps/frontend/vite.config.ts), [nginx](../../apps/frontend/nginx.conf).
