# Aufträge 324-1, 324-2 und 450-1 – Ausführungsnachweise

Stand: 02.12.2026. Aufgaben-PDFs vom 19.11.2026 wurden vollständig gelesen. Konzept: [environments.md](environments.md), Tests: [Testkonzept v2.0](../TESTKONZEPT.md) mit [Quality Gates](quality-gates.md).

## Dokumente

- 324-1: fünf Umgebungsbestandteile, Diskussionsfragen, vollständige Matrix mit eigenen Zeilen, Unterschiede/Produktionsnähe, Versionsszenarien A–D, Hotfix-Git-Graph, zwei verglichene Hotfix-Wege, Promotion-/Hotfix-/Rollback-Regeln vorhanden.
- 450-1: Version und Änderungshistorie, TZ-/TC-Verweise, Tests pro Ort und Datenregeln, mindestens drei staging-spezifische Fehler, Gates mit leerer Pipeline-Spalte, Fehlerklassen, Teamrollen, Verifikation/Validierung, Gültigkeit/Ablehnung/Rollback und theoretischer Lasttestplan vorhanden.
- Gruppenaustausch/Plenum und menschliche UAT wurden nicht durchgeführt oder erfunden. Sie bleiben persönliche Unterrichts-/Abnahmeaktivitäten.

## Infrastruktur – Anfangsstand

AWS-Konto `912178736500`, Region `us-east-1`. Vor der Übernahme war `i-0117a365b0447c806` running, Frontend/Versions-URL auf `35.171.13.1`. Der bisherige Workspace ist `lab-912178736500` und wird logisch staging. Kein State wurde in eine zweite aktive Kopie dupliziert; lokale Sicherungen bleiben unter `.tools/state-backups/` außerhalb von Git.

Der erste Übernahmeplan zeigte 0 neue Ressourcen, 5 Änderungen in-place und 0 Löschungen. Ein zusätzlicher lokaler Kontoguard brach vor Apply ab, weil OpenTofu unveränderte Datenquellen nicht in `planned_values.root_module.resources` aufführt. Der Guard prüft jetzt den expliziten Output `aws_account_id`; ein neuer Plan ist erforderlich. Diese Fehlprüfung hat keine Cloud-Ressource verändert.

## Übernahme als staging und Prod-Bootstrap

Der korrigierte Plan wurde angewendet: **0 Ressourcen erstellt, 5 in-place geändert, 0 gelöscht**. Staging hat weiterhin Instanz `i-0117a365b0447c806` und URL `http://35.171.13.1/`. Die Übernahme hat die laufende Umgebung nicht neu erstellt. Namens-/Environment-Tags wurden geändert, der Legacy-SG-Präfix blieb erhalten.

Prod wurde im separaten Workspace `prod-912178736500` aus demselben Root-Modul erstellt: **6 Ressourcen erstellt**, Instanz `i-0c79688126963af89`, URL `http://52.70.94.219/`. Release v1.1.3 wurde manuell über den lokalen Deploy-Client installiert und beide HTTP-Versionen über SSM geprüft. Staging lief danach weiterhin mit derselben ID/URL; beide Instanzen tragen ihre jeweiligen Environment-Tags.

Die GitHub Environments staging/prod wurden angelegt und mit sechs gleich benannten, unterschiedlichen Output-Variables konfiguriert. Der [Staging-Info-Lauf](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847308233) und der [Prod-Info-Lauf](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847313769) sind erfolgreich. Die Logs zeigen ausschließlich die unterschiedlichen nicht geheimen Werte, keine Credentials. Beide Environments enthalten keine gleichnamigen AWS-Secrets, die gemeinsame Repository-Secrets übersteuern könnten.

Der [öffentliche Browser-Test vor dem Staging-Abbau](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847318768) ist erfolgreich: beide Versionen 1.1.3, vier Sitzungen, vollständige Partie, ungültige Eingabe und Neustart. [JSON](evidence/staging-before-20261202.json), [Screenshot](evidence/staging-before-20261202.png), [manueller Prod-Bootstrap](evidence/prod-bootstrap-20261202.json). Das ist eine technische Prüfung, keine menschliche UAT.

Implementierung `2d32c93` wurde gepusht. [CI](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847310191) und [Infrastrukturvalidierung](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847310175) sind erfolgreich. Lokal: vier Node-Tests, actionlint, PowerShell-Syntax, OpenTofu fmt/validate und Dokumentverweise erfolgreich.

## Isolation und Wiederherstellung

Für den Isolationstest wurde der Destroy-Plan auf genau die sechs bekannten Staging-IDs und das richtige Konto/Workspace geprüft und der State erneut gesichert. Danach: sechs Staging-Ressourcen gelöscht und sechs neu angelegt. Neue Staging-Instanz `i-0f6db70057a6fa154`, neue URL `http://44.207.49.34/`; Prod bleibt `i-0c79688126963af89` / `http://52.70.94.219/`. Alle Staging-Outputs wurden erneut nach GitHub übernommen. Die anfängliche Übernahme blieb ohne Neubau; diese spätere Neuerstellung ist das ausdrücklich verlangte Isolationsexperiment.

Die [Prod-Verfügbarkeitsbeobachtung](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46847324620) ist erfolgreich: 119 öffentliche Prüfrunden im Zeitraum 09:04:32–09:14:34 UTC, jeweils Frontend und beide Versionsendpunkte, **0 Fehler**. Das Messfenster umfasst den gesamten Staging-Destroy/-Apply/-Redeploy. Anschließender Prod-Browser-Test ebenfalls erfolgreich: Versionen 1.1.3, vier Sitzungen, Partie, Fehleingabe und Neustart. [Messungen](evidence/prod-isolation-20261202.json), [Browser-JSON](evidence/prod-browser-20261202.json), [Screenshot](evidence/prod-browser-20261202.png). Das ist ein niedrigfrequenter Isolationsnachweis, kein Kapazitäts- oder Lasttest.

Die App wurde nach dem Wiederaufbau am 02.12.2026 um 09:09:07 UTC (10:09:07 MEZ) mit denselben v1.1.3-Assets wiederhergestellt. [Staging-Browserprüfung danach](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46848105307) ist erfolgreich: beide Versionen 1.1.3, Partie, vier Sitzungen, Fehleingabe und Neustart. [JSON](evidence/staging-after-20261202.json), [Screenshot](evidence/staging-after-20261202.png), [Deploy-Ergebnis](evidence/staging-restored-20261202.json), [Ereigniszeiten](evidence/isolation-events-20261202.json). Der erneute [Info-Lauf](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46848110331) zeigt die aktualisierten Endpoints.

Die abschließenden Pläne für beide Workspaces liefern Exit 0 (`No changes`): [bereinigter Plan-/Output-Nachweis](evidence/environment-plans-20261202.json). Prod hat weiterhin dieselbe Instanz und IP. Die vorhandenen lokalen tfvars wurden auf den sicheren Staging-Standard gesetzt; Aktionen bleiben ausdrücklich über den Zielhelfer auszuführen.

Die Erweiterung des Credential-Zugriffs wurde vom Benutzer ausdrücklich freigegeben. Alle drei temporären AWS-Lab-Credentials wurden gemeinsam als Repository-Secrets erneuert. Keine Environment-Kopie übersteuert sie. Der vollständige [Staging-Redeploy mit gemeinsamen Secrets](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46848781287) ist erfolgreich, einschließlich öffentlicher Versionsprüfung und Browser-Spiel.

## Automatischer Release und identische Artefakte

Nach erfolgreicher [CI](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46849274892) und [Coverage-Veröffentlichung](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46849274959) wurde Commit `2c03b3c` als [Release v1.1.4](https://github.com/raphaelhuerzele/450-tictactest-mvk/releases/tag/v1.1.4) getaggt. Der [Release-Workflow 46849493738](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46849493738) ist vollständig erfolgreich: Build und Tests, Asset-Veröffentlichung, automatischer Aufruf des Staging-Deployments und öffentlicher Browser-Test. Es war kein manueller Staging-Dispatch für diesen Release erforderlich.

Danach wurde Prod ausdrücklich beobachtet: weiterhin Backend und Frontend **1.1.3**, obwohl staging bereits **1.1.4** war. [Beobachtungsnachweis](evidence/prod-before-manual-1.1.4.json). Erst danach wurde derselbe bestehende Release manuell auf prod installiert. [Prod-Deploy 46849883243](https://github.com/raphaelhuerzele/450-tictactest-mvk/actions/runs/46849883243) einschließlich Versionen und Browser ist erfolgreich. Das ist ein technischer Labor-Bootstrap für 324-2, keine behauptete fachliche Teamfreigabe aus 324-3.

| Ziel | Aktueller Endpoint | Instanz | Backend / Frontend |
| --- | --- | --- | --- |
| staging | <http://44.207.49.34/> | `i-0f6db70057a6fa154` | 1.1.4 / 1.1.4 |
| prod | <http://52.70.94.219/> | `i-0c79688126963af89` | 1.1.4 / 1.1.4 |

Aktive JAR-Datei und aufbewahrtes Frontend-Archiv wurden auf beiden Instanzen per SSM gehasht und mit dem [veröffentlichten Manifest](evidence/release-1.1.4-SHA256SUMS.txt) verglichen: beide Digests identisch, Dienste aktiv. [Prüfsummenvergleich](evidence/identical-artifacts-1.1.4.json). Kein Neubau für prod und kein Infrastruktur-Apply während dieser App-Deployments.

Nachweise für 1.1.4: [Staging-Deployment](evidence/staging-release-deployment-1.1.4.json), [Staging-Browser](evidence/staging-release-1.1.4.json), [Staging-Screenshot](evidence/staging-release-1.1.4.png), [Prod-Deployment](evidence/prod-release-deployment-1.1.4.json), [Prod-Browser](evidence/prod-release-1.1.4.json), [Prod-Screenshot](evidence/prod-release-1.1.4.png).

## Abschluss und Grenzen

Die technischen Anforderungen der drei vorgelegten Aufträge sind umgesetzt und mit den genannten Ausführungen belegt. Die reine Konzeptaufgabe 450-1 ist Bestandteil des versionierten Testkonzepts; ihre leere Pipeline-Spalte, theoretische Kapazitätsplanung und menschlichen Validierungsrollen sind absichtlich keine vorgetäuschte Automatisierung.

Persönlich offen bleiben die im Aufgabenblatt genannten Gruppen-/Plenumsaktivitäten, für die keine Ergebnisse vorliegen. Menschlicher UAT, unabhängige Prod-Freigabe und die Folgeaufträge werden nicht als erledigt behauptet. Die beiden EC2-Instanzen sind für die Abnahme aktiv; nach der Arbeit sind sie wegen des Lab-Budgets zu stoppen. Temporäre Repository-Secrets müssen nach einem Sessionwechsel gemeinsam erneuert werden.

Die automatische Prod-Promotion, Ablehnungsregister, Hotfix-Release-Unterstützung und Prod-Reviewer-Schutzregeln gehören zu Auftrag 324-3. JUnit-Umgebungsprüfungen gehören zu 450-2. Für 450-1 wird kein Lasttest ausgeführt.
