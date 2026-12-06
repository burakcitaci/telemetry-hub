# Externe OTLP-Ingestion

[Architekturübersicht](README.de.md) · [English](ingestion.md)

## Lebenszyklus eines Client-Keys

Organisationsadmins verwenden `GET`, `POST` und `DELETE /api/admin/ingestion-keys`, bei DELETE mit `/:id`. [IngestionKeysController](../../apps/backend/src/modules/ingestion/ingestion-keys.controller.ts) verlangt JWT- und Organisationsadmin-Guard. Beim Anlegen prüft er, ob das Team zur Organisation der Sitzung gehört. [CreateIngestionKeyDto](../../apps/backend/src/modules/ingestion/ingestion-key.dto.ts) akzeptiert Name, Team-ID, optionales Environment und eine Gültigkeit von 1–3.650 Tagen.

[IngestionKeysService](../../apps/backend/src/modules/ingestion/ingestion-keys.service.ts) erzeugt 32 Zufallsbytes, codiert sie als base64url und gibt den Klartext beim Anlegen zurück. Der [PlatformStore](../../apps/backend/src/modules/auth/platform-store.service.ts) speichert den hexadezimalen SHA-256-Hash mit Organisation, Team, Environment und Zeitangaben. SQLite indiziert den eindeutigen Hash. Die Liste enthält Metadaten. Beim Widerruf eines gespeicherten Keys setzt der Service `revokedAt`. Nachfolgende Prüfungen schlagen fehl. Bereits angenommene Telemetrie kann noch gespeichert werden.

`INGESTION_KEYS_JSON` liefert Startdatensätze, die geprüft und in eine prozesslokale Map geladen werden. Die Suche prüft zuerst diese Map, dann SQLite. Map-Einträge werden über Konfiguration und Neustart verwaltet, unabhängig von Liste und Widerruf der Admin-API. Der [Helm-Setup-Generator](../../scripts/setup.mjs) kann einen Bootstrap-Key mit 30 Tagen Gültigkeit erstellen. Das Gateway prüft das Key-Format (32–256 URL-sichere Zeichen), hasht den Wert und weist fehlende, abgelaufene und widerrufene Einträge ab. Bei der Laufzeitprüfung kontrolliert es den Key-Datensatz. Die Team-Mitgliedschaft wird dabei nicht erneut abgefragt. Beim Löschen eines Teams prüft der Store aktive persistierte Keys. Bootstrap-Keys unterliegen ihrer eigenen Konfiguration. Siehe [Multi-Tenancy](multi-tenancy.de.md).

## Übergabe von Gateway an Collector

```mermaid
sequenceDiagram
    participant SDK as Externes OpenTelemetry-SDK
    participant GW as IngestionMiddleware :3001
    participant KEYS as IngestionKeysService
    participant SQLite as PlatformStore oder Bootstrap-Map
    participant OC as otlp/ingestion Receiver :4319
    participant CH as ClickHouse natives TCP :9000
    SDK->>GW: POST /api/ingest/v1/logs, traces oder metrics mit X-API-Key
    GW->>KEYS: Eingereichten Key auflösen
    KEYS->>SQLite: SHA-256-Hash nachschlagen, Ablauf und Widerruf prüfen
    SQLite-->>GW: Verifizierte Organisation, Team und optionale Umgebung
    GW->>OC: POST /v1 Signal mit Bearer, verifizierten Headern und Body
    OC->>OC: Environment normalisieren und Resource-Zuordnung überschreiben
    OC-->>GW: OTLP-Status und Body
    GW-->>SDK: Upstream-Status, Medientyp und Body
    OC->>CH: Export bündeln, einreihen und einfügen
```

[main.ts](../../apps/backend/src/main.ts) registriert `authenticate → express.raw → forward` auf `/api/ingest` vor dem normalen JSON-Parser und den NestJS-API-Interceptoren. [IngestionMiddleware](../../apps/backend/src/modules/ingestion/ingestion.middleware.ts) akzeptiert relativ zum Mount nur `POST /v1/logs`, `/v1/traces` und `/v1/metrics` mit `application/x-protobuf` oder `application/json`. Die Authentifizierung läuft vor dem Puffern. Express begrenzt den Raw-Body auf `8mb` und der Handler verlangt einen nicht leeren Buffer. Er dekodiert OTLP bei der Weiterleitung nicht. Der Raw-Parser verarbeitet die Content-Codierung vor der Weiterleitung. Die neu erzeugten Header enthalten den ursprünglichen Content-Encoding-Header nicht.

| Ergebnis          | Verhalten des Gateways                                                                                                             |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 404               | Relativer Pfad oder Methode nicht unterstützt                                                                                      |
| 503               | Internes Token fehlt, Weiterleitung schlägt fehl oder überschreitet die Frist                                                      |
| 401               | Client-Key fehlt oder ist ungültig                                                                                                 |
| 415               | Medientyp liegt außerhalb der akzeptierten OTLP-Typen                                                                              |
| 400 / 413         | Leerer Body bzw. Body oberhalb des Raw-Parser-Limits                                                                               |
| Collector-Antwort | Das Gateway reicht Status, Medientyp und Antwort-Bytes durch, einschließlich etwaiger OTLP-Teilerfolgsinformationen des Collectors |

Das Gateway verwendet `INGESTION_COLLECTOR_ENDPOINT` (Vorgabe `http://localhost:4319`) und ein `fetch`-Zeitlimit von 10 s. Es baut neue Header aus Medientyp, `Authorization: Bearer …`, `X-Telemetry-Org`, `X-Telemetry-Team` und bei gebundenem Environment `X-Telemetry-Environment`. Zugangsdaten, Cookies und Tenant-Header des Clients gelangen nicht in diese Anfrage. Der [Collector](../../infra/charts/observability/templates/collector-config.yaml) authentifiziert das interne Token, liest Metadaten auf HTTP-Port 4319, normalisiert den älteren Environment-Schlüssel und ersetzt die Resource-Werte `org.slug` und `team.id` durch die verifizierten Werte. Eine Key-gebundene Umgebung überschreibt `deployment.environment.name`. Ohne gebundenes Environment bleibt der SDK-Wert erhalten. Attribute einzelner Signale bleiben Angaben des Clients.

## Verifikation in der Anwendung

Die [Onboarding-Seite](../../apps/frontend/src/features/onboarding/connect-application-page.tsx) nutzt [`GET /api/ingestion-status`](../../apps/backend/src/modules/telemetry/controllers/ingestion-status.controller.ts) für Admins, um gespeicherte Daten zu finden. Die Abfrage prüft Organisation, Team, Service und Environment innerhalb der letzten 15 Minuten und liefert die jeweils jüngste Zeit für Logs, Traces und Gauge-/Sum-/Histogramm-Metriken. Diese Speicherabfrage arbeitet unabhängig vom Status des einzelnen weitergeleiteten HTTP-Requests. Siehe [getConnectionStatus](../../apps/backend/src/modules/telemetry/services/clickhouse.service.ts), [Gateway-Tests](../../apps/backend/src/modules/ingestion/ingestion.test.ts) und [Kind-Integrationsanleitung](../advanced-setup.de.md#backend-onboarding).
