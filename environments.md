# Umgebungskonzept und Matrix – TicTacTest

Stand: 02.12.2026. Dieses Dokument beschreibt die erste Hälfte des Environments-Auftrags: Konzept, Matrix und Promotion-Regeln. Die verbindlichen Prüfkriterien stehen im [Testkonzept](TESTKONZEPT.md#tests-und-freigaben-für-environments).

## Ausgangslage und Ziel

Heute existiert genau eine eingerichtete Umgebung: das AWS Learner Lab mit GitHub-Environment `lab`. Der Release-Workflow baut und veröffentlicht Artefakte und ruft danach den Deploy-Workflow für `lab` auf. Ein normaler Push auf `main` führt Prüfungen aus, aber kein Deployment. Ein manueller Dispatch kann beide Komponenten eines bestehenden Web-Releases erneut deployen.

Dev, Staging und Prod sind das Zielkonzept. Sie sind noch keine eingerichteten GitHub-Environments oder separaten EC2-Installationen; insbesondere sind die unten beschriebenen Freigaben noch nicht technisch erzwungen. `lab` ist ein Funktionsnachweis und keine produktive Umgebung. Die Umsetzung der drei Zielumgebungen ist ein späterer Arbeitsschritt.

## Umgebungsmatrix

| Merkmal | Dev | Staging | Prod |
| --- | --- | --- | --- |
| Zweck | Frühe Integration veröffentlichter Änderungen | Produktionsnaher Abnahmetest eines Kandidaten | Freigegebene Version für Nutzer |
| Artefaktquelle | Versionierter GitHub-Release nach erfolgreichem Release-Build | Exakt die in Dev geprüften Release-Assets | Exakt die in Staging freigegebenen Release-Assets |
| Auslöser im Zielkonzept | Automatisch nach Veröffentlichung eines stabilen Release-Tags `vX.Y.Z` | Bewusste Promotion eines in Dev bestandenen Kandidaten | Bewusste Promotion mit zusätzlicher Freigabe |
| GitHub-Environment | `dev`, ohne manuelle Deployment-Freigabe | `staging`, Freigabe durch die testverantwortliche Person | `prod`, Required Reviewer; keine Selbstfreigabe |
| Freigabeverantwortung | Entwickelnde Person für CI und Fehlerkorrektur | Testverantwortliche Person für Abnahme und Nachweise | Release-verantwortliche Person; zweite Person als Reviewer |
| Infrastruktur | Eigene EC2, Elastic IP und Security Group | Eigene Ressourcen, gleiche Runtime und Architektur wie Prod | Eigene Ressourcen, Domain/TLS und Zugriffsschutz vor öffentlichem Dauerbetrieb |
| State und Konfiguration | Eigener State, `environment=dev` | Eigener State, `environment=staging` | Eigener State, `environment=prod` |
| Zugang | Auf Entwicklung/Test beschränken | Auf Abnahme beschränken | Kontrollierter Nutzerzugriff und getrennte Betriebsrechte |
| Daten | Synthetische Partien, keine personenbezogenen Daten | Reproduzierbare synthetische Abnahmedaten | Spielzustand je JVM-Verbindung; derzeit keine Datenbank oder persistenten Nutzerdaten |
| Secrets/Variablen | Nur Dev-Berechtigungen und Dev-Outputs | Nur Staging-Berechtigungen und Staging-Outputs | Nur Prod-Berechtigungen und Prod-Outputs |
| Testschwerpunkt | Unit-, Property-, Integrations- und Smoke-Tests | Browser-E2E, selektives Deployment, Fehlerpfade und Rollback | Version, Erreichbarkeit und kurzer Smoke-Test nach Freigabe |
| Fehlerreaktion | Kandidat sperren und korrigieren | Keine Weitergabe an Prod; letzten guten Stand wiederherstellen | Deployment als fehlgeschlagen markieren, letzte freigegebene Version wiederherstellen |

Die Rollen können im Schulprojekt organisatorisch auf wenige Personen verteilt sein. Eine unabhängige Produktionsfreigabe setzt jedoch eine zweite berechtigte Person voraus. Ohne sie bleibt die Promotion nach Prod gesperrt; eine eigene Freigabe ersetzt den Reviewer nicht.

## Trennung der Infrastruktur und Konfiguration

Alle drei Umgebungen verwenden denselben Code unter `infra/` und dieselben Runtime-Vorlagen. Je Umgebung werden AWS-Konto/Region, AMI, Instanzgröße, erlaubte Client-CIDRs und das vorhandene Instance Profile festgelegt. Der State ist mindestens nach AWS-Konto und Umgebung getrennt, etwa `lab-<Konto>-dev`, `lab-<Konto>-staging` und `lab-<Konto>-prod`; ein Workspace allein bildet keine Berechtigungsgrenze. Vor jedem Plan wird das Zielkonto über STS geprüft. State, Pläne, lokale tfvars und Credentials bleiben außerhalb von Git.

OpenTofu erzeugt je Umgebung die Outputs `instance_id`, `aws_region`, `frontend_url`, `terminal_url` und `backend_version_url`. Diese werden nur in die Variables der zugehörigen GitHub-Environment übernommen. Die URL-Konfiguration liegt getrennt vom Frontend-Archiv; eine Promotion darf sie nicht überschreiben. Infrastrukturänderungen werden separat geplant und freigegeben, kein App-Deploy führt `tofu apply` aus.

Für die spätere technische Umsetzung muss der derzeit fest auf `lab` ausgelegte Deploy-Workflow eine validierte Zielumgebung erhalten. Configure-/Secret-Helfer müssen ebenso die Zielumgebung explizit auswählen. Concurrency wird pro Umgebung serialisiert, sodass zwei Deployments derselben Umgebung nie parallel laufen. Getrennte Umgebungen dürfen unabhängig deployen. Prod-Deployment-Rechte werden auf den freigegebenen Workflow und die Environment beschränkt.

Im Learner Lab bleiben zusammengehörige temporäre AWS-Credentials als Environment-Secrets nötig; alle drei Werte werden nach jeder Session gemeinsam erneuert. Im Zielbetrieb werden getrennte, minimal berechtigte Zugriffe vorgesehen; das in [deployment.md](docs/deployment.md#secrets-konzept) erläuterte OIDC-Konzept ersetzt dort langfristig manuelle Schlüssel. Eine Staging-Promotion darf weder Dev- noch Prod-Secrets erhalten.

## Artefakte und Promotion

```mermaid
flowchart LR
  C[Commit / Pull Request] --> Q[CI und Review]
  Q --> M[main]
  M --> R[Release-Tag: einmal bauen und veröffentlichen]
  R --> D[Dev: Deploy und Tests]
  D --> S[Staging: Freigabe, Deploy und Abnahme]
  S --> P[Prod: unabhängige Freigabe, Deploy und Smoke-Test]
```

Promotion transportiert identische Bytes: JAR und Frontend-ZIP aus dem veröffentlichten Release, identifiziert durch Release-Tag, Quellcommit und SHA-256 aus `SHA256SUMS`. Weder Staging noch Prod baut neu. Ein geändertes Asset oder ein anderer Digest macht die frühere Abnahme ungültig und benötigt einen neuen Release. Das Runtime-Archiv dient der Nachvollziehbarkeit; Units und nginx-Konfiguration werden weiterhin über die Infrastruktur verwaltet.

Die Freigabe bezieht sich auf das **Zielpaar aus Backend- und Frontend-Version samt Digests**. Bei einer Frontend-only-Promotion bleibt das Backend stehen; die konkrete Kombination muss in der vorherigen Umgebung bestanden haben. Für jede Umgebung wird künftig getrennt gespeichert, was tatsächlich aktiv ist. Ein Vergleich nur mit dem global vorherigen Release reicht nicht, wenn Staging oder Prod Releases auslässt.

Vor jedem Deploy wird der aktive Komponentenstand gegen den Zielstand verglichen. Änderungen werden seit den tatsächlich aktiven Komponenten-Tags ermittelt. Fehlt eine verlässliche Historie, werden beide Komponenten des gewünschten Releases geprüft und gezielt installiert. Ein erfolgreicher Deploy speichert erst nach den Prüfungen den neuen Iststand. Bei einem Teilfehler bleibt die Promotion gesperrt; eine möglicherweise gemischte Version wird erfasst und kontrolliert auf das letzte freigegebene Paar zurückgesetzt.

## Verbindliche Freigaberegeln

1. Kein Kandidat ohne erfolgreichen CI-/Release-Lauf, veröffentlichte Assets und übereinstimmende Prüfsummen.
2. Dev muss für das Zielpaar die Versionsabfragen und Integrations-/Smoke-Prüfungen bestehen, bevor eine Staging-Promotion freigegeben werden darf.
3. Staging muss für dasselbe Paar die Browser-Abnahme und die relevanten Fehler-/Rollback-Tests bestehen. Offene blockierende Fehler verhindern Prod.
4. Prod erhält ausschließlich das in Staging dokumentierte Paar nach unabhängiger Freigabe. Nach dem Deploy müssen die Versionen exakt dem Ziel entsprechen und der Smoke-Test bestehen.
5. Ein roter, abgebrochener oder übersprungener Pflichtschritt ist keine Freigabe. Fehlende Nachweise oder abgelaufene Credentials stoppen die Promotion. Kein automatisches Weiterreichen bei Fehlern.
6. Jede Promotion dokumentiert Quellcommit, Release-Tags, Komponenten-Digests, Ausgangs-/Zielumgebung, vorherigen und neuen Iststand, Workflow-/Testlinks, Freigabe sowie Zeitpunkt. Logs enthalten keine Secrets.
7. Rollback verwendet die unveränderten Assets des letzten guten Paars. Es wird dokumentiert und erneut auf Version und Funktion geprüft; ein fehlgeschlagener Deploy wird dadurch nicht nachträglich als erfolgreich gewertet.

Die zugehörige Test- und Gate-Matrix einschließlich messbarer Kriterien steht im [erweiterten Testkonzept](TESTKONZEPT.md#tests-und-freigaben-für-environments). Der heutige Betriebsablauf und die bestehenden Nachweise stehen in [deployment.md](docs/deployment.md) und [auftragsstatus.md](docs/auftragsstatus.md).
