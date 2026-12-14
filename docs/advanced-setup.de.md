> Erweiterte Kubernetes-/Kind-Anleitung. Informationen zur Erstinstallation und zum Onboarding stehen in der [README.de.md](../README.de.md).

# Telemetry Hub

**Sprache:** Deutsch | [English](advanced-setup.en.md)

**Telemetry Hub** bündelt Traces, Logs und Metriken beliebiger Anwendungen in einer mandantenfähigen Observability-Plattform. Anwendungen senden standardisiertes OpenTelemetry Protocol (OTLP); ein Ingestion Gateway ordnet die Daten einer verifizierten Organisation und einem Team zu. Das Dashboard unterstützt die Untersuchung von Services, Requests, Fehlern und Messwerten.

**Zielgruppen:** Entwickler integrieren Anwendungen, Administratoren verwalten Zugänge und Teams, Kunden untersuchen den ihnen zugewiesenen Datenbereich.

**Monitoring-API:** [Einheitliche Regeln für Logs, Metriken und Traces](../apps/backend/src/modules/monitors/README.md) — JSON-Vertrag, Konfiguration, Alert-Historie und Legacy-Migration.

**Werkzeuge:** Yarn Classic **1.22.22**, Docker, Kind und Helm. Die Anleitung beschreibt die lokale Installation mit einem Backend im Cluster und einem lokal gestarteten Dashboard.

**Neu hier?** Beginne mit der [Erstinstallation](#first-installation): Abhängigkeiten installieren → Cluster erstellen → [ersten Admin vorbereiten](#first-admin) → Backend starten → [zum ersten Mal anmelden](#first-login). Die Architektur und das Anbinden eigener Anwendungen sind weiter unten beschrieben.

## 1. ARCHITEKTUR & KOMPONENTEN

Die [Architekturdokumentation für Entwickler](architecture/README.de.md) beschreibt die Laufzeitkomponenten und ihr Zusammenspiel.

### Drei Schichten und eine getrennte Leseseite

Externe Anwendungen senden OTLP an das Gateway. Der Collector exportiert nach ClickHouse und das Dashboard liest über eine authentifizierte API. Siehe [Plattformübersicht](architecture/overview.de.md) und [Telemetrie-Pipeline](architecture/telemetry-pipeline.de.md).

### Ingestion-Gateway und Tenant-Isolation

Das Gateway prüft Client-Keys und übergibt vertrauenswürdige Zuordnungsdaten. Siehe [externe Ingestion](architecture/ingestion.de.md) und [Multi-Tenancy](architecture/multi-tenancy.de.md).

### OpenTelemetry Collector

Receiver-Ports, Bearer-Authentifizierung, Prozessorreihenfolge, Batching und Queue-Einstellungen stehen unter [Telemetrie-Pipeline](architecture/telemetry-pipeline.de.md#collector-pipelines).

### Storage Layer und Multi-Tenancy

Der Collector schreibt in geteilte ClickHouse-Tabellen. Das Backend erzwingt die Organisationsgrenze und berücksichtigt optionale Explorer-Filter. [ClickHouse](architecture/clickhouse.de.md) beschreibt Tenant-Spalten, Aufbewahrung und Speicherverantwortung.

### UI Layer und dynamische Services

Die Service-Erkennung beruht auf gespeicherter Telemetrie. Der [Lesepfad des Dashboards](architecture/overview.de.md#lesepfad-des-dashboards) erklärt API-Aufrufe, Facetten und Aktualisierungen.

<a id="first-installation"></a>

## 2. ERSTINSTALLATION

### Voraussetzungen

- Node.js **24 oder neuer**, Yarn **1.22.22**, Git;
- Docker mit laufender Engine, Kind, kubectl und Helm;
- Bash nur für optionale Shell-Beispiele; unter Windows dafür Git Bash verwenden;
- optional das .NET-8-SDK für das Beispiel in Abschnitt 3.

Die Standardbefehle funktionieren in PowerShell, macOS Terminal und Linux-Terminals. Yarn muss vorab installiert und im PATH verfügbar sein. Docker Desktop vor dem Setup starten.

Falls Yarn noch nicht installiert ist:

```bash
npm install --global yarn@1.22.22
```

Vor dem Klonen prüfen, dass alle benötigten Werkzeuge erreichbar sind:

```bash
node --version                 # mindestens v24
yarn --version                 # 1.22.22
docker version                 # Client UND laufende Engine
kind version
kubectl version --client
helm version --short
```

### Klonen und installieren

```bash
git clone https://github.com/burakcitaci/telemetry-hub.git
cd telemetry-hub
yarn install --frozen-lockfile
```

Die Workspaces im Root verwenden Yarn; `packageManager` und `yarn.lock` legen die Version und Abhängigkeiten fest. Alle folgenden Yarn-Befehle werden im Repository-Root ausgeführt.

### Ersten Administrator einrichten

```bash
yarn setup
```

Der Assistent fragt nach Organisations-Slug, E-Mail, erstem Team und Passwort. Er speichert die lokalen Kubernetes-Secrets in `.local/helm-secrets.json` und zeigt einmalig einen Ingestion-Key an. Diesen Key für die spätere Anbindung einer Anwendung sicher speichern; die Datei nicht committen oder weitergeben.

<a id="first-admin"></a>

Es gibt **kein Standardpasswort und keine öffentliche Registrierung**. Kubernetes-Secrets sind base64-kodiert und dadurch nicht verschlüsselt. Produktion erfordert eingeschränkte RBAC-Rechte, Verschlüsselung der Datenhaltung und einen geeigneten Secret Manager.

### Lokalen Cluster starten

```bash
yarn cluster:init
yarn cluster:status
```

`cluster:init` erstellt bei Bedarf Kind-Cluster und Namespace, installiert den Metrics Server, wendet die generierten Secrets an, baut und lädt das Backend-Image und installiert beziehungsweise aktualisiert das Helm-Release `observability`. ClickHouse, Collector und Backend laufen im Cluster. Beim ersten Start kann dies einige Minuten dauern.

Jeweils in einem eigenen Terminal geöffnet lassen:

```bash
# Terminal 1: Backend erreichbar machen
yarn ports:backend
```

```bash
# Terminal 2: Frontend starten
yarn dev:frontend
```

<a id="first-login"></a>

### Erster Login und weitere Benutzer

1. `http://localhost:5000` öffnen oder die von Vite ausgegebene Ausweichadresse verwenden. Der Backend-Port-Forward muss weiterlaufen; die API ist unter `http://localhost:3001` erreichbar.
2. Mit der Organisation, E-Mail und dem Passwort aus dem Setup-Assistenten anmelden. Das Konto steht nach dem ersten Backend-Start zur Verfügung.
3. **Administration** öffnen. Der Assistent hat bereits das erste Team angelegt; dort lassen sich weitere Teams und Benutzer mit Rolle und Team-Zuordnung anlegen sowie Passwörter ändern.
4. Anschließend eine Anwendung gemäß Abschnitt 3 anbinden, damit eigene Telemetrie im Dashboard erscheint. Dafür den Client-Key verwenden, nicht das Admin-Passwort.

Vite-Fallbackports 5000–5003 sind in der Backend-CORS-Konfiguration erlaubt; bei anderen Ports die Origin-Konfiguration prüfen. Ohne erfolgreichen Bootstrap gibt es keine nutzbaren Standard-Zugangsdaten. Bei Login-Problemen Organisation/E-Mail, laufenden Backend-Port-Forward und die verwendete SQLite-Datenbank prüfen. Die lokale Entwicklungsdatenbank und der Backend-PVC im Cluster sind getrennte Benutzerbestände.

<a id="local-backend-development"></a>

### Optional: Backend lokal mit einer .env entwickeln

Statt des Backend-Port-Forwards die Abhängigkeiten weiterleiten, jeweils in einem eigenen Terminal:

```bash
yarn ports:clickhouse
kubectl --context kind-observability -n telemetry-hub port-forward svc/opentelemetry-collector 4318:4318 4319:4319
```

`apps/backend/.env` anlegen. Das interne Token muss zur vorhandenen Collector-Konfiguration passen. Sämtliche Platzhalter ersetzen:

```dotenv
PORT=3001
HOST=0.0.0.0
CLICKHOUSE_HOST=localhost
CLICKHOUSE_PORT=8123
CLICKHOUSE_DATABASE=default
CLICKHOUSE_USERNAME=default
CLICKHOUSE_PASSWORD=
AUTH_DB_PATH=./platform.sqlite
AUTH_JWT_SECRET=<mindestens-32-zufaellige-Zeichen>
AUTH_USERS_JSON=[{"tenantSlug":"demo","email":"<E-Mail-aus-dem-Setup>","role":"admin","teams":["backend"],"passwordHash":"<scrypt$SALTHEX$HASHHEX-aus-.local/helm-secrets.json>"}]
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
INGESTION_COLLECTOR_ENDPOINT=http://localhost:4319
INGESTION_COLLECTOR_TOKEN=<identisches-internes-Token-wie-im-Collector>
INGESTION_KEYS_JSON=[{"keyHash":"<SHA256_HEX_OF_PROVISIONED_CLIENT_KEY>","orgSlug":"demo","teamId":"backend","expiresAt":1893456000000}]
```

`<SHA256_HEX_OF_PROVISIONED_CLIENT_KEY>` ist ein **nicht ausführbarer Platzhalter**. Vor dem Start durch den lowercase SHA-256-Hex-Hash eines provisionierten Client-Keys ersetzen (genau 64 Hex-Zeichen); die Setup-Daten stehen in `.local/helm-secrets.json`. Die lokale SQLite-Datei ist eine separate Benutzer-/Team-Datenbank, nicht die Datenbank des Cluster-Backends. `.env` und Datenbankdateien nicht committen.

```bash
yarn build:backend
cd apps/backend
node --env-file=.env dist/app.js
```

Node lädt die Umgebungsdatei vor dem OpenTelemetry-Modul. Die TypeScript-Kompilierung erhält die Decorator-Metadaten für Nest. Nach Änderungen am Backend neu bauen und starten. Für Änderungen am Backend in Kind `yarn cluster:reload-backend` verwenden.

## 3. HOW TO: NEUES BACKEND INTEGRIEREN (PLUG & PLAY)

<a id="backend-onboarding"></a>

### Anwendung im lokalen Kind-Cluster bereitstellen

Diesen Repository-Befehl verwenden, wenn die Anwendung selbst im Kind-Cluster dieses Clones laufen
soll. Das ist etwas anderes als eine Anwendung auf dem eigenen Rechner oder einem anderen Server
zu konfigurieren.

Voraussetzungen:

- Das Hub wurde mit `yarn setup` und `yarn cluster:init` installiert; der Cluster läuft.
- Im Dashboard anmelden und die exakten Organisations- und Team-Slugs notieren. Das Setup erstellt
  das erste Team (Standard: `backend`); weitere Teams bei Bedarf unter **Administration** anlegen.
- Die Anwendung besitzt ein Dockerfile und sendet bereits OTLP mit einem OpenTelemetry-SDK oder
  Auto-Instrumentierung, die standardmäßige `OTEL_*`-Umgebungsvariablen liest. Der App-Prozess muss
  als Worker/Service weiterlaufen.
- Das Image ist für Kind abrufbar, oder es wird mit `--build-context` lokal gebaut.

Zuerst im Repository-Root den Plan anzeigen. Beispiel-Slugs, Umgebung und Image ersetzen:

```bash
yarn backend:deploy --name orders-api --image registry.example.com/orders-api:1.0 \
  --org demo --team backend --env dev
```

`--name` ist der DNS-kompatible Kubernetes-Deploymentname und standardmäßig auch der
OpenTelemetry-Service-Name. `--service <service-name>` überschreibt den Service-Namen.
Organisation und Team müssen im Hub bereits existieren. `--env` ist eine explizite Bezeichnung,
zum Beispiel `dev`, `staging` oder `production`.

Für einen lokalen Docker-Build einen lokalen Image-Tag und den Ordner mit dem Dockerfile verwenden:

```bash
yarn backend:deploy --name orders-api --image orders-api:dev \
  --build-context <pfad-zur-anwendung> --org demo --team backend --env dev
```

Im Build-Kontext wird standardmäßig `Dockerfile` verwendet; mit `--dockerfile <datei>` lässt sich
ein anderer Name angeben. Ohne `--apply` zeigt der Befehl nur den Plan und ändert nichts. Plan
prüfen und denselben Befehl mit `--apply` ausführen. Dabei wird bei lokalem Build das Image gebaut
und geladen, ein sieben Tage gültiger Key als Kubernetes-Secret angelegt oder wiederverwendet und
der Workload bereitgestellt. Der Klartext-Key wird nicht ausgegeben. Key-Rotation erfolgt nur
explizit mit `--rotate-key`.

Der Befehl konfiguriert OTLP-Gateway-Endpoint, HTTP/protobuf, Service-Name, Umgebung und Key und
fügt einen lokalen Proxy-Sidecar zum Hub hinzu. Der Key bestimmt die autorisierte Organisation/das
Team; diese Identitätsattribute nicht selbst im Client setzen. Es wird kein eingehender Service und
kein Ingress erstellt. Workload und App-Logs prüfen, anschließend Telemetrie erzeugen und im
Dashboard dieselbe Organisation, dasselbe Team, denselben Service und dieselbe Umgebung auswählen:

```bash
kubectl --context kind-observability get pods -n telemetry-hub
kubectl --context kind-observability logs -n telemetry-hub deployment/orders-api -c worker
```

Authentifizierung für private Registry-Images muss bereits für den Kind-Cluster eingerichtet sein.
Alle Optionen zeigt `yarn backend:deploy --help`. Für Anwendungen außerhalb von Kind die folgenden
manuellen Zugangs- und OTLP-Schritte verwenden.

### Zugang provisionieren

Als Organisationsadministrator anmelden und **Administration → Ingestion-Keys → Anwendung verbinden** öffnen. Servicenamen und Umgebung eingeben, das zuständige Team wählen und **Key erzeugen** auswählen. Der Key gilt 30 Tage für die gewählte Umgebung. Die OpenTelemetry-Einstellungen vor dem Verlassen der Seite kopieren. Der angezeigte `x-api-key`-Wert ist nur während der Einrichtung verfügbar, und die Plattform speichert ausschließlich seinen SHA-256-Hash. Den Wert bei OTLP-HTTP-Anfragen als `X-API-Key` senden. Nicht mehr benötigte Keys lassen sich in der Ingestion-Keys-Tabelle widerrufen.

**Kein proprietäres SDK erforderlich:** Anwendungen verwenden ihr OpenTelemetry-SDK oder eine passende Auto-Instrumentierung. Die Plattform benötigt keine sprachspezifischen Controller für Go, Python oder .NET.

Ein Administrator erstellt das Zielteam, generiert einen zufälligen URL-sicheren Key mit 32–256 Zeichen und ergänzt dessen lowercase SHA-256-Hex-Hash in der Registry. Beispielstruktur; den Hash-Platzhalter vor Verwendung ersetzen:

```json
[
  {
    "keyHash": "<SHA256_HEX_OF_PROVISIONED_CLIENT_KEY>",
    "orgSlug": "demo",
    "teamId": "backend",
    "expiresAt": 1893456000000,
    "revoked": false
  }
]
```

`expiresAt` ist **Pflicht** und verwendet Unix-Zeit in **Millisekunden**; der Beispielwert entspricht dem 1. Januar 2030 UTC und muss zur gewünschten Laufzeit passen. Den Ablaufzeitpunkt beim Provisionieren festlegen und bestehende Einträge beim Ergänzen erhalten. Das Fremd-Backend erhält nur den Klartext-Key und entscheidet nicht selbst über Org/Team. Das Gateway prüft die Registry-Zuordnung, nicht pro Request die Team-Existenz in SQLite: Eine autorisierte, gültige Zuordnung ist Verantwortung des Provisionierungsprozesses.

Im Helm-Betrieb liegt die Registry im Secret `telemetry-ingestion`. Nach Änderungen Backend neu starten, weil Secret-Umgebungsvariablen und die Map nicht live aktualisiert werden:

```bash
kubectl --context kind-observability -n telemetry-hub rollout restart deployment/backend
kubectl --context kind-observability -n telemetry-hub rollout status deployment/backend
```

Auch Widerruf und Rotation greifen erst nach dem Reload. Eine Rotation des internen Collector-Tokens erfordert eine koordinierte Aktualisierung aller internen Sender und des Collectors.

### OpenTelemetry konfigurieren

```bash
export OTEL_EXPORTER_OTLP_ENDPOINT="http://localhost:3001/api/ingest"
export OTEL_EXPORTER_OTLP_HEADERS="x-api-key=<provisionierter-Client-Key>"
export OTEL_EXPORTER_OTLP_PROTOCOL="http/protobuf"
export OTEL_SERVICE_NAME="customer-orders-api"
```

| Variable                      | Bedeutung                                    |
| ----------------------------- | -------------------------------------------- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Basis-URL des Gateways, nicht des Collectors |
| `OTEL_EXPORTER_OTLP_HEADERS`  | Client-Key im Headerformat `name=value`      |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | HTTP/protobuf statt gRPC                     |
| `OTEL_SERVICE_NAME`           | Stabile technische Service-Identität         |

Die SDK-Integration muss diese Variablen unterstützen oder explizit auslesen. Die Signalpfade lauten `/api/ingest/v1/traces`, `/api/ingest/v1/logs` und `/api/ingest/v1/metrics`. Bei signalspezifischen Endpoint-Variablen beziehungsweise expliziten Exporter-URLs den vollständigen Signalpfad setzen.

`localhost` gilt nur für denselben Host. Im Kubernetes-Pod zeigt es auf den Pod selbst; dort beispielsweise `http://backend.telemetry-hub.svc.cluster.local:3001/api/ingest` verwenden, sofern Netzwerkregeln dies erlauben. Externe Kunden benötigen einen HTTPS-Gateway-Endpunkt; lokale Port-Weiterleitung ist kein öffentlicher SaaS-Zugang.

Service-Namen pro fachlichem Backend eindeutig wählen. Instanzen derselben Anwendung dürfen denselben Namen mit unterschiedlichen `service.instance.id` verwenden. Das Gateway erzwingt keine Namenseindeutigkeit. Keine Keys oder personenbezogenen Daten in Namen, Tags oder Logs schreiben.

### Eigenständiges C#-Beispiel (.NET 8)

Mit installiertem .NET-8-SDK ein separates Projekt außerhalb des Repositorys anlegen:

```bash
dotnet new console --framework net8.0 --name TelemetryExample --output ../TelemetryExample
dotnet add ../TelemetryExample/TelemetryExample.csproj package OpenTelemetry --version 1.18.0
dotnet add ../TelemetryExample/TelemetryExample.csproj package OpenTelemetry.Exporter.OpenTelemetryProtocol --version 1.18.0
dotnet add ../TelemetryExample/TelemetryExample.csproj package Microsoft.Extensions.Logging --version 8.0.0
```

`Program.cs` ersetzen. Alle drei Signale verwenden dieselbe Gateway-Zuordnung; Org/Team werden bewusst nicht vom Client gesetzt.

```csharp
using System.Diagnostics;
using System.Diagnostics.Metrics;
using Microsoft.Extensions.Logging;
using OpenTelemetry;
using OpenTelemetry.Exporter;
using OpenTelemetry.Logs;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

var endpoint = Environment.GetEnvironmentVariable("OTEL_EXPORTER_OTLP_ENDPOINT")
    ?? throw new InvalidOperationException("OTLP endpoint fehlt.");
var headers = Environment.GetEnvironmentVariable("OTEL_EXPORTER_OTLP_HEADERS")
    ?? throw new InvalidOperationException("OTLP headers fehlen.");
var service = Environment.GetEnvironmentVariable("OTEL_SERVICE_NAME") ?? "example-csharp";
if (Environment.GetEnvironmentVariable("OTEL_EXPORTER_OTLP_PROTOCOL") != "http/protobuf")
    throw new InvalidOperationException("Dieses Beispiel benötigt http/protobuf.");
var uri = new Uri(endpoint);
if (uri.Scheme != "https" && !(uri.Scheme == "http" && uri.IsLoopback))
    throw new InvalidOperationException("HTTPS verwenden; HTTP nur für Loopback-Tests.");
var resource = ResourceBuilder.CreateDefault().AddService(service);

void Configure(OtlpExporterOptions options, string signal)
{
    options.Protocol = OtlpExportProtocol.HttpProtobuf;
    options.Endpoint = new Uri($"{endpoint.TrimEnd('/')}/v1/{signal}");
    options.Headers = headers;
    options.TimeoutMilliseconds = 10000;
}

using var traces = Sdk.CreateTracerProviderBuilder()
    .SetResourceBuilder(resource).AddSource(service)
    .AddOtlpExporter(o => Configure(o, "traces")).Build();
using var metrics = Sdk.CreateMeterProviderBuilder()
    .SetResourceBuilder(resource).AddMeter(service)
    .AddOtlpExporter(o => Configure(o, "metrics")).Build();
using var loggerFactory = LoggerFactory.Create(builder => builder.AddOpenTelemetry(o =>
{
    o.SetResourceBuilder(resource);
    o.IncludeFormattedMessage = true;
    o.IncludeScopes = true;
    o.AddOtlpExporter(exporter => Configure(exporter, "logs"));
}));
using var source = new ActivitySource(service);
using var meter = new Meter(service);
var completed = meter.CreateCounter<long>("jobs.completed", "{job}");
var failed = meter.CreateCounter<long>("jobs.failed", "{job}");
var duration = meter.CreateHistogram<double>("jobs.duration", "ms");
var logger = loggerFactory.CreateLogger("DemoJob");
var watch = Stopwatch.StartNew();

using (var activity = source.StartActivity("demo-job", ActivityKind.Internal))
{
    logger.LogInformation("Demo job gestartet");
    try
    {
        await Task.Delay(100);
        if (args.Contains("--fail"))
            throw new InvalidOperationException("Absichtlicher Testfehler");
        completed.Add(1);
        activity?.SetStatus(ActivityStatusCode.Ok);
        logger.LogInformation("Demo job erfolgreich");
    }
    catch (Exception ex)
    {
        failed.Add(1);
        activity?.RecordException(ex); // Typ, Nachricht und Stack-Trace als Span-Event
        activity?.SetStatus(ActivityStatusCode.Error, ex.Message);
        logger.LogError(ex, "Demo job fehlgeschlagen");
    }
    finally
    {
        duration.Record(watch.Elapsed.TotalMilliseconds);
    }
} // Span beenden, bevor ForceFlush aufgerufen wird

var flushed = traces.ForceFlush(10000) & metrics.ForceFlush(10000);
// loggerFactory.Dispose() leert beim Beenden den Log-Provider.
return flushed ? 0 : 1;
```

Eine geworfene und gefangene Exception besitzt einen Stack-Trace. `RecordException` ergänzt ein Exception-Event; der Fehlerstatus wird separat gesetzt. Ein Exception-Log allein erzeugt dieses Span-Event nicht. Offizielle Referenzen: [OTLP-Exporter für .NET](https://opentelemetry.io/docs/languages/dotnet/exporters/) und [Exception-Erfassung](https://opentelemetry.io/docs/languages/dotnet/traces/reporting-exceptions/).

Mit den vier zuvor gesetzten Variablen starten:

```bash
dotnet run --project ../TelemetryExample/TelemetryExample.csproj
dotnet run --project ../TelemetryExample/TelemetryExample.csproj -- --fail
```

Das Beispiel mit `dotnet run` starten. Es sendet einmalig und ist kein HTTP-Server. Für Web-Anwendungen zusätzlich passende ASP.NET-Core-/HTTP-Instrumentierungen registrieren.

### Environment beim Deployment setzen

Das Instrumentierungs-SDK liest `OTEL_RESOURCE_ATTRIBUTES`. Für Environment-Filter
ist `deployment.environment.name` erforderlich; allein der Kubernetes-Namespace
oder `ASPNETCORE_ENVIRONMENT` erzeugt dieses Attribut nicht automatisch.

```bash
yarn backend:deploy --name sample-api --image local/sample:v1 \
  --service sample-api --org demo --team platform --env staging \
  --build-context /path/to/sample
# Plan prüfen, dann denselben Aufruf mit --apply ausführen.
```

Die Deployment-Variablen enthalten beispielsweise:

```yaml
- name: OTEL_RESOURCE_ATTRIBUTES
  value: deployment.environment.name=staging,org.slug=demo,team.id=platform
- name: DEPLOY_ENV
  value: staging
```

`--env` ist verpflichtend und wird zusätzlich im Ingestion-Key-Eintrag als `env`
gespeichert. Die Hub-Gateway leitet dieses Environment mit den vertrauenswürdigen
Org-/Team-Headern an den Collector weiter. Der Collector schreibt es vor dem
Batching nach `deployment.environment.name` für Logs, Traces und Metriken.
Ein bestehender Key ohne Environment wird beim erneuten Onboarding gebunden;
ein bereits anders gebundener Key benötigt `--rotate-key`.

Für manuelle Integrationen darf ein Key-Eintrag optional `"env": "staging"`
enthalten. Bestehende Einträge ohne `env` funktionieren weiterhin mit den
SDK-Resource-Attributen. Der Collector übernimmt das ältere
`deployment.environment` nur, wenn der aktuelle Attributname fehlt.
Ohne beide Attribute und ohne Key-Environment bleibt das Environment unbekannt;
der Hub erfindet keinen Standardwert. Alte Telemetrie wird nicht nachträglich
umbenannt. Das SDK muss Resource-Metadaten für alle gewünschten Signalarten
exportieren; `OTEL_RESOURCE_ATTRIBUTES` setzt keine Instrumentierung in Gang.

## 4. VERIFIKATION UND TROUBLESHOOTING

### Ende-zu-Ende-Prüfung

- [ ] Backend, Collector und ClickHouse sind laut `yarn cluster:status` bereit.
- [ ] Backend-Port-Forward läuft; `http://localhost:3001/health` ist erreichbar.
- [ ] Dashboard öffnen und mit der passenden Organisation anmelden.
- [ ] Beispiel normal und mit `--fail` starten.
- [ ] Organisation, Team, Zeitraum und Umgebungsfilter prüfen; einschränkende Service-/Statusfilter zunächst entfernen.
- [ ] SDK-Export, Collector-Batch und UI-Refresh abwarten oder die Ansicht neu laden.
- [ ] Service, Trace `demo-job`, Exception-Event samt Stack-Trace, Logs und Custom-Metriken prüfen.
- [ ] Gegenprobe mit einem anderen Mandanten durchführen: Die Daten dürfen dort nicht sichtbar sein.

Ein leerer OTLP-JSON-Export prüft Gateway-Authentifizierung und Erreichbarkeit, erzeugt aber **keine Service-Daten**:

```bash
read -r -s -p "Client-Key: " HUB_CLIENT_KEY
echo
printf 'header = "X-API-Key: %s"\n' "$HUB_CLIENT_KEY" | curl --config - \
  --include --request POST http://localhost:3001/api/ingest/v1/traces \
  --header 'Content-Type: application/json' --data '{"resourceSpans":[]}'
unset HUB_CLIENT_KEY
```

Der Header wird über stdin statt als Prozessargument an curl übergeben. Keine verbose Header-Diagnostik mit echten Keys in geteilten Logs verwenden. Ein HTTP-Erfolg bestätigt die Annahme durch die Pipeline, nicht bereits die dauerhafte Speicherung in ClickHouse.

### Typische Fehler

| Symptom                                   | Ursache / Prüfung                                                                                                                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **401 Unauthorized**                      | Key fehlt, Format ungültig, Hash unbekannt, Key widerrufen oder abgelaufen. Klartext-Key senden, nicht den Hash; nach Registry-Änderungen Backend neu starten. Eine Upstream-401 kann auch ein falsches internes Collector-Token bedeuten. |
| **415 Unsupported Media Type**            | Gateway erwartet JSON oder Protobuf über HTTP; `application/grpc` wird nicht akzeptiert. Protokoll auf `http/protobuf` setzen. Echte gRPC-Verbindungen können bereits mit Transportfehlern statt HTTP-415 scheitern.                       |
| **404**                                   | Signalpfad oder HTTP-Methode falsch. POST auf `/api/ingest/v1/{signal}` verwenden.                                                                                                                                                         |
| **400 / 413**                             | Leerer beziehungsweise ungültiger OTLP-Body oder Überschreitung des 8-MiB-Limits. SDK und Batchgrößen prüfen.                                                                                                                              |
| **503 / Export-Timeout**                  | Token fehlt, Collector nicht erreichbar oder Upstream-Verbindung fehlgeschlagen. Endpoint, Pods, Port-Forward und Netzwerkregeln prüfen.                                                                                                   |
| Service fehlt                             | Noch keine gespeicherten Daten, falsche Zuordnung, fehlende Berechtigung oder zu enger Zeit-/Umgebungsfilter. Exportintervalle und Batching berücksichtigen.                                                                               |
| Metriken sichtbar, keine Traces           | Meter-Provider erzeugt keine Spans. ActivitySource-Registrierung, Instrumentierung und Sampling prüfen.                                                                                                                                    |
| Port-Forward: `connection refused` im Pod | Prozess lauscht nicht am Zielport. Bind-Adresse, Container-Logs und tatsächlichen HTTP-Port prüfen; `containerPort` öffnet keinen Listener.                                                                                                |
| Pod: `CreateContainerConfigError`         | Secret oder erforderlicher Secret-Schlüssel fehlt. Vor Helm provisionieren.                                                                                                                                                                |
| Anmeldung scheitert                       | Org-Slug, Bootstrap-Benutzer und Passwort prüfen. Session-Cookie ist HttpOnly/Secure/SameSite=Lax: Hostnamen nicht mischen; bei Bedarf lokale HTTPS-Konfiguration verwenden.                                                               |

### CPU und Speicher beobachten

`cluster:deploy` installiert auch den auf Version 0.8.1 fixierten Metrics Server.
Für einen bestehenden Kind-Cluster kann er separat mit `yarn cluster:metrics`
installiert werden. Die Ausnahme `--kubelet-insecure-tls` gilt ausschließlich für
den lokalen Kind-Cluster mit seinen selbst erzeugten Kubelet-Zertifikaten.

- [x] Node-CPU und Speicher mit Kapazität, Allocatable, Betriebssystem und Runtime.
- [x] Pod- und Container-Verbrauch in mCPU und MiB; Details zeigen Requests,
      Limits, Image-ID, Readiness und Restarts.
- [x] Workload-Verbrauch aggregiert zugehörige Pods anhand von Namespace und Label-Selector.
- [x] Image-Ansicht aggregiert die Container des ausgewählten Namespace.
- [x] Fehlende oder über 90 Sekunden alte Samples bleiben unbekannt; ohne
      vollständige Container-Samples wird kein scheinbar vollständiger Gesamtwert angezeigt.

```bash
kubectl --context kind-observability top nodes
kubectl --context kind-observability top pods -n telemetry-hub --containers
```

Die Metrics API liefert aktuelle CPU-Auslastung und Memory-Working-Set. Disk,
Netzwerk und dauerhafte historische Infrastruktur-Metriken brauchen eine eigene
Collector-/Kubelet-Pipeline. Images verbrauchen selbst keine CPU; die Image-Ansicht
zeigt den Verbrauch ihrer laufenden Container. Nicht gesetzte Requests/Limits
werden als `—` dargestellt.

### Diagnose und Qualitätschecks

```bash
yarn logs:backend
yarn logs:collector
kubectl --context kind-observability -n telemetry-hub get events --sort-by=.lastTimestamp
yarn check:all
yarn build
```

Weitere Backend-Tests und Checks stehen in `apps/backend/package.json`. Keine Registry-Inhalte oder kompletten Secret-Manifeste in Diagnoseausgaben veröffentlichen.

### Repository-Orientierung

```text
apps/backend/                         NestJS Query-, Auth- und Ingestion-API
  src/modules/ingestion/              Client-Key-Prüfung und OTLP-Weiterleitung
  src/modules/auth/                   Benutzer, Teams, Sessions und SQLite
apps/frontend/                        React/Vite Dashboard
infra/charts/observability/            Helm-Chart, Collector und Netzwerkregeln
infra/kind/                           Cluster- und Image-Workflow
scripts/                              Repository-Werkzeuge einschließlich Graphify
graphify-out/                         Architekturkarte; Coverage vor Nutzung prüfen
```

### Vor einem produktiven SaaS-Betrieb

Vor einer externen Freigabe die [Sicherheitsgrenzen und offenen Deployment-Entscheidungen](architecture/security.de.md) prüfen.
