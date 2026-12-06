# Multi-Tenancy

[Architekturübersicht](README.de.md) · [English](multi-tenancy.md)

## Identitäten und Scopes

Eine Organisation wird durch ihren Slug identifiziert. [PlatformStore](../../apps/backend/src/modules/auth/platform-store.service.ts) initialisiert Benutzer und Teams aus `AUTH_USERS_JSON` und speichert Benutzer, Teams, Ingestion-Keys, Service-Metadaten und Monitordaten in SQLite. Ein organisationsbezogener Bootstrap-Marker verhindert, dass entfernte Konten bei jedem Start neu angelegt werden. Team-IDs gelten innerhalb einer Organisation. [AdminService](../../apps/backend/src/modules/auth/admin.service.ts) prüft beim Bearbeiten von Benutzern und beim Zuordnen von Keys, ob das Team zur Organisation gehört. Die Telemetrie-Filterung ist davon getrennt.

```mermaid
flowchart TD
    Login["Browser-Login mit Organisation, E-Mail und Passwort"] --> Auth["AuthService und PlatformStore"]
    Auth -->|"HS256-Session-Cookie"| Guard["TenantJwtGuard"]
    Guard -->|"Verifizierte Org, Rolle und Teammitgliedschaft"| Context["AsyncLocalStorage und aktiver Span-Scope"]
    Guard -->|"TenantScope und optionale Explorer-Filter"| Read["ClickhouseService.executeTenantQuery"]
    Keys["X-API-Key des Kunden"] --> Gateway["IngestionKeysService und IngestionMiddleware"]
    Gateway -->|"Verifizierte Metadaten über HTTP :4319"| Collector["Collector resource/ingestion"]
    Context -->|"Log-/Span-Prozessoren und Exporter-Resource"| CollectorInternal["Interne Collector-Pipelines :4318"]
    Collector -->|"Natives TCP :9000"| Rows[("Geteilte Tabellen mit org_slug und team_id")]
    CollectorInternal -->|"Natives TCP :9000"| Rows
    Read -->|"HTTP :8123 mit Sitzungsorganisation als tenant"| Rows
```

## Von der Authentifizierung zur exportierten Telemetrie

1. **Browser-Sitzung.** [AuthService](../../apps/backend/src/modules/auth/auth.service.ts) sucht Organisation und E-Mail, prüft das Passwort und signiert ein JWT mit `tenantSlug`, `role`, optionalem `teamId`, Benutzer-ID und Benutzerversion. [TenantJwtGuard](../../apps/backend/src/modules/auth/tenant-jwt.guard.ts) prüft Cookie und Sitzungszustand. Der [Tenant-Decorator](../../apps/backend/src/modules/auth/tenant-request.decorator.ts) stellt den resultierenden `TenantScope` den Controllern bereit.
2. **Request- und Span-Kontext.** [LoggerMiddleware](../../apps/backend/src/common/middleware/logger.middleware.ts) erzeugt einen `AsyncLocalStorage`-Zustand je Request. Der Guard ruft `authenticatedTelemetryScope` auf. Die Funktion trägt Organisation, Rolle und Teammitgliedschaft in den Zustand ein und ordnet sie dem konkreten aktiven Span in einer `WeakMap` zu. Explorer-Auswahl und andere Filter gelangen nicht in den vertrauenswürdigen Kontext.
3. **Interne Logs und Spans.** [TenantLogContextProcessor](../../apps/backend/src/common/telemetry/tenant-logs.ts) ermittelt die Zuordnung bei der Emission. [TenantSpanContextProcessor](../../apps/backend/src/common/telemetry/tenant-traces.ts) bestimmt sie am Span-Ende. Bei bekannter Organisation hat die Service-Zuordnung im Katalog Vorrang, gefolgt vom Team des vertrauenswürdigen Scopes, dem Team der Deployment-Resource und dem Leerstring. Worker können den Scope explizit setzen, wie [MonitoringTelemetry](../../apps/backend/src/modules/monitors/monitoring.telemetry.ts) bei der Auswertung. Die Exporter übernehmen die Zuordnung in die OTel-Resource.
4. **Deployment und Metriken.** [deploymentTenantAttributes](../../apps/backend/src/common/telemetry/tenant-metrics.ts) bevorzugt `OTEL_ORG_SLUG` und optional `OTEL_TEAM_ID`. Andernfalls verwendet die Funktion die einzige eindeutige Organisation aus `AUTH_USERS_JSON`. Bei mehrdeutiger oder ungültiger Konfiguration fehlt die Deployment-Zuordnung. Interne Metrikpunkte können dem Exporter eine eigene vertrauenswürdige Zuordnung liefern. Prozesstelemetrie ohne beide Quellen kann mit leerem Tenant gespeichert werden und bleibt in Organisationsabfragen unsichtbar.
5. **Kundentelemetrie.** Der [Ingestion-Key](ingestion.de.md) liefert Organisation, Team und optional Environment. Das Gateway übergibt einen vertrauenswürdigen Metadatensatz und der Collector überschreibt die Resource-Zuordnung. Interne Receiver verlassen sich auf die Resource-Attribute ihrer authentifizierten Produzenten.

## Verbindliche Organisationsgrenze und Team-Filter

[ClickhouseService.buildTenantFilter](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts) ergänzt das erforderliche Prädikat `org_slug = {tenant:String}`. `executeTenantQuery` prüft erwartete Prädikatformen im SQL-Text, verwendet aus dem Server-Scope erzeugte Parameter und blockiert fehlende Organisationen oder erforderliche Filter. Die gespeicherte Organisation stammt aus dem materialisierten `ResourceAttributes['org.slug']`. `team_id` leitet sich aus `ResourceAttributes['team.id']` ab. Die Filterung erfolgt in der Anwendung über geteilte Tabellen. Die Prüfungen vergleichen Zeichenketten im entwicklerseitig aufgebauten SQL.

- Die Teammitgliedschaft im JWT ist ein Identitätsmerkmal. Für allgemeine Telemetrieabfragen ist die Organisation die Zugriffsgrenze für beide Rollen. Team-Auswahlen aus `X-Team-Filter` oder dem Stream-Query-Parameter grenzen Daten **innerhalb** der Organisation ein. Die Filter unterstützen Einzelwerte und Listen. Analog gibt es je nach Abfrage Service-, Environment- und Statusfilter.
- Bei aktivem Team-Filter werden Katalog-Services der gewählten Teams über `ServiceName` berücksichtigt. Für Services ohne Katalogzuordnung prüft das Prädikat die gespeicherte `team_id`. Eine Änderung der Katalogzuordnung kann dadurch die Team-gefilterte Sicht auf historische Daten ändern. Die ursprünglichen Resource-Labels bleiben erhalten.
- [ServiceMetadataController](../../apps/backend/src/modules/auth/service-metadata.controller.ts) erlaubt authentifizierten Benutzern, Katalogmetadaten innerhalb ihrer Organisation zu pflegen. Er prüft, ob das gewählte Team existiert. Katalogmetadaten beeinflussen Team-Filter und die Zuordnung interner Telemetrie. Die Organisation stammt weiterhin aus der verifizierten Sitzung oder dem API-Key. Für Monitore und deren Betrieb gelten eigene Regeln aus der [Monitor-API-Referenz](../../apps/backend/src/modules/monitors/README.md).

Siehe [Normalisierung der Plattformfilter](../../apps/backend/src/modules/auth/platform-filters.ts), [Tests für Tenant-Filter](../../apps/backend/src/modules/auth/platform-filters.test.ts) und [Sicherheitsgrenzen](security.de.md).
