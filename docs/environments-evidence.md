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

Die GitHub Environments staging/prod wurden angelegt und mit sechs gleich benannten, unterschiedlichen Output-Variables konfiguriert. Gemeinsame Repository-Secrets und die öffentliche Browser-/Isolation-Abnahme sind noch ausstehend; die automatische Freigabeprüfung verlangt für die Erweiterung des Credential-Zugriffs eine ausdrückliche Benutzerfreigabe.

## Noch laufende technische Abnahme

Übernahme, Prod-Aufbau, gleiche Release-Version, GitHub-Variablenvergleich und Staging-Destroy/-Apply bei laufendem Prod werden hier erst nach tatsächlicher Ausführung mit IDs, URLs, Workflow-Links und Messwerten ergänzt. Ein eingecheckter Workflow allein ist kein erfolgreicher Cloud-Nachweis.

Die automatische Prod-Promotion, Ablehnungsregister, Hotfix-Release-Unterstützung und Prod-Reviewer-Schutzregeln gehören zu Auftrag 324-3. JUnit-Umgebungsprüfungen gehören zu 450-2. Für 450-1 wird kein Lasttest ausgeführt.
