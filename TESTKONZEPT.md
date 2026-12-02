# Testkonzept – TicTacTest

## Ziel und Abgrenzung

Die ursprüngliche Spiellogik und das Verhalten der vorhandenen Spieler bleiben unverändert; hinzu kommen lediglich begründete Sonar-Ausnahmen für Konsolenausgabe und die feste main-Signatur. Ergänzt wird ein optimaler `PerfectPlayer`. Tests prüfen normale Spiele, Grenzfälle, Konsoleninteraktion, unveränderte Eingabebretter und optimale Spielentscheidungen. Mockingframeworks werden nicht verwendet.

## Werkzeuge

| Werkzeug | Stabile Version | Verwendung |
| --- | --- | --- |
| JUnit Jupiter / Platform | 6.1.3 | Unit-Tests, MethodSource, CsvSource, EnumSource, ValueSource |
| AssertJ | 3.27.7 | Fluent Assertions auf Ergebnisse, Arrays, Ausgaben und Exceptions |
| JUnit Pioneer | 2.3.0 | `@StdIo` und `StdOut` für isolierte Ein-/Ausgabetests |
| QuickTheories | 0.26 | Zusätzliches Testingframework: generierte Spielbretter und Properties |
| JaCoCo | 0.8.15 | HTML-, XML-, CSV-Reports und mindestens 90 % Branch-Coverage |
| Gradle-PITest-Plugin | 1.19.0 | Automatisiertes Mutation Testing |
| PITest / JUnit-Adapter | 1.30.1 / 1.2.3 | Mutation der Produktionsklassen und Ausführung der Jupiter-Tests |
| SonarLint Core / SonarJava | 12.2.0.87867 / 8.45.0.59462 | Statische Prüfung aller Java-Produktions- und Testdateien |

Versionen wurden am 25.10.2026 anhand von Maven Central und dem Gradle Plugin Portal geprüft. Milestone- und RC-Versionen werden nicht als stabile Releases verwendet. JUnit 6 behält die Jupiter-API und deren Paketnamen bei; die Tests verwenden weiterhin `org.junit.jupiter`.

## Testdaten und Struktur

`TicTacToeFixtures` stellt ein volles Unentschieden-Brett und eine Factory für Gewinnlinien bereit. `QueuePlayer` ist ein handgeschriebenes, deterministisches Test-Double für vollständige Partien. Die Produktion benötigt weder diese Hilfsstrukturen noch Testbibliotheken.

Alle Tests laufen ohne Benutzereingaben. Pioneer verwaltet und restauriert die Standardstreams; es gibt kein manuelles `System.setIn`. Die Tests laufen sequenziell im Testprozess, damit Konsolentests nicht gegenseitig ihre Streams verändern.

## Testfälle

| Bereich | Abgedeckte Fälle |
| --- | --- |
| Stone | Gegenspieler für beide Farben, zweimaliges Wechseln ergibt ursprüngliche Farbe |
| Gewinnerkennung | Alle acht Gewinnlinien für beide Farben; leeres Brett; Unentschieden; jedes fehlende und gegnerische Feld einer Gewinnlinie |
| GreedyPlayer | Jedes mögliche erste freie Feld; volles Brett; keine Veränderung der Eingabe |
| Spielschleife | Identische Spielerinstanzen; negative und zu große Positionen einschließlich Integer-Grenzen; belegtes Feld; Farbwechsel; defensive Kopien |
| Spielende | CROSS-Sieg, CIRCLE-Sieg, Unentschieden; Sieg beim neunten Zug hat Vorrang vor Unentschieden; keine zusätzlichen Züge nach Sieg |
| Darstellung | Exakte ANSI-Sequenzen, X/O, freie Feldnummern, Abstände und Zeilenumbrüche |
| HumanPlayer | Mehrere aufeinanderfolgende Eingaben, beide Farben im Prompt, exakte Ausgabe, nichtnumerische Eingabe |
| Programmeinstieg | Vollständige Konsolenpartie über `main` und Pioneer |
| PerfectPlayer | Sofort gewinnen und Verlust blockieren für beide Farben; perfektes Spiel gegeneinander ergibt Unentschieden; Nullargumente, falsche Brettgröße, volles und bereits gewonnenes Brett |

## Vollständige Prüfung des perfekten Spielers

`PerfectPlayer` verwendet Negamax: Jeder mögliche Zug erhält den Wert Gewinn, Unentschieden oder Verlust aus Sicht des ziehenden Spielers. Der Spieler wählt einen Zug mit maximalem Wert und arbeitet auf einer Kopie des Eingabebretts.

`PerfectPlayerTest` prüft **alle 4.520 legal erreichbaren, nichtterminalen Spielstellungen**, unabhängig davon, wie die vorherigen Spieler gezogen haben. Dadurch werden auch Stellungen geprüft, die der perfekte Spieler selbst nie herbeiführen würde.

Die Referenz ist unabhängig implementiert: zwei Integer-Bitboards, acht Gewinnmasken und ein Minimax-Algorithmus, der aus Sicht von CROSS maximiert und aus Sicht von CIRCLE minimiert. Die Referenz ruft weder die Produktions-Gewinnerkennung noch die Produktions-Suche auf. Für jede Stellung wird geprüft:

1. Der gewählte Index liegt zwischen 0 und 8 und das Feld ist frei.
2. Das Eingabebrett bleibt unverändert.
3. Der gewählte Zug erhält denselben spieltheoretischen Wert wie die optimale Referenzentscheidung.

Das ist stärker als einzelne Beispielpartien und prüft neben Unbesiegbarkeit auch das Nutzen erzwingbarer Siege.

## Zusätzliches Framework: QuickTheories

`BoardPropertiesTest` führt zwei Properties mit jeweils 1.000 Beispielen und festen Seeds 450 und 451 aus. Ein ternär kodierter Wert erzeugt ein Brett aus dem Raum aller 3^9 Belegungen. Die Stichproben sind reproduzierbar; sie sind keine vollständige Enumeration.

- GreedyPlayer wählt stets das erste freie Feld oder wirft bei vollem Brett die erwartete Exception; das Brett bleibt unverändert.
- Gleichzeitiges Vertauschen beider Farben erhält die Gewinnlinien für die jeweils vertauschte Farbe.

Diese Properties benötigen keine legalen Spielhistorien, weil sie lokale Brettfunktionen prüfen. Die Legalität vollständiger Partien wird separat geprüft.

## Coverage und Mutation Testing

`check` hängt sowohl von `jacocoTestCoverageVerification` als auch von `pitest` ab. Das JaCoCo-Gate verwendet explizit `BRANCH`, `COVEREDRATIO`, mindestens `0.90`; keine Produktionsklasse ist ausgeschlossen.

PITest mutiert die Produktionsklassen mit dem standardmäßigen Mutatorensatz. HTML- und XML-Ausgaben haben feste Pfade. Es werden keine Methoden oder Klassen ausgeschlossen. Ein vollständig grüner Basistestlauf ist Voraussetzung für Mutation Testing. Die Aufgabe nennt keinen Mindest-Mutationsscore; der tatsächliche Score steht im Prüfprotokoll.

## SonarLint-Prüfung

`check` führt außerdem `sonarLint` aus. Ein kleiner Build-Adapter unter `tools/sonarlint/` verwendet die offiziellen SonarLint-Core- und SonarJava-Artefakte, aktiviert die 608 standardmäßig aktiven Java-Regeln und analysiert alle elf Java-Dateien unter `src/main`, `src/test` und `tools/sonarlint` mit Java-25-Binaries und vollständigem Test-/Tool-Classpath. Auch der Adapter selbst wird analysiert. Er ist ein separates Source Set und wird nicht in das Spiel-JAR aufgenommen. Er benötigt keinen Sonar-Server und überträgt keinen Quellcode an einen Analyse-Service.

Jeder gemeldete Befund sowie fehlgeschlagene Dateianalysen lassen den Build scheitern; ein nicht geladenes Java-Plugin oder eine leere Regelmenge ebenfalls. Der Bericht liegt unter `build/reports/sonarlint/report.txt` und wird automatisch von CI archiviert. Die Befunde wurden nicht durch pauschale Regeldeaktivierung ausgeblendet. Drei methodenspezifische, kommentierte Ausnahmen bleiben bewusst bestehen:

- `java:S106` in `HumanPlayer.play` und `TicTacToeMain.play`: stdout ist die Benutzerschnittstelle dieses Konsolenspiels; ein Diagnose-Logger wäre hier nicht passend.
- `java:S1172` in `TicTacToeMain.main`: der standardisierte Programmeinstieg benötigt keine Argumente.

Das Ergebnis bezieht sich auf diese dokumentierten Standardregeln. Eine abweichende schulische Connected-Mode-Regelkonfiguration müsste zusätzlich geprüft werden.

## Tests und Freigaben für Environments

Ergänzung vom 02.12.2026 zur ersten Hälfte des Environments-Auftrags. Das [Umgebungskonzept mit Matrix](environments.md) definiert Dev, Staging und Prod sowie ihre Verantwortlichkeiten. Die folgende Matrix ist die verbindliche Vorgabe für die spätere Promotion-Pipeline. Aktuell sind CI, Release-Build und Deploy-Prüfungen nur für `lab` automatisiert; getrennte Dev-/Staging-/Prod-Gates und Reviewer-Freigaben sind noch nicht eingerichtet.

### Test- und Gate-Matrix

| Stufe / Übergang | Pflichtprüfung und messbares Bestehenskriterium | Nachweis / Entscheidung |
| --- | --- | --- |
| Commit / PR → main | Java-Tests einschließlich QuickTheories erfolgreich, mindestens 90 % Branch-Coverage, PITest-Lauf erfolgreich, SonarLint ohne Befunde; Tests der Release-Änderungserkennung erfolgreich | CI-Reports und Review; fehlgeschlagene Pflichtprüfung verhindert die Freigabe |
| main → Release / Dev | Release-Tag gehört zu main; Changelog vorhanden; vollständiger Release-Build grün; ausführbares JAR gewinnt die Smoke-Partie; JAR, Frontend-ZIP und SHA256SUMS vorhanden und Digests korrekt | Release-Workflow und Asset-Manifest; danach automatische Bereitstellung des Release in Dev vorgesehen |
| Dev → Staging | Deploy ohne Infrastruktur-Neuerstellung; jede geänderte Komponente meldet exakt ihre Zielversion; getrennte Frontend-/Backend-Konfiguration funktioniert; JAR-Smoke und HTTP-Prüfungen bestehen | Dev-Deploy-/Testlauf, getestetes Komponentenpaar und Freigabe der testverantwortlichen Person |
| Staging → Prod | Öffentlicher Browser-E2E mit Zielpaar: vollständige Partie bis zum erwarteten Sieger, vier getrennte Sitzungen, ungültige Eingabe beendet nur die Partie, Neustart erzeugt ein frisches Spiel; keine UI-Fehleranzeige; relevante Selektions-/Fehler-/Rollback-Prüfungen bestanden; keine offenen blockierenden Fehler | JSON, Screenshot, Komponenten-Digests und dokumentierte Abnahme; unabhängiger Required Reviewer für Prod |
| Prod nach Deployment | HTTP-Versionen entsprechen dem freigegebenen Paar, Frontend und Terminal erreichbar, eine vollständige Smoke-Partie erfolgreich | Prod-Deployment-/Smoke-Protokoll; Fehler führt zum dokumentierten Rollback und sperrt weitere Promotion |

Ein erfolgreicher PITest-Lauf ist erforderlich; es existiert derzeit kein zusätzlich erzwungener Mindest-Mutationsscore. Der tatsächlich gemessene Score wird mitgeführt. Historische Werte wie 100 % Branch-Coverage oder 78/78 erkannte Mutationen sind Nachweise eines bestimmten Laufs und ersetzen keine Prüfung des aktuellen Kandidaten.

### Selektive Deployments und Kompatibilität

| Änderung / Fall | Erwartung und Prüfung |
| --- | --- |
| Nur Frontend | Neues Frontend, Backend-Version und Dienst-Startzeit unverändert; Infrastruktur-Konfiguration bleibt erhalten; gemeinsam aktives Paar besteht Browser-E2E |
| Nur Backend | Neues Backend, Frontend-Version und aktive Frontend-Dateien unverändert; exakte Backend-Version und Spiel prüfen |
| Beide Komponenten | Beide Zielversionen installiert; gemeinsame Browser-Abnahme besteht |
| Nur Dokumentation oder Tests | Keine App-Komponente deployt; ein main-Push erzeugt kein Deployment |
| Zielumgebung hat Releases ausgelassen | Gegen ihre tatsächlich aktiven Backend-/Frontend-Tags vergleichen; alle relevanten Änderungen seit diesen Ständen berücksichtigen; bei unklarem Iststand beide Komponenten explizit installieren |

Die bestehenden Node-Tests prüfen die Pfadklassifikation, ersten Release, vorherigen stabilen Release und erzwungenen Rollback. In der künftigen Mehrumgebungs-Pipeline kommen Integrationstests für ausgelassene Releases und unterschiedlich alte Komponentenstände hinzu. Eine neue Freigabe gilt immer für das genaue Paar und die Digests, nicht pauschal für einen Frontend- oder Backend-Tag.

### Fehlerfälle und Wiederherstellung

Vor der ersten Prod-Promotion sowie bei Änderungen an Installer, Workflow, Berechtigungen oder Konfiguration werden die betroffenen folgenden Fälle in Staging geprüft:

- Falscher Digest oder nicht startbares JAR: Abbruch vor Aktivierung, vorherige Version und aktiver Dienst bleiben erhalten.
- Abgewiesene AWS-Credentials: Abbruch vor App-Änderungen, verständliche Fehlermeldung; nach Erneuerung denselben Release ohne Neubau erneut deployen.
- Versionsabweichung oder Timeout: Workflow rot, keine Weiterpromotion; bei bereits erfolgter Aktivierung letzte freigegebene Version wiederherstellen und erneut prüfen.
- Frontend-Archiv enthält entfernte Dateien nicht mehr: Sie werden nicht weiter ausgeliefert; die von OpenTofu gelieferte `config.js` bleibt unverändert.
- Zwei Deployments auf dieselbe Umgebung: serialisierte Ausführung; kein konkurrierender Versionswechsel. Backend-Neustarts dürfen laufende Spiele beenden und müssen bei der Freigabe berücksichtigt werden.
- Rollback vom aktuellen zum vorherigen freigegebenen Paar: beide Versionen und Browserfunktion korrekt, gleiche Instanz und kein Infrastruktur-Apply; Ausgangsstand und Wiederherstellungsdauer protokollieren.
- Infrastruktur-Neustart oder Wiederaufbau: gleiche Version nach Boot; nach Instanzersatz Outputs aktualisieren und dieselben freigegebenen Assets erneut bereitstellen. Solche destruktiven Experimente erfolgen ausschließlich in einer dafür vorgesehenen Testumgebung.

Ein blockierender Fehler ist insbesondere ein nicht spielbarer Kandidat, falsche Version oder Prüfsumme, verlorene Umgebungskonfiguration, fehlgeschlagener Pflichtlauf oder ein sicherheitsrelevanter Befund. Fehlende Testergebnisse gelten als nicht bestanden. Ein manueller Reviewer darf ein rotes Pflichtgate nicht durch bloßes Bestätigen ersetzen.

### Promotion-Protokoll und Freigabe

Für jede Promotion werden Quellcommit, Release-/Komponenten-Tags, SHA-256-Digests, Ausgangs-/Zielumgebung, tatsächlicher Vorher-/Nachher-Stand, CI-/Deploy-/Testlinks, Zeitpunkt und freigebende Person festgehalten. Bei Fehlern gehören Fehlerursache, letzter guter Stand und Rollback-Ergebnis dazu. Ein neuer Build oder eine Veränderung der Assets hebt frühere Freigaben auf; Staging und Prod erhalten immer dieselben bereits geprüften Bytes.

In der heutigen Implementierung sind `build/deployment/result.json`, `build/web-evidence/browser.json`, Screenshots und die Workflow-Artefakte vorhandene Teilnachweise. Ein vollständiges umgebungsbezogenes Promotion-Protokoll und technisch erzwungene Reviewer-Gates sind Zielanforderungen, keine bereits bestandenen Tests. Historische Lab-Abnahmen sind in [docs/auftragsstatus.md](docs/auftragsstatus.md) verlinkt.

## Lokal ausführen

JDK 25 muss verfügbar sein. Die Java-Toolchain bleibt auf Version 25.

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-25.0.1.8-hotspot'
$env:GRADLE_USER_HOME = "$env:USERPROFILE\.gradle"
.\gradlew.bat clean check jar --no-daemon --no-build-cache --rerun-tasks
```

Unter Linux bzw. im Dev Container:

```bash
sh ./gradlew clean check jar --no-daemon --no-build-cache --rerun-tasks
```

Für gezielte Läufe:

```text
gradlew.bat test jacocoTestReport
gradlew.bat pitest
gradlew.bat sonarLint
```

| Ergebnis | Pfad |
| --- | --- |
| JUnit / QuickTheories HTML | build/reports/tests/test/index.html |
| JUnit XML | build/test-results/test/ |
| JaCoCo HTML | build/reports/jacoco/test/html/index.html |
| JaCoCo XML / CSV | build/reports/jacoco/test/ |
| PITest HTML | build/reports/pitest/index.html |
| PITest XML | build/reports/pitest/mutations.xml |
| SonarLint | build/reports/sonarlint/report.txt |

## CI, Pages und Abgabe

`.github/workflows/ci.yml` läuft bei jedem Push sowie bei Pull Requests auf main und auf manuellen Aufruf. `clean check jar` umfasst alle drei Testansätze, Branch-Gate, Mutation Testing und SonarLint. Der Upload mit `if: always()` archiviert `build/reports/` und `build/test-results/`, einschließlich vorhandener Fehlerberichte. Ein früher Konfigurationsfehler kann die Erzeugung von Reports verhindern.

Die Pages-Zeitreihe verwendet Branch-Coverage aus `scripts/coverage.sh` und speichert sie separat als `data/branch-coverage.csv`; frühere Zeilenwerte werden nicht mit Branch-Werten vermischt. Anwendungs- und Dev-Container-Releases verwenden ebenfalls `check` und damit Mutation Testing. Die bestehenden Release-Anleitungen gelten weiterhin.

Ein lokaler grüner Lauf ist kein Nachweis eines entfernten CI-Laufs. Private Repository-Sichtbarkeit, Zugriff der Lehrperson und Abgabetermin müssen separat erfüllt sein. Der Dev Container empfiehlt zusätzlich zum automatischen SonarLint-Lauf die SonarQube-for-IDE-Erweiterung für direktes Feedback beim Bearbeiten.

Offizielle Dokumentation: [JUnit](https://junit.org/), [AssertJ](https://github.com/assertj/assertj/releases), [Pioneer](https://junit-pioneer.org/docs/standard-input-output/), [QuickTheories](https://github.com/quicktheories/QuickTheories), [JaCoCo](https://www.jacoco.org/jacoco/), [PITest](https://pitest.org/), [Gradle-PITest-Plugin](https://plugins.gradle.org/plugin/info.solidsoft.pitest).
