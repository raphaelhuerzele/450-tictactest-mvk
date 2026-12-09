# Auftrag 324-3 – Umsetzung Punkt für Punkt

Stand 09.12.2026. Grundlage ist der BBW-Auftrag 324-3, Version 261201-f61ba963.

Für **324-1** enthält das [Umgebungskonzept](environments.md) die Diskussionsantworten, die Matrix, die Szenarien A–D und die Git- und Ablaufdiagramme. Ergebnisse aus dem Plenum und dem Vergleich mit einer anderen Gruppe werden nach dem Unterricht ergänzt.

Für **324-2** dokumentieren die [Infrastruktur-Nachweise](environments-evidence.md) die Übernahme ohne Instanzersatz, getrennte States, den späteren Isolationsversuch und den automatischen Release nach staging. Die aktuelle Baseline belegt identische Artefakte auf beiden Instanzen. Der jetzt sichtbare STAGING-Hinweis ist Teil der Laufzeitkonfiguration.

## 1. Schutz von prod

- **Auf GitHub eingerichtet:** bestehender unabhängiger Mitarbeiter `bernedom` als Required Reviewer, Selbstfreigabe gesperrt und Admin-Bypass deaktiviert.
- Deployment-Ref darf `main` oder ein Tag `v*.*.*` sein. SemVer wird zusätzlich streng im Code geprüft. `main` ist für den manuellen Kontrollworkflow mit ausgewähltem Release-/Rollback-Tag erlaubt; ein Push auf main löst weiterhin keinen Deploy aus.
- Hotfix-Tags können ausserhalb von main liegen. Historische Workflows ohne die neue Credential-Scope-Kennung werden durch den aktuellen Deploy-Client abgewiesen. So dürfen sie das Freigaberegister nicht umgehen.
- Neue `DEPLOY_AWS_*`-Secrets wurden verschlüsselt getrennt in staging und prod gesetzt. Diese Namen vermeiden einen Fallback auf die älteren Repository-Secrets. Keine Secret-Werte sind Bestandteil dieser Abgabe.
- API-Nachweis: [prod-protection.json](evidence/324-3/prod-protection.json). Die Scripts sind zusätzlich lokal vorhanden; die Pipeline wird erst nach Review/Merge der Änderungen verbindlich aktiv.

## 2. Smoke und Umgebungsprüfungen

- Nach Installation: `smoke.mjs` prüft Frontend, Versionsmarker, Web-Konsole, Health und beide erwarteten Komponentenversionen per GET.
- Danach prüft `gradlew environmentTest` die Endpoints und den STAGING-Hinweis sowie auf prod den öffentlichen SSH-Port und die öffentliche Fehlerseite. JUnit meldet die Prüfungen der jeweils anderen Umgebung als übersprungen. XML- und HTML-Reports liegen im Workflow-Artefakt.
- Playwright prüft anschliessend die angezeigten Versionen und eine vollständige Partie. Auf staging kommen der sichtbare Hinweis, vier isolierte Sitzungen, Fehleingabe und Neustart hinzu. Die Partie hat heute keinen persistenten Datenstand.
- Alle Reports werden auch bei Fehlern als Actions-Artefakt mit Umgebungsname und Run-ID abgelegt.
- **Lokal ausgeführt:** HTTP-Fixture grün, absichtlich falsche Frontend-Version rot, korrigierte Erwartung wieder grün. XML-Nachweise sind ausdrücklich lokale Fixture-Reports.

## 3. Promotion

- `ops/approvals.json` ist ein versioniertes Freigaberegister. Es enthält anfänglich **keine** Freigabe. Fehlend, pending oder rejected bedeutet prod gesperrt.
- Technische Gates laufen vor der Environment-Freigabe und erneut nach dem Warten, bevor etwas installiert wird. Die prüfende Person findet Abnahme- und Run-Link in der Workflow-Zusammenfassung.
- Release-Job am korrekten Quellcommit, erfolgreicher staging-Run, reale Receipt-/Smoke-/Browser-/JUnit-Artefakte, Komponenten-Digests und 48-Stunden-Frist werden geprüft.
- Drei neue UAT-Personen, PO-Entscheidung, Fehlerliste und unabhängiger Reviewer bleiben echte menschliche Angaben. Die Pipeline prüft deren Vollständigkeit, erfindet sie jedoch nicht.
- Prod übernimmt die exakt auf staging geprüften Komponenten-Tags und Bytes. Änderungserkennung vergleicht je Komponente mit der tatsächlichen Version der Zielumgebung, nie mit dem zuletzt publizierten Release. Nach Installation wird der SHA-256 auch direkt auf EC2 geprüft.
- Manueller Deploy und Rollback benutzen dasselbe Register. `--force` umgeht kein Prod-Gate. Concurrency ist pro Umgebung getrennt.
- Alle Gate-Zuordnungen stehen im Testkonzept v2.1 und [quality-gates.md](quality-gates.md). Temporäre Credentials nach langer Wartezeit: siehe [deployment.md](deployment.md#324-3-credentials-nach-langer-freigabewartezeit).

## 4. Hotfix

- Release-Workflow lässt geprüfte Hotfix-Tags ausserhalb main zu. `hotfix-check.mjs` verlangt Basis gleich der aktuell laufenden Prod-Version, passenden Hotfix-Branch und keine Merge-Commits mit unfertigen Zweigen.
- Der neue Regressionstest wird auf die Basis kopiert und muss dort als echter Assertion-Fehler scheitern; auf dem Fix muss er bestehen. Ein Compiler-/Importfehler zählt nicht als Fehlerreproduktion. Logs liegen im Release-Report.
- Keine Abhängigkeit von GitHubs Latest: Deployment arbeitet mit expliziten Tags; ein Hotfix wird mit `--latest=false` publiziert.
- Changelog muss eine Sektion zur exakten Hotfix-Version enthalten. Nach Freigabe erhält prod nur das geprüfte Hotfix-Paar.
- Nach erfolgreichem Hotfix fordert die Pipeline den registrierten Staging-Wiederherstellungsrelease an und wartet auf dessen Nachtests. Die Rückführung des fachlichen Fixes nach main erfolgt per geprüfter PR; eine neue Feature-Abnahme ist nötig.
- Ausführbare Notfallanleitung: [deployment.md](deployment.md#324-3-hotfix-notfallanleitung).

## 5. Nachweis der fünf Cloud-Fälle

Diese Tabelle trennt ausgeführte lokale Prüfungen von noch fehlenden echten Release-/Freigabeläufen. Die neue Pipeline ist zur Begutachtung vorbereitet, nicht durch eine erfundene Freigabe aktiviert.

| Fall | Vorher staging / prod | Lokal nachgewiesen | Echter Cloud-Nachweis |
| --- | --- | --- | --- |
| 1 Normale Promotion | je Backend/Frontend 1.1.4, am 09.12.2026 über SSM bestätigt | identisches Artefaktpaar/Digests und vollständige Gate-Prüfung | offen: neuer Release, echte UAT, unabhängige Freigabe und Prod-Run |
| 2 Ablehnung und Überspringen | unverändert | rejected und unbekannt gesperrt; Delta gegen tatsächlichen Prod-Basisstand | offen: zwei neue Releases mit echten Abnahmeprotokollen aus 450-2 |
| 3 Fehlgeschlagenes Gate | unverändert | falsche Smoke-/Frontend-Version erzeugt Fehler; Promotion mit rotem Report wird verweigert | [Live-Smoke absichtlich rot](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48285222294), Erwartung 0.0.0 statt 1.1.4; kein behaupteter Deployment-Lauf |
| 4 Hotfix | unverändert | isolierte Basis-/Partitionslogik und Regression-Runner implementiert | offen: tatsächlicher Fehler, neue Regression, Hotfix-Release, Freigabe und Rückführung |
| 5 Rollback | unverändert | nur bekannt gutes Ziel mit frischer Incident-Freigabe erlaubt | offen: vorher tatsächlich freigegebenes Prod-Ziel, G5 und 5-Minuten-Nachtest |

Für die offenen Cloud-Fälle werden weder Tags noch Releases mit fiktiven UAT-Angaben angelegt. Zu jedem echten Lauf sind vorher/nachher, beide Komponenten, Commit/Digests, Run-URL, Prüfberichte und die beteiligten Personen nachzutragen. Die Freigabe wird nicht für den unabhängigen Reviewer angeklickt.

## Lokale Prüfungen

- Node-Policy-/HTTP-Tests: 12 erfolgreich.
- actionlint: alle Workflows syntaktisch und semantisch gültig.
- `gradlew check jar`: erfolgreich; bestehende Tests, Branch-Coverage, Mutation Testing und SonarLint enthalten. Neue Environment-Tests werden korrekt als Tests analysiert; null Sonar-Befunde.
- Environment-Fixture: fünf Tests grün; absichtlich falsche Frontend-Version verursacht genau einen Fehler; anschliessend wieder grün.
- Raw JUnit-Nachweise: [positiv](evidence/324-3/environment-positive.xml) und [bewusst negativ](evidence/324-3/environment-negative.xml).

Die PDF ist eine Aufgabenbeschreibung, keine Erlaubnis, menschliche Freigaben oder erfolgreich absolvierte Cloud-Szenarien zu simulieren. Ihre fachlichen Anforderungen wurden in den obigen Schritten umgesetzt beziehungsweise als noch nachzuweisend gekennzeichnet.


Aktuelle Baseline: Beide Umgebungen laufen mit Backend/Frontend 1.1.4, beide Dienste aktiv. Die tatsächlichen JAR- und Frontend-Archiv-Prüfsummen sind identisch. Belege: [staging](evidence/324-3/baseline-staging.json) und [prod](evidence/324-3/baseline-prod.json). Das ist eine aktuelle Bestandsaufnahme, kein neu ausgeführter Promotion-Fall.

Für den historischen Hotfix-Vergleichsfehler wurde der neue Regressionstest tatsächlich gegen die alte Funktion aus Commit 6ee11ca ausgeführt: [vorher rot](evidence/324-3/hotfix-regression-before.txt), [nachher grün](evidence/324-3/hotfix-regression-after.txt). Das belegt eine lokale Fehlerkorrektur, keinen behaupteten Hotfix-Deploy auf prod.

## Echte GitHub-Läufe am 09.12.2026

- [CI mit vollständigen Quality Gates erfolgreich](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48285078771).
- [Staging live: HTTP-Smoke, fünf JUnit-Umgebungsprüfungen und Playwright erfolgreich](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48285491678). Backend/Frontend 1.1.4, vier Sitzungen, vollständige Partie, Fehleingabe und Neustart belegt.
- [Absichtlich roter Live-Smoke](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48285222294): falsche Versionsanforderung 0.0.0; Folgeschritte übersprungen, keine Änderung an der Umgebung.
- Der erste positive Live-Versuch meldete einen tatsächlichen Connection Reset beim Java-Terminalabruf. Die Prüfsonde nutzt jetzt explizit HTTP/1.1 statt eines h2c-Upgrades; der Wiederholungslauf besteht. Das ist ein behobener Testclient-Befund, keine unterdrückte Assertion.
- [Draft-PR #11](https://github.com/raphaelhuerzele/450-tictactest-mvk/pull/11) enthält die Implementierung. Er wird nicht als unabhängig reviewed oder auf main aktiviert ausgegeben.

Raw-Nachweise: [Run-Metadaten](evidence/324-3/github-runs.json), [JUnit live](evidence/324-3/live-staging-positive.xml), [Smoke live](evidence/324-3/live-staging-smoke.json), [Browser live](evidence/324-3/live-staging-browser.json), [negativer Smoke live](evidence/324-3/live-staging-negative-smoke.json).

Die noch fehlenden vier weiteren bzw. vollständig kombinierten Deployment-Szenarien bleiben offen: Eine erfolgreiche lesende Prüfung des Bestands ersetzt keinen neuen, menschlich abgenommenen Release, Hotfix oder Rollback. Für den vollständigen Abschluss werden die bereits im Testkonzept verlangten drei UAT-Personen, PO-Bestätigung und unabhängige Freigaben benötigt. Die gültige AWS-Anmeldung ist inzwischen vorhanden und nicht mehr der Blocker.

## Nachprüfung mit den ZIP-Aufträgen

- Der [Live-Lauf vor der Konfigurationskorrektur](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48295340083) war beim Versions-Smoke grün und scheiterte anschliessend an TZ-U02. [JUnit-Bericht vor der Korrektur](evidence/324-3/staging-config-before.xml).
- Der STAGING-Hinweis wurde per SSM auf der bestehenden Staging-Instanz eingerichtet. Eine zweite Ausführung bestätigte die Wiederholbarkeit. [SSM-Nachweis](evidence/324-3/staging-banner-apply.json).
- Der [echte staging-Deployment-Lauf für v1.1.4](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48295530678) übersprang beide Installationen, weil die Zielversionen bereits aktiv waren. SHA-256, Smoke, JUnit und Browser bestanden. [Deployment-Beleg](evidence/324-3/staging-no-change-48295530678.json), [JUnit](evidence/324-3/staging-config-after.xml), [Browser](evidence/324-3/staging-browser-48295530678.json).
- Für einen echten Abnahmeentscheid steht eine [Protokollvorlage](abnahme/vorlage.md) mit Testauswahl und den geforderten Feldern bereit.
