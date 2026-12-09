# Testkonzept, Kapitel Environments und Quality Gates

Verbindlicher Bestandteil des [Testkonzepts v2.1](../TESTKONZEPT.md), Stand 09.12.2026; Auftrag 450-1, Version `261119-8d3637c8-DIRTY-4f88a345`. Umgebungsmatrix, Abläufe und Szenarien A–D werden ausschließlich in [environments.md](environments.md) beschrieben. Dieses Kapitel definiert Prüfungen und Entscheidungen, nicht nochmals die Umgebungsarchitektur.

Die Kriterien sind Festlegungen für die Promotion-Pipeline aus Auftrag 324-3. Die technische Zuordnung der Gates ist seit Auftrag 324-3 ausgefüllt; menschliche Kriterien werden weiterhin organisatorisch geprüft. Heutige Befunde und zukünftige Anforderungen werden nicht als gleichbedeutend behandelt. Pioneer prüft Konsolen-Ende-zu-Ende; Browser-E2E benötigt zusätzlich Playwright.

## Testziele und rückverfolgbare Testfälle

| Ziel | Überprüfbares Testziel | Fälle / heutige Grundlage |
| --- | --- | --- |
| TZ-01 | Spielregeln, Farbwechsel und unveränderte Eingabebretter korrekt | TC-01: alle Gewinnlinien/Grenzen, Greedy/PerfectPlayer und Properties; bestehende JUnit-/QuickTheories-Tests |
| TZ-02 | Konsolen- und Browserbedienung funktioniert, getrennte Spiele beeinflussen einander nicht | TC-02: Pioneer-main-Partie; TC-03: Browser-Partie 4/8/2/6, vier Sitzungen, abc beendet nur die Partie, Neustart |
| TZ-03 | Exakt freigegebene, unveränderte Release-Assets werden ausgeliefert | TC-04: SHA256SUMS, beide Versionsendpunkte und Komponentenpaar/Digests |
| TZ-04 | Laufzeit, Konfiguration und Neustart entsprechen der Matrix | TC-05: Java/ttyd, systemd, HTTP/WebSocket, config.js bleibt erhalten, Version nach Boot |
| TZ-05 | Staging-Eingriffe berühren prod nicht | TC-06: eigene IDs/States/URLs, Staging-Destroy/-Apply bei durchgehend funktionierendem Prod |
| TZ-06 | Kein unzulässiger Zugriff und keine Secrets in Artefakten/Logs | TC-07: SSH-Port geschlossen, keine Shell nach Partie, Lab-Credentials-Fehler vor App-Änderung, Logs prüfen |
| TZ-07 | Fehler werden erkannt, abgelehnte Kandidaten gesperrt, Rückkehr zum guten Stand möglich | TC-08: falscher Digest/kaputtes JAR; TC-09: abgelehnter Tag und Rollback auf erlaubtes Paar |
| TZ-08 | Neue Nutzende verstehen die Bedienung und der gewünschte Spielmodus passt | TC-10: menschlicher UAT/Beta-Test auf staging mit protokolliertem Feedback |
| TZ-09 | Begrenzte Anzahl gleichzeitiger Partien mit messbarer Reaktionszeit | TC-11: geplanter Kapazitätstest; theoretisch, in diesem Auftrag nicht ausführen |

Die bestehenden Java-Testfalltabellen im Hauptdokument bleiben gültig und werden TC-01/TC-02 zugeordnet. TC-04 bis TC-09 verwenden die vorhandenen Deploy-Helfer und die späteren Umgebungsprüfungen aus 450-2; eine bloße Planung gilt nicht als ausgeführter Test.

## Tests pro Ausführungsort

Die JUnit-Umgebungsprüfungen laufen separat mit `gradlew environmentTest` nach dem HTTP-Smoke. Die Konfiguration kommt aus dem gewählten GitHub Environment. Die Tests lesen die öffentliche Seite und deren Konfiguration. Auf prod prüfen sie zusätzlich einen TCP-Verbindungsversuch auf Port 22 und die öffentliche 404-Antwort. Die jeweils fremden Umgebungstests erscheinen als übersprungen im JUnit-Bericht.

| Ziel | Nachweis |
| --- | --- |
| TZ-U01 | Terminal- und Versions-URL in `config.js` gehören zum gewählten Host und entsprechen den konfigurierten URLs. |
| TZ-U02 | Die Laufzeitkonfiguration auf staging setzt einen STAGING-Hinweis. Playwright bestätigt, dass er sichtbar ist. Auf prod prüfen JUnit und Playwright das Fehlen des Hinweises. |
| TZ-U03 | Der öffentliche TCP-Port 22 ist auf prod vom Prüfrechner aus nicht erreichbar. |
| TZ-U04 | Die öffentliche 404-Seite und der Server-Header auf prod enthalten keine Stacktraces, internen Pfade, Geheimnisindikatoren oder Serverversion. Sichtbare Java-Fehler in der interaktiven Spielkonsole bleiben eine getrennte Produkteigenschaft der vorhandenen Version. |

Der [rote staging-Lauf](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/48295340083) hat TZ-U02 bei ansonsten erreichbarer Version 1.1.4 gezielt als Fehler gemeldet. Die Versionsprüfung blieb im vorherigen Smoke-Schritt grün. Interne IAM-Rechte, Trennung der OpenTofu-States, Dienstbenutzende, exakte Java-/ttyd-Versionen und gespeicherte Artefaktbytes lassen sich von aussen nicht zuverlässig nachweisen. Dafür dienen Plan- und State-Reviews, SSM-Prüfungen und SHA-256 auf der Instanz.

| Ort | Teststufen/-arten, bewusst ausgelassene Tests und Grund | Wer / Modus / Werkzeuge | Daten |
| --- | --- | --- | --- |
| lokal/dev | Unit, Property, Konsolenintegration, manuelle Browserfunktion; kein verbindlicher Cloud-/IAM-Nachweis, da lokale Laufzeit abweicht | Entwickelnde automatisch mit Gradle/JUnit/Pioneer/QuickTheories; manuell Browser/ttyd | Synthetische Bretter, deterministische Eingaben; lokale Testdaten löschbar |
| CI | Build, Unit/Property, Pioneer-Ende-zu-Ende, Coverage, PIT, SonarLint, Änderungserkennung; keine echte Produktionsabnahme und kein menschlicher Usability-Ersatz | Pipeline; JDK 25, Gradle, Node-Tests; Ergebnisse als Actions-Artefakte | Fixtures/Seeds, keine AWS-Secrets für PR-Code und keine echten Spielerdaten |
| staging | Cloud-Smoke, Integration nginx/WebSocket, Browser-E2E, Umgebungsprüfung, Rollback/Negativtests und menschliche Abnahme; Kapazität nur geplant. Keine realen Nutzertransaktionen | Pipeline/Tester mit HTTP, Playwright, SSM; JUnit-Umgebungsprüfungen in 450-2; PO/Beta-Personen manuell | Synthetische Partien. Bei späteren Spielständen/Ranglisten nur künstliche oder irreversibel anonymisierte Datensätze; keine unbereinigte Prod-Kopie |
| prod | Nach Deployment kleiner nicht destruktiver Versions-/Erreichbarkeits-Smoke und eine markierte Testpartie; keine Mutationstests, Fehler-JARs, Destroy- oder Lasttests, um Nutzende nicht zu beeinträchtigen | Pipeline und Betrieb; HTTP/Browser/Monitoring, manuelle Sichtkontrolle | Heute flüchtige Testpartie ohne Persistenz. Bei späterer Rangliste getrennte Testkonten/Markierung, Ausschluss aus Statistik und definierte Bereinigung; echte Daten nie für destruktive Tests |

Mindestens drei erst auf staging erkennbare Fehler: (1) nginx `/terminal/` leitet den WebSocket-Upgrade nicht weiter, obwohl main in Pioneer läuft; (2) OpenTofu liefert eine falsche öffentliche config.js-URL, die lokale localhost-Konfiguration stimmt; (3) LabInstanceProfile/SSM oder Security Group verhindert den echten Download bzw. Zugriff, obwohl CI-JAR und Browser-Mock grün sind. Zusätzlich kann systemd nach Boot eine andere Version starten oder der reale JVM-Gesamtspeicher auf t3.micro knapp werden. Lokale oder isolierte CI-E2E-Prüfungen decken diese konkrete Zielkonfiguration nicht ab.

## Quality Gates

G1–G4 entsprechen den Entscheidungspunkten im Umgebungskonzept. G5 ergänzt den Rollback. „Auto“ bedeutet künftig technisch erzwungen; „Mensch“ bedeutet protokollierte Entscheidung. Ohne vollständige Ergebnisse gilt das Gate als nicht erfüllt.

| Gate / Eintritt | Austrittskriterium, Ziel und Fall | Prüfung / Verantwortung / Nachweis | Fehlerfolge | Umsetzung in der Pipeline |
| --- | --- | --- | --- | --- |
| G1 Commit → main: eindeutiger Quellcommit im PR | Build und alle Unit-/Property-/Pioneer-Tests grün, Branch-Coverage ≥90 %, PIT-Lauf erfolgreich, SonarLint 0 Befunde, Node-Tests grün (TZ-01/02/06; TC-01/02/07) | Auto: CI-Report am Commit; Reviewer prüft Report und verständliche Änderung. Mensch nötig für Wartbarkeit/fachliche Absicht | Merge/Freigabe sperren; kein Umgehen durch manuelles Deployment | CI: test-and-coverage (Gradle check und Node); Code-Review bleibt menschlich, kein administrativer Selbst-Merge als Ersatz. |
| G2 main → Release: G1 erfüllt, stabiler vX.Y.Z-Tag und Changelog | Release-Build erfolgreich; JAR-Smoke endet mit erwartetem Ergebnis; JAR/ZIP/Manifest vorhanden, Digests korrekt; Quellcommit dem Tag zugeordnet (TZ-01/03; TC-02/04) | Auto: Release-Workflow und Asset-Manifest; Release-verantwortliche Person prüft Release-Notizen auf fachlichen Umfang | Kein veröffentlichtes/freigegebenes Asset; neuer Build nach Korrektur | release.yml: release-Job (Tag/Changelog, check, JAR-Smoke, SHA256SUMS); verify-production prüft erfolgreichen Release-Job am Quellcommit. |
| G3 Release → staging: G2 erfüllt, Lab-Credentials gültig, Ziel/Outputs staging | Jede geänderte Komponente exakt auf Zielversion; SHA korrekt, Dienst/HTTP gesund, config.js unverändert; vorher/nachher-IDs dokumentiert (TZ-03/04/06; TC-04/05/07) | Auto: Deploy-JSON, SSM-/HTTP- und Smoke-Protokoll; Betrieb prüft Zielzuordnung | Abbruch, staging nicht freigegeben; nach Credential-Refresh denselben Release erneut deployen | deploy.yml: deploy, read-only smoke.mjs, environmentTest, browser-check.mjs; result.json enthält Komponenten, Konfiguration und nachgeprüfte SHA-256. |
| G4-V1 staging → prod: G3 für genaues Kandidatenpaar bestanden | Browser-TC-03 vollständig grün, beide Zielversionen exakt; alle geforderten Umgebungsprüfungen zur Matrix bestanden (TZ-02/03/04/05/06; TC-03–07) | **Verifikation**, Auto/Tester: Testreports, JSON/Screenshot, Environment-Prüfbericht | Kandidat sperren, kein Prod-Deploy | gates-Job und erneute verify-production-Prüfung nach Required Review; erfolgreicher staging-Run, Receipt, Smoke, Browser und nicht leerer grüner JUnit-Report. |
| G4-V2 staging → prod | Betroffene Negativ-/Rollback-Fälle TC-08/09 seit letzter Installer-/Workflow-/Konfigurationsänderung bestanden; keine kritischen oder hohen offenen Fehler (TZ-07) | **Verifikation**, Tester/Betrieb: Fehlerliste, Rollback-Protokoll und Referenzlauf | Kandidat ablehnen; keine manuelle Umgehung | ops/approvals.json: rejected/fehlend gesperrt, TC-08/09-Bestätigung und null hohe/kritische Befunde erforderlich; Inhalt des Fehlerprotokolls menschlich prüfen. |
| G4-L1 staging → prod | Mindestens 3 neue Testpersonen können nach Lesen der Regeln ohne Hilfestellung einen Zug und Neustart ausführen; PO bestätigt gewünschten Spielmodus, kein ungelöster Bedienblocker (TZ-08; TC-10) | **Validierung**, Beta-Test/PO manuell: UAT-Protokoll mit Aufgaben, Beobachtungen und Feedback. Verständnis und Spaß lassen sich aus technischen Assertions nicht ableiten | Bei Verwirrung keine Freigabe trotz grüner Verifikation; PO priorisiert Korrektur und neue Validierung | UAT bleibt menschlich. Gate verlangt PO-Bestätigung, drei verschiedene neue Testpersonen und null Blocker; es kann Beobachtungen nicht selbst durchführen. |
| G4-F Freigabe: V1/V2/L1 vollständig, Kandidat nicht abgelehnt, Nachweise ≤48 h alt | Release-Commit, Paar/Digests und Konfiguration unverändert; Freigabe durch Release-Verantwortlichen, unabhängige zweite Person bestätigt. Mittel/gering nur mit dokumentierter Akzeptanz (TZ-03/07/08) | Mensch: signierte/zuordenbare Freigabe mit Zeitpunkt, Report-/Issue-Links; prüft fachliches Restrisiko | Keine Freigabe oder Freigabe verfällt; relevante Smoke/UAT-Prüfungen wiederholen | prod Required Reviewer bernedom, prevent_self_review und kein Admin-Bypass; Register: zwei verschiedene Rollen, Reportlink und maximal 48 h; Asset- und Konfigurationsbindung erneut vor Installation. |
| G4-P nach Prod-Deploy | Geänderte Versionsendpunkte innerhalb 180 s exakt; HTTP/Terminal erreichbar, eine Smoke-Partie erfolgreich; kein neuer hoher/kritischer Fehler (TZ-02/03/04; TC-03/04/05) | Auto/Betrieb: Prod-Smoke-Report und Vorher-/Nachher-Paar | Deployment rot, Incident und G5-Rollback; kein Weiterreichen | deploy: SHA-/Versionsprüfung, read-only Smoke, JUnit environmentTest und Playwright-Partie; jeder Fehler macht den Lauf rot. |
| G5 Rollback: Incident und bekannt gutes kompatibles Zielpaar | Erlaubter Zielstand/Digests geprüft; beide Zielversionen innerhalb 180 s aktiv, eine vollständige Partie, kein neuer Dienstabsturz in 5 min (TZ-02/03/07; TC-04/09) | Betrieb + Release-Verantwortlicher; Notfallregel unten; Incident mit Dauer und Nachtest | Bei Fehlschlag Incident eskalieren, Ziel nicht erneut freigeben | operation=rollback: zuvor guter prod-Run, kompatibles Ziel, frische Incident-Freigabe, dieselben Digest/Smoke/JUnit/Browser-Prüfungen, anschliessend 300 s Beobachtung. |

PIT hat heute keinen konfigurierten Mindest-Mutationsscore. Deshalb ist „PIT erfolgreich und Score dokumentiert“ messbares Kriterium, nicht eine erfundene bereits erzwungene 100-%-Schwelle. Historische 78/78 Mutationen und 100 % Branch-Coverage beziehen sich nur auf ihre konkreten Läufe.

Keine Ausnahme ist für falsche Version/Digests, fehlgeschlagene Pflichtprüfungen, kritische/hohe Fehler oder fehlende fachliche Abnahme erlaubt. Für mittlere/geringe Restrisiken dokumentieren PO und Release-Verantwortlicher gemeinsam Begründung, betroffene Testziele, Maßnahme und Ablaufdatum (maximal 7 Tage). Eine Ausnahme ersetzt kein rotes Pflichtgate. Die Notfallregel für den Rollback reduziert nur Wartezeit, nicht Versions-/Funktionsprüfungen.

## Fehlerklassifikation

| Klasse | TicTacTest-Beispiel | Freigabeentscheidung |
| --- | --- | --- |
| Kritisch | ttyd startet eine Shell oder Secrets sind öffentlich | Prod gesperrt, Zugriff begrenzen, Zugangsdaten widerrufen; neue Prüfung nach Behebung |
| Hoch | Spiel startet nicht, falsches JAR aktiv, mehrere Tabs teilen unerwartet den Spielzustand | Prod gesperrt; korrigierter Release und erneute Abnahme |
| Mittel | Regeln sind missverständlich, Partie aber mit bekannter Anleitung nutzbar | PO bewertet: Wenn TC-10 scheitert, Blocker. Sonst nur schriftliche Risikoakzeptanz nach obiger Regel |
| Gering | Farb-/Abstandsfehler ohne Einfluss auf Lesbarkeit oder Bedienung | Freigabe mit dokumentiertem Issue und geplanter Behebung möglich |

## Rollen, Verifikation und Validierung

Für ein Team mit 5–8 Personen: zwei bis drei Entwickelnde erstellen Code/Hotfix und beheben Befunde; ein Tester verantwortet technische Abnahme und Reports; ein Product Owner beurteilt Nutzen/Bedienung und priorisiert Feedback; ein Betriebsverantwortlicher prüft Ziel, Infrastruktur, Smoke und Wiederherstellbarkeit; ein Release-Verantwortlicher koordiniert die Freigabe. Beta-Testpersonen/Nutzende stehen außerhalb oder ergänzen das Team. Rollen können gebündelt sein, die zweite Freigabe bleibt unabhängig.

G4-V1/V2 und der technische Nachtest G4-P sind **Verifikation**: Anforderungen korrekt umgesetzt. G4-L1 ist **Validierung**: neue Spielende verstehen den beabsichtigten Ablauf und der gewählte Gegner passt zum Zweck. G4-F prüft die Vollständigkeit beider Arten und das akzeptierte Risiko. Ein grüner Testlauf beweist nicht, dass die Bedienung für Menschen sinnvoll ist.

Geplante Validierung auf staging: drei neue Personen erhalten je 15 Minuten für Regeln lesen, Partie, absichtliche Fehleingabe und Neustart; Beobachtungen und ungefragte Hilfen werden pro Aufgabe notiert. Danach 15-minütige Auswertung mit Tester/PO, Feedback als Issues mit Kandidaten-ID. Ergänzend kann das Team einen halben Arbeitstag Dogfooding betreiben und Probleme im selben Board sammeln. Die Zeitboxen sind geplant, nicht bereits durchgeführt.

Release-Verantwortlicher und unabhängiger Reviewer erteilen Prod-Freigabe auf Basis von Gate-Ergebnissen, UAT-Protokoll, Feedback-/Fehlerliste und dem unveränderten Artefaktpaar. Autor oder alleiniger Abnehmer darf keine alleinige Freigabe erteilen. Wenn Verifikation grün ist, Beta-Personen aber die Bedienung nicht verstehen, entscheidet der PO über das Anforderungsverständnis; ein fehlgeschlagenes TC-10 verhindert die Freigabe bis zur Korrektur. Der Release-Verantwortliche kann das nicht allein überstimmen.

Im Einzelprojekt kann dieselbe Person technische Tests und Checklisten ausführen, aber keine unabhängige Vier-Augen-Kontrolle simulieren. Für echte Validierung/Freigabe sind Mitschüler oder Lehrperson einzubeziehen. Ohne sie werden UAT und unabhängige Freigabe als offen markiert. Der manuelle Prod-Bootstrap in 324-2 ist ein technischer Labor-Nachweis und keine behauptete Team-UAT.

Eine Freigabe gilt maximal 48 Stunden für die dokumentierte Kombination aus Quellcommit, Digests, Konfigurations-/Infrastrukturstand und Testergebnissen. Bei neuen Bytes, geänderter Konfiguration, neuem Blocker oder nach Fristablauf verfällt sie. Bei Verzögerung werden Smoke/Versionsprüfung und die betroffenen Regressionen erneut ausgeführt; die Person bestätigt UAT-Gültigkeit erneut, bei Bedienänderungen muss UAT wiederholt werden.

## Abgelehnter Kandidat und Rollback

Ein auf staging abgelehnter Release erhält im zukünftigen Freigaberegister Status `rejected` mit Commit, Digests, Grund und Issues. Kein manueller Re-Deploy darf diesen Status umgehen: Prod-Workflow und Rollback prüfen dasselbe Register vor App-Änderungen. Fehlender Eintrag gilt als nicht freigegeben. Korrekturen erhalten einen neuen Tag und vollständige G2–G4-Abnahme. Dieses Register und seine technische Durchsetzung sind Teil von 324-3, nicht bereits in 324-2 implementiert.

Rollback-Ziele müssen zuvor auf prod erfolgreich gewesen sein, im Register als gut gelten und mit dem aktuellen Datenformat kompatibel sein. Abgelehnte, nur auf staging geprüfte oder inzwischen kompromittierte Releases sind ausgeschlossen. Rollback braucht keinen erneuten vollständigen Feature-UAT, aber G5 und die unveränderten Digests. Normalerweise stimmen Betrieb und Release-Verantwortlicher zu. Bei akutem Ausfall darf ein benannter Bereitschafts-Betreiber auf ein vorher festgelegtes gutes Paar zurücksetzen und die zweite Person sofort informieren; spätestens am nächsten Arbeitstag folgt eine dokumentierte Nachprüfung. Im Einzelprojekt fehlt diese unabhängige Kontrolle und muss als Einschränkung benannt werden.

Nach Rollback: beide Versionen, HTTP/Terminal, eine komplette Partie und Dienstzustand 5 Minuten prüfen; vorherigen/finalen Stand, Start-/Endzeit, Ausfallzeit und Befunde im Incident erfassen. Bei späteren persistenten Spielständen/Ranglisten ist zuerst Datenkompatibilität oder ein getesteter Restore erforderlich. Die detaillierten Versionsszenarien werden nicht dupliziert, sondern stehen in [environments.md](environments.md#szenario-d--rollback-oder-hotfix).

## Kapazität – ausschließlich theoretischer Plan

**Anforderung KAP-01 / TZ-09:** Auf prod sollen vier gleichzeitige Partien für 10 Minuten möglich sein, bei mindestens 95 % der Sitzungen erscheint der erste Eingabeprompt innerhalb 5 s nach Navigation; zwischen Zug und Antwort liegen bei 95 % höchstens 1 s. Keine unbeabsichtigt getrennte Sitzung, kein JVM-/Dienstabsturz und keine OOM-Kills. Vier entspricht der konfigurierten ttyd-Grenze und einer kleinen Unterrichtsgruppe, nicht einer bereits nachgewiesenen Dauerlastfähigkeit.

Abschätzung: t3.micro hat ungefähr 1 GiB RAM. Etwa 300 MiB werden zunächst für OS/nginx/SSM/ttyd reserviert; der Spieldienst ist auf 640 MiB begrenzt. Eine JVM erlaubt 64 MiB Heap + 64 MiB Metaspace + 32 MiB Codecache, zusätzlich Stacks/native Puffer. Bei vorsichtig angesetzten 160–180 MiB je JVM ergeben vier Spitzen etwa 640–720 MiB und können den Gruppendeckel überschreiten. Historische Start-RSS-Werte um 43–44 MiB sind kein Spitzenwert. Sicher zugesagt wird die Kapazität erst nach Messung; bei Überschreitung Verbindungsgrenze senken oder Instanz vergrößern, statt die Rechnung schönzurechnen.

Benötigte Messdaten: freier Gesamtspeicher vor/nach Verbindungen, Java-RSS/PSS je Prozess, cgroup `memory.current`/`memory.events`, Threadzahl, CPU und ttyd-Verbindungen. Quelle wären `free`, `ps`/`/proc`, systemd/cgroup und ein Monitoring über SSM; außerdem EC2-Instanztyp und die eingecheckten JVM-/systemd-Limits.

Geplanter Testort: staging mit identischer Instanzgröße/Runtime und dokumentiertem sonstigen Betrieb, nicht prod. Recherchiertes Werkzeug: [Grafana k6 WebSockets](https://grafana.com/docs/k6/latest/javascript-api/k6-websockets/) unterstützt WebSocket-Verbindungen; für echten Browser-/xterm-Overhead ist [k6/browser](https://grafana.com/docs/k6/latest/using-k6-browser/) geeignet. Ein reiner HTTP-Abruf der Startseite erzeugt keine Spiel-JVM und wäre ungeeignet. Das Testskript muss den echten ttyd-WebSocket-/Terminal-Handshake bedienen oder einen Browser verwenden.

Szenario: 1 Minute Basis mit einer Partie, über 2 Minuten auf vier aktive Verbindungen erhöhen, 10 Minuten vier parallele Partien mit Zügen/Neustarts halten, 1 Minute abbauen. Separate Messung eines fünften Verbindungsversuchs prüft nur das Überlastverhalten, keine höhere Zielkapazität. Browser-/Lastgenerator läuft außerhalb der EC2, damit sein eigener Speicher nicht die Messung verfälscht.

Bestanden nur, wenn KAP-01 vollständig erfüllt und cgroup/OS ohne OOM-Neustarts bleibt. Abbruch bei erstem OOM-Kill, unerwartetem Dienstneustart, mehr als 5 % Verbindungsfehlern oder über 30 s anhaltendem Speicherverbrauch >90 % des Instanz-RAM. CPU, Speicher, Antwortzeiten, Fehlerquote und Sitzungsabbrüche werden über die ganze Dauer protokolliert. Staging mit kleinerer Instanz liefert Funktions-/Überlastbefunde, aber keine belastbare Aussage über Prod-Kapazität und darf nicht linear hochgerechnet werden.

Vermutliches Verhalten bei Überlast: ttyd lehnt oberhalb vier Verbindungen ab; unterhalb dieser Grenze kann bei hohen JVM-Spitzen trotzdem der cgroup-/OS-OOM-Mechanismus Prozesse beenden. Wünschenswert sind eine verständliche „ausgelastet“-Meldung, keine Shell, keine Beeinträchtigung vorhandener Spiele und ein kontrollierter neuer Versuch. Ein eigener Warteschlangen-/Hinweisbildschirm ist derzeit nicht implementiert. **In Auftrag 450-1 wird kein Lasttest ausgeführt.**

## Nachweis und Freigabeprotokoll

Ein Protokoll enthält Kandidaten-/Komponenten-Tags, Commit, SHA-256-Digests, Zielumgebung und Konfigurationsstand, TZ/TC/Gate-ID, erwartetes/tatsächliches Ergebnis, Reportlinks, Prüfer und Zeitpunkt. Bei Freigabe zusätzlich Gültigkeitsende und unabhängiger Reviewer; bei Ablehnung Grund; bei Rollback Quelle/Ziel, Incident und Wiederherstellungsdauer. Geheimnisse gehören weder in Nachweise noch in Screenshots. Bereits ausgeführte technische Abnahmen und noch offene Menschen-/Cloud-Aufgaben stehen in [environments-evidence.md](environments-evidence.md).
