> **Auftrag 324-3 (09.12.2026):** Promotion-Gates, prod-Schutz, Zielversionsvergleich, Smoke-/JUnit-Umgebungsprüfungen und isolierter Hotfix-Weg sind ergänzt. Punkt-für-Punkt-Stand und ehrliche Nachweisgrenzen: [docs/324-3-checkliste.md](docs/324-3-checkliste.md). Bedienung, Credentials, Hotfix und Rollback: [docs/deployment.md](docs/deployment.md). Echte UAT und unabhängige Freigabe sind keine automatischen Tests.
# 450-tictactest-mvk

## Webapp-Aufträge 324

Web-App: [Staging](http://44.207.49.34/) · [Prod](http://52.70.94.219/) (nur bei laufenden AWS-Lab-Instanzen erreichbar; der Schul-Webfilter kann die IPs blockieren).

Das unveränderte Release-JAR wird über ttyd auf EC2 im Browser gespielt. nginx liefert das getrennt versionierte Frontend aus. OpenTofu provisioniert die Infrastruktur; Releases installieren nur geänderte Komponenten über SSM und geprüfte GitHub-Release-Assets. Der Lab-Zugang ist zeitlich begrenzt.

- [Web-Konsole lokal und Versionsabfrage](docs/webkonsole.md)
- [Infrastruktur, manuelle/automatische Deployments, Secrets und Rollback](docs/deployment.md)
- [Prüfprotokoll der Webapp-Aufträge und AWS-Experimente](docs/webapp-nachweise.md)
- [Abschlussstand und aktuelle Cloud-Abnahme](docs/auftragsstatus.md)
- [Umgebungskonzept und Matrix: dev lokal, staging und prod in AWS](docs/environments.md)
- [Testkonzept mit Promotion-Gates](TESTKONZEPT.md#tests-und-freigaben-für-environments)
- [Ausführungsnachweise zu 324-1, 324-2 und 450-1](docs/environments-evidence.md)
- `infra/`: OpenTofu, `frontend/`: HTML/CSS/JS, `ops/`: Runtime und Betrieb, `scripts/web/`: Release-/Deploy-Werkzeuge

TicTacToe-Testprojekt für Modul 450 mit JUnit Jupiter, AssertJ, Pioneer, QuickTheories, parametrisierten Tests, JaCoCo, PITest, GitHub Actions und Dev Container. Der zusätzliche `PerfectPlayer` trifft optimale Entscheidungen und wird auf allen 4.520 erreichbaren nichtterminalen Spielstellungen geprüft.

## Lokal testen

```bash
chmod +x ./gradlew
./gradlew clean check
```

Nur Tests und Coverage-Report:

```bash
./gradlew clean test jacocoTestReport
```

`check` erzwingt mindestens **90 % Branch-Coverage** und führt zusätzlich PITest und den SonarLint-Java-Analyzer aus. Der Mutation-Report liegt unter `build/reports/pitest/index.html`, der Testreport unter `build/reports/tests/test/index.html` und der SonarLint-Bericht unter `build/reports/sonarlint/report.txt`. QuickTheories und Pioneer laufen automatisch mit den Unit-Tests.

Unter Windows mit JDK 25:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-25.0.1.8-hotspot'
$env:GRADLE_USER_HOME = "$env:USERPROFILE\.gradle"
.\gradlew.bat clean check jar --no-daemon
```

Den Stand jedes Bewertungspunkts und offene externe Prüfungen dokumentiert [AUFGABENPRUEFUNG.md](AUFGABENPRUEFUNG.md).

Der HTML-Report liegt unter:

```text
build/reports/jacoco/test/html/index.html
```

Das Testkonzept ist in [`TESTKONZEPT.md`](TESTKONZEPT.md) dokumentiert.

Der Anwendungs-Releaseprozess ist in [`RELEASE.md`](RELEASE.md) beschrieben; die Änderungen der Versionen stehen in [`CHANGELOG.md`](CHANGELOG.md).

Ein ausführbares JAR kann lokal so erstellt und gestartet werden:

```bash
./gradlew clean check jar -PreleaseVersion=1.0.0
java -jar build/libs/tictactest-1.0.0.jar
```

## Automatisierung

- `.github/workflows/ci.yml`: Tests + JaCoCo + 90-%-Branch-Gate + PITest + SonarLint; sämtliche Reports als Build-Artefakt.
- `.github/workflows/coverage-pages.yml`: Coverage-Zeitreihe und vollständiger JaCoCo-Report auf `gh-pages`.
- `.github/workflows/release.yml`: Getaggte Anwendungsversion testen und als GitHub Release mit ausführbarem JAR veröffentlichen.
- `.github/workflows/devcontainer-ci.yml`: Tests im zuletzt freigegebenen Dev-Container-Image.
- `.github/workflows/devcontainer-release.yml`: Versionierten Dev Container bauen, testen, veröffentlichen und einen Update-PR erstellen.

## Dev Container

In VS Code:

1. Docker starten.
2. Erweiterung **Dev Containers** installieren.
3. Repository öffnen.
4. `Dev Containers: Reopen in Container` ausführen.

Die Container-Definition liegt in `.devcontainer/Dockerfile` und verwendet Alpine Linux, Java 25 sowie den Benutzer `vscode` mit UID/GID `1000:1000`. Nach dem ersten Release verwendet `.devcontainer/devcontainer.json` einen exakt versionierten, freigegebenen GHCR-Tag. Der vollständige Versionierungs- und Freigabeprozess ist in [`DEVCONTAINER_RELEASE.md`](DEVCONTAINER_RELEASE.md) dokumentiert.

## Coverage auf GitHub Pages

Die GitHub-Pages-Veröffentlichung ist für den Branch `gh-pages` aktiviert. Der Workflow **Coverage time series** ergänzt bei jedem Push auf `main` die Messreihe und veröffentlicht den vollständigen JaCoCo-Report:

https://raphaelhuerzele.github.io/450-tictactest-mvk/

## Dev-Container-Image

Freigegebene Versionen werden unter folgendem Namen publiziert:

```text
ghcr.io/raphaelhuerzele/450-tictactest-mvk-devcontainer:vMAJOR.MINOR.PATCH
```
