# Telemetry Hub

## Stack und Modulgrenzen

- Dieses Monorepo verwendet Node.js 24 und Yarn Classic 1.22.22 mit Workspaces unter `apps/*`. Die TypeScript-, ESLint- und Prettier-Grundlagen liegen im Root. TypeScript 6 liefert die API für das Linting, der native TypeScript-7-Compiler prüft und baut die Apps.
- `apps/frontend/src/app` bindet Router, App-Shell und Provider ein. `features` enthält die fachlichen Seiten, Hooks und API-Adapter. `shared` hält wiederverwendbare Hooks, Komponenten, Typen und Telemetrie-Helfer. `components/ui` enthält Radix-basierte UI-Primitives. Nutze React 19, React Router, Vite, Tailwind und die vorhandene i18next-Integration. Halte den Alias `@/` in Vite und TypeScript auf `src` abgestimmt.
- `apps/backend/src/app.module.ts` verdrahtet NestJS 12 und Express. `auth` verwaltet Sitzungen, Organisationen, Teams und den Servicekatalog, `ingestion` prüft Client-Keys und leitet OTLP weiter, `telemetry` liest Logs, Traces, Metriken und Services aus ClickHouse, `monitors` wertet Regeln aus und verwaltet Benachrichtigungen, `health` und `infrastructure` liefern Betriebsstatus. `PlatformStore` besitzt die SQLite-Verbindung für die Kontrolldaten.
- `infra/kind` und das Helm-Chart unter `infra/charts/observability` sind maßgeblich für den lokalen Betrieb von Backend, OpenTelemetry Collector und ClickHouse. Das React-Frontend läuft mit Vite auf dem Host und erreicht das Backend über `VITE_BACKEND_URL`. `yarn dev:frontend:demo` und `yarn test:frontend:smoke` verwenden eine lokale Test-API und benötigen weder Docker noch Kubernetes. Der [Architekturindex](docs/architecture/README.md) und das [Betriebshandbuch](docs/operations.md) beschreiben den Datenfluss und die Laufzeitgrenzen.

## Engineering-Standards

- **Frontend-Designsystem.** Verwende die Vorgaben in [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) für semantische Tokens, UI-Primitives, Seitenlayouts, Tabellen und Diagramme. Dokumentiere begründete Ausnahmen am betroffenen Einsatzort.

- **Lesbarkeit und Naming.** Verwende fachliche, aussagekräftige Namen, explizite Abhängigkeiten und lokale, möglichst unveränderliche Daten. Folge den Konventionen des betroffenen Moduls, einschließlich `kebab-case` für neue TypeScript-Dateien, `PascalCase` für Komponenten und Typen sowie `camelCase` für Funktionen. Beurteile Methoden nach Verantwortung, Kohäsion und Komplexität. Kommentare erklären Gründe und Invarianten.
- **Clean Architecture und SOLID.** Richte Abhängigkeiten auf die jeweils stabilere fachliche Schnittstelle aus. Halte pure Regeln und Zustandsübergänge von HTTP, Datenbank, UI und SDKs frei. Verdrahte austauschbare Adapter an Modulgrenzen, etwa die vorhandenen Monitor-Signaladapter, Repository- und Notifier-Verträge. Halte Verträge klein, bewahre ihre Semantik beim Austausch einer Implementierung und erweitere vorhandene Schnittstellen nur bei konkretem Bedarf. Bevorzuge Komposition und direkte, nachvollziehbare Aufrufe.
- **Abhängigkeiten.** Frontend-Features nutzen UI-Primitives, `shared` und vorhandene fachliche Verträge. Neue gemeinsame Bausteine dürfen weder Feature- noch App-Module importieren. Verdrahte benötigte Feature-Dienste an der konsumierenden Grenze. Die Apps kommunizieren über HTTP/SSE und importieren keinen Quellcode aus dem anderen Workspace. Im Backend gehören NestJS-Provider und bereits exportierte Modulgrenzen in die Verdrahtung. Vermeide neue Importzyklen und direkte Zugriffe auf fremde Speicherimplementierungen.
- **Frontend.** Verwende den gemeinsamen Axios-Client für HTTP und den EventSource-Adapter für SSE. Bewahre Sitzungs- und Filtersemantik sowie teilbare URL-Zustände. Halte Darstellung, Datenzugriff und fachliche Transformation auseinander. Räume asynchrone Effekte auf und schütze Ansichten vor verspäteten Antworten. Zeige Lade-, Leer- und Fehlerzustände explizit.
- **Backend und Daten.** Validiere Eingaben an Controller-, DTO- oder Middleware-Grenzen. Leite den Mandanten aus der verifizierten Anfrage ab, verwende parametrisierte ClickHouse- und SQLite-Abfragen sowie bestehende Scope-Helfer. Bewahre Zeitfenster, Limits und Stale-Write-Schutz. Verwende `withImmediateTransaction` für zusammengehörige synchrone SQLite-Schreibvorgänge und kläre die Transaktionsgrenze beim Aufrufer. Übersetze bekannte Fehler an der Schnittstelle in passende Antworten, behandle Ressourcen im Fehlerpfad und verhindere die Ausgabe von Secrets, internen Details und sensiblen Telemetriedaten.
- **Refactoring und Abhängigkeitspflege.** Sichere bestehendes Verhalten mit vorhandenen oder gezielten Charakterisierungstests. Arbeite in kleinen, reversiblen Schritten. Konsolidiere belegte Duplikate und entferne nur nachweislich ungenutzten Code. Führe gemeinsame Abstraktionen, Werkzeuge und Bibliotheken bei konkretem Nutzen ein. Räume unmittelbar betroffene Stellen auf und halte fachfremde Änderungen aus dem Diff.
- **Tests.** Schreibe für relevante Fehler einen Regressionstest, der vor dem Fix fehlschlägt. Nutze schnelle, deterministische Unit-Tests für Regeln und Fehlerpfade, HTTP-/Vertragstests für die API und Browsertests für Nutzerabläufe. Verwende isolierte Fixtures und Datenbanken. Prüfe beobachtbares Verhalten und wichtige Randfälle. Nutze Coverage zur Orientierung, ohne pauschale Zielwerte festzulegen.
- **Dokumentation und Entscheidungen.** Aktualisiere bei Vertrags-, Architektur- oder Betriebsänderungen die zugehörigen Referenzen und diese Datei. Dokumentiere bedeutende Entscheidungen bei Bedarf als ADR mit Kontext, Alternativen, Begründung und Folgen. Halte Aufgaben, Einzelaudits und temporäre Pläne außerhalb der dauerhaften Anweisungen.

## Qualitätsprüfungen und Definition of Done

| Prüfung | Befehl und Umfang |
| --- | --- |
| Installation | `yarn install --frozen-lockfile` mit Node 24 |
| Lint und Format | `yarn lint`, `yarn format:check`. `yarn format` schreibt nur die im Root-Script erfassten Dateien. |
| Typen | `yarn check:all` für beide Apps, `yarn check:config` für die Vite-Konfiguration |
| Build | `yarn build` für NestJS/esbuild und React/Vite |
| Tests | `yarn test:backend`, `yarn test:integration`, `yarn test:frontend`, `yarn test:onboarding`, `yarn test:infra`, `yarn test:setup`. Nach einem Backend-Build kann `yarn workspace backend test:integration:compiled` den bestehenden Build prüfen. |
| Gesamtlauf und Coverage | `yarn verify` bündelt die normalen Prüfungen. `yarn test:coverage` misst Backend-Quelltests. |
| Abhängigkeiten | `yarn check --verify-tree` prüft den installierten Baum. `yarn audit --summary` benötigt Registry-Zugriff. Prüfe gemeldete Paketpfade und Laufzeitrelevanz. |
| Laufzeit | [.github/workflows/verify.yml](.github/workflows/verify.yml) definiert Image-Builds, Proxy- und Container-Smoke-Tests sowie den OTLP-End-to-End-Lauf. Der [Betriebsleitfaden](docs/operations.md) beschreibt `TEST_BROWSER` und den optionalen ClickHouse-Test mit `TEST_KIND_CLICKHOUSE=1` in einem isolierten Kind-Cluster. |

- Prüfe fachliche Korrektheit, Randfälle, Rückwärtskompatibilität, Modulgrenzen, Komplexität, Duplikate, Dependency-Drift und einschlägige Sicherheitsrisiken im Diff. Halte zusätzliche Abhängigkeiten und Abstraktionen begründet.
- Führe gezielte Tests während der Arbeit aus. Schließe mit den relevanten Qualitätsprüfungen und `git diff --check` ab. Halte vorbestehende Fehler, ausgelassene Prüfungen und die daraus folgende Unsicherheit fest.
- Schütze die bestehenden Sicherheitskontrollen und Qualitätsgates. Unterdrücke keine Fehler, deaktiviere keine Tests und überschreibe keine Nutzeränderungen. Hole bei wesentlichen Änderungen an Architektur, öffentlichen Verträgen, Datenhaltung, Sicherheit, Geschäftsabläufen oder Kompatibilität, bei großen Dependency-Wechseln und bei irreversiblen Aktionen vorher die Freigabe ein. Commit und Push erfolgen nur auf ausdrücklichen Auftrag.

## Frontend Alignment

### Task-Oriented Execution Model
- Behandle jede Anforderung als expliziten, nachverfolgbaren Task mit einer stabilen ID (z. B. TASK-MONO-1.1) und Checklisten.
- Gruppiere die Ausgaben unter den vorgegebenen Überschriften, um die Rückverfolgbarkeit zu gewährleisten.
- Erzeuge alle Berichte in strukturierter Markdown-Form. Code-Snippets gehören ausschließlich in Fenced Code Blocks.

### Core Tasks
- **Architektur-Harmonisierung**: Identifikation und Beseitigung redundanter Implementierungen (z. B. doppelte HTTP-Clients, unterschiedliche State-Management-Ansätze, konkurrierende UI-Komponenten).
- **Konfigurations-Vereinheitlichung**: Konsolidierung von Tooling-Konfigurationen (TypeScript, Vite/Webpack, ESLint, Prettier, Tailwind/CSS) auf Monorepo-Ebene (Root).
- **Dependency Alignment**: Aufspüren von Versionskonflikten (Dependency Drift) zwischen Applikationen und Erstellung einer Single Source of Truth (z. B. über pnpm/npm/yarn workspaces).
- **Komponenten-Extraktion**: Identifikation von UI-Mustern, die in eine geteilte, interne Komponenten-Bibliothek (`packages/ui` oder `shared/components`) überführt werden müssen.

---

### Task Workflow

#### 1. Ist-Analyse & Audit (Phase 1)
- **TASK-MONO-1.1**: Analysiere den Graphify-Wissensgraphen (`graph.json`), um die Import-Pfade aller Frontend-Apps zu kartografieren. Identifiziere architektonische "Inseln" (isolierte Apps) und "Schwachstellen" (zirkuläre Abhängigkeiten).
- **TASK-MONO-1.2**: Scanne die Konfigurationsdateien (`package.json`, `tsconfig.json`, `eslint.config.js`) aller Frontend-Projekte und liste Abweichungen in den Abhängigkeiten und Versionen auf.
- **TASK-MONO-1.3**: Dokumentiere die genutzten Core-Technologien (z. B. Framework-Versionen, Styling-Ansätze) und markiere Wildwuchs (z. B. App A nutzt Axios, App B nutzt Fetch, App C nutzt React Query).

#### 2. Harmonisierungs-Strategie (Phase 2)
- **TASK-MONO-2.1**: Erstelle eine Ziel-Architektur (Target State) für das gesamte Frontend im Monorepo.
- **TASK-MONO-2.2**: Entwerfe eine schrittweise Roadmap zur Migration, priorisiert nach dem Risiko von Regressionsfehlern (niedrigstes Risiko zuerst).
- **TASK-MONO-2.3**: Definiere die Struktur für geteilte Pakete (z. B. `packages/shared-utils`, `packages/ui-components`, `packages/api-client`).

#### 3. Inkrementelle Ausführung & Refactoring (Phase 3)
- **TASK-MONO-3.1**: Isoliere Konfigurationen. Verschiebe globale Regeln (Linting, Formatter) in den Monorepo-Root und lasse App-Konfigurationen davon erben.
- **TASK-MONO-3.2**: Extrahiere gemeinsam genutzte Komponenten oder Funktionen schrittweise. Bevorzuge für das einzige Frontend dessen vorhandenen `shared/`-Ordner. Ein Workspace-Paket braucht mehrere tatsächliche Verbraucher oder eine eigenständige Paketgrenze.
- **TASK-MONO-3.3**: Aktualisiere die Import-Pfade der Verbraucher auf den gemeinsamen Baustein.
- **TASK-MONO-3.4**: Stoße genau eine Graphify-Aktualisierung (`yarn graph:update`) am Ende eines zusammenhängenden Refactoring-Blocks an. Wiederhole sie innerhalb des Blocks nur, wenn eine konkrete Abhängigkeitsfrage anders nicht geklärt werden kann.

#### 4. Validierung & Qualitäts-Check (Phase 4)
- **TASK-MONO-4.1**: Verifiziere das Monorepo-Build-Verhalten. Alle Frontend-Anwendungen müssen fehlerfrei und ohne Typsicherheits-Warnungen kompilieren.
- **TASK-MONO-4.2**: Überprüfe die Testabdeckung der migrierten und geteilten Komponenten.
- **TASK-MONO-4.3**: Messe die Reduktion von Code-Duplikaten und die Verringerung der Graphen-Komplexität im Vergleich zum initialen Audit.

---

### Frontend Alignment Task Checklist
Prüfe für den betroffenen Bereich:
- [ ] Geteilte Basiskonfigurationen (TSConfig, ESLint) sind im Root verankert und werden von den Apps erweitert.
- [ ] Gemeinsam genutzte Core-Bibliotheken haben abgestimmte Versionen. Bewusst getrennte Toolchain-Rollen sind dokumentiert.
- [ ] Redundante Drittanbieter-Bibliotheken für denselben Einsatzzweck (z. B. zwei verschiedene Datums-Bibliotheken) sind auf ein einziges Paket konsolidiert.
- [ ] Extrahierte Komponenten sind zustandslos (stateless/pure) oder nutzen ein klar definiertes, injizierbares Interface.
- [ ] Der Importgraph führt von Verbrauchern zu gemeinsamen Bausteinen. Der Diff fügt keine Zyklen hinzu und bekannte Ausnahmen werden dokumentiert.
- [ ] Alle Pfad-Aliase (z. B. `@/components/`) sind monorepo-weit einheitlich und kollidieren nicht mit Workspace-Packages.

## Integration mit Graphify
- Nutze vor jedem zusammenhängenden Refactoring-Block einmal die Datei `graphify-out/graph.json`, um God Nodes und Projektabhängigkeiten zu prüfen (TASK-PRE.1).
- Verwende gezielte Tests während des Blocks und führe die vollständige relevante Testsuite sowie den Build einmal am Blockende aus.
- Installiere oder aktiviere keinen automatischen Graphify-Post-Commit-Hook. Graphify-Aktualisierungen werden bewusst und manuell am Blockende ausgeführt.

## Git Push Hygiene
- Prüfe vor jedem Push den vollständigen Commit- und Working-Tree-Umfang auf unbeabsichtigte oder rein generierte Dateien.
- Behandle `graphify-out/` als lokal erzeugten Arbeitsstand. Stage oder pushe daraus standardmäßig keine Dateien, einschließlich `graph.json`, Memory, Reports, HTML, Caches und datierter Backups.
- Nimm Graphify-Artefakte nur auf ausdrücklichen Wunsch in einen Commit auf.
- Prüfe vor jedem Push zusätzlich den ausgehenden Commit-Bereich (`origin/<branch>..HEAD`) auf Dateien unter `graphify-out/` und entferne sie vor dem Push aus den ausgehenden Commits.
- Pushe nur bei sauberem Working Tree und nachdem Build, Tests und `git diff --check` erfolgreich waren.
