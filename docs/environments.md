# Umgebungskonzept – TicTacTest

Version 2.0, 02.12.2026. Grundlage: Auftrag 324-1 und 324-2, Version `261119-5779d277-DIRTY-8ccd6a0f`. Verbindliche Freigabekriterien: [Testkonzept](../TESTKONZEPT.md) und dessen [Quality-Gate-Kapitel](quality-gates.md). Betriebsbefehle: [deployment.md](deployment.md).

## 1. Wozu mehrere Umgebungen?

Eine Umgebung besteht hier aus fünf Teilen:

| Bestandteil | TicTacTest |
| --- | --- |
| Infrastruktur | EC2, Root-EBS, Elastic IP, Security Group, nginx, Java 25, ttyd, systemd, SSM/Instance Profile |
| Konfiguration | Terminal-/Versions-URLs in config.js, Ports, JVM-Limits, CIDRs, Umgebungstags und Outputs |
| Artefakt | Release-JAR, Frontend-ZIP mit Versionsdatei und SHA256SUMS; Infrastruktur verwaltet die Runtime-Vorlagen |
| Daten | Flüchtige Partien je JVM, Release-Verzeichnisse, Versionsdateien und Betriebslogs; heute keine Datenbank |
| Personen | Entwickelnde lokal, Test-/Abnahmerollen auf staging, Spielende auf prod und berechtigte Betriebsverantwortliche |

Eine zweite Umgebung schützt Spielende vor einem defekten JAR, einer falschen Terminal-URL und einer fehlerhaften Frontend-/Backend-Kombination. Sie verhindert weder abgelaufene AWS-Lab-Credentials noch einen lokalen Schul-Webfilter oder einen Fehler im gemeinsamen Infrastrukturcode. Ein geprüfter Fix muss weiterhin in beide Konfigurationen gelangen.

CI ist dabei ein kurzlebiger Runner für Build und Tests, keine vierte dauerhaft betriebene Zielumgebung.

Lokale Tests prüfen Spiellogik und Browserinteraktion, aber nicht das echte Instance Profile, Amazon-Linux-Pakete, Security Groups oder den öffentlichen nginx-WebSocket-Pfad. Direktes Testen auf prod würde laufende Spiele durch Neustarts beenden und Fehler sofort für Nutzende sichtbar machen. Auf staging finden Entwickelnde und Testpersonen solche Fehler zuerst; auf prod bemerken sie sonst die Spielenden oder der Betrieb.

Die drei wichtigsten Gründe sind Schutz der laufenden Spiele, produktionsnahe Prüfung und eine kontrollierte Freigabe identischer Artefakte. Komplexer werden mindestens die Zuordnung der Endpoints/Secrets, getrennte States und Kosten sowie die Verwaltung unterschiedlicher Komponentenstände und ihrer Freigaben. Für eine rein lokale, kurzlebige Demo ohne andere Nutzende genügt eine einzige Umgebung; für die öffentlich bereitgestellte Anwendung planen wir zwei isolierte Cloud-Ziele.

Die hier festgehaltenen Antworten sind die Projektentscheidung. Ergebnisse einer Gruppendiskussion, eines Plenums oder eines Vergleichs mit einer anderen Gruppe liegen nicht vor und werden nicht erfunden. Diese Unterrichtsaktivitäten bleiben persönlich nachzutragen; insbesondere sind Zugriffsschutz und Kapazitätsannahmen mit der anderen Gruppe zu vergleichen.

## 2. Umgebungsmatrix

Status: **I** = im Repository implementiert, **K** = Konzept für Folgeaufträge, **N** = echte Cloud-Abnahme noch nachzuweisen. Der aktuelle Ausführungsstand steht in [environments-evidence.md](environments-evidence.md).

| Kriterium | dev | staging | prod | Status |
| --- | --- | --- | --- | --- |
| Zweck | Entwickeln und ausprobieren | Produktionsnahe Prüfung und Abnahme | Freigegebene Version für Spielende | I/K |
| Nutzende | Entwickelnde Person | Entwickler, Tester, PO/Beta-Testpersonen | Spielende; Betrieb zur Überwachung | K |
| Standort | Devcontainer/lokale Web-Konsole | Bisherige AWS-Umgebung | Separate neue AWS-Instanz | I |
| Artefakt | Lokaler Build zur Entwicklung; heruntergeladene Assets zur Betriebsprüfung | Unverändertes JAR und Frontend aus Release | Dieselben freigegebenen Release-Assets, kein Neubau | I |
| Auslöser | Lokaler Start/Befehl | Release-Tag vX.Y.Z nach grünem Release-Build | In 324-2 einmal manuell; spätere Promotion nach Gate G4 | I/K |
| Debug/Fehler/Logs | Vollständige lokale Diagnose | Diagnose über SSM/journal; Exceptions des unveränderten JAR sichtbar | Keine Secrets oder Betriebslogs öffentlich; JAR-Ausnahmen bleiben derzeit sichtbar | I; zusätzliche Fehlerredaktion K |
| Daten heute | Synthetische Partien, verlierbar | Synthetische Partien, kein Backup nötig; Abnahmen in Git/Actions | Flüchtiger Spielzustand; laufende Spiele gehen bei Neustart verloren | I |
| Falls Spielstände/Rangliste hinzukommen | Synthetisch, löschbar | Nur synthetisch oder irreversibel anonymisiert; keine Rohkopie echter Prod-Daten | Echte Daten mit Aufbewahrung/Backup, Restore-Test und kompatiblen Migrationen | K |
| Zugriff App/Logs/SSH | Nur lokal; lokale Logs | Öffentliche Spiel-URL im Lab, Logs nur Betrieb über SSM; kein SSH | Öffentliche Spiel-URL im Lab, Logs nur Betrieb über SSM; kein SSH | I; Authentifizierung/TLS K |
| Größe | Lokaler Rechner/Devcontainer | t3.micro, 1 GiB, maximal vier ttyd-Verbindungen | t3.micro, gleiche JVM-/Dienstlimits | I; Kapazität theoretisch |
| Abbau erlaubt? | Jederzeit | Nur geplantes Experiment oder Wartung; Abnahme vorher sichern | Kein Routine-Abbau; ausdrückliche Betriebsentscheidung erforderlich | K; Zielwahl im Helfer I |
| Erkennbar durch | localhost und lokales Terminal | Eigene URL, sichtbarer STAGING-Hinweis, GitHub-Environment staging und Environment-Tags | Andere URL, GitHub-Environment prod und Environment-Tags | I |
| Eigene Zeile: State/Isolation | Kein Cloud-State | Account-qualifizierter bisheriger Workspace | Getrennter prod-Workspace | I |
| Eigene Zeile: Freigabe | Lokaler Test | Gate-Ergebnisse und Abnahme dokumentieren | Freigabe nach G4, Rollback nach G5 | K (450-1) |
| Eigene Zeile: Budget | Keine EC2-Kosten | Nach Arbeit beenden/stoppen gemäß Lab-Regeln | Ebenfalls Budget beachten; beide Instanzen kosten parallel | Betriebsregel |

Für aussagekräftige Tests müssen auf staging und prod Betriebssystemfamilie und gepinnte AMI, Java-/ttyd-Version, nginx-/systemd-Vorlagen, Netzwerkpfade, JVM-Limits und die jeweils geprüften Artefakt-Digests übereinstimmen. Verschiedene aktuell aktive Versionen sind während einer Abnahme beabsichtigt. Größe darf abweichen, vermindert dann aber die Aussagekraft von Kapazitätstests.

Unterschiedliche IPs, Instanz-IDs, Environment-Namen, CIDRs und Zugriffsrechte kommen aus Infrastruktur und Konfiguration. Vor jedem Eingriff werden Konto, Workspace und Ziel-URL kontrolliert. Der Workflow verlangt staging/prod als feste Auswahl. Outputs tragen den Umgebungsnamen und der Konfigurationshelfer weist Mischungen zurück. Der sichtbare STAGING-Hinweis kommt aus der Laufzeitkonfiguration. Weitergehender Zugriffsschutz für die öffentliche Spielkonsole bleibt konzeptionell.

## 3. Promotion und Entscheidungspunkte

```mermaid
flowchart LR
  D[dev lokal: Änderung] --> G1{G1 Commit → main}
  G1 --> M[main]
  M --> G2{G2 Tag / Release-Build}
  G2 --> A[Einmal gebaute Assets + SHA256SUMS]
  A --> G3{G3 Release → staging}
  G3 --> S[staging: Smoke und Abnahme]
  S --> G4{G4 staging → prod}
  G4 --> P[prod: dieselben Bytes]
```

G1–G5 werden ausschließlich im [Quality-Gate-Kapitel](quality-gates.md) präzisiert. 324-2 implementiert die automatische Bereitstellung nach staging und einen manuellen Prod-Bootstrap. Automatische Promotion, Ablehnungsregister und Prod-Schutzregeln folgen erst in 324-3; ein grüner Build allein ist keine fachliche Prod-Freigabe.

### Szenario A – Normale Promotion

| Schritt | main | dev | staging | prod |
| --- | --- | --- | --- | --- |
| Ausgangslage | v1.2.0 | lokal v1.2.0 | 1.2.0 | 1.2.0 |
| Änderung und G1 | Commits für 1.3.0 | lokaler Kandidat | 1.2.0 | 1.2.0 |
| Tag, G2/G3 | Tag v1.3.0 | nächster lokaler Stand | 1.3.0 nach Release-Deploy | 1.2.0 |
| Abnahme und G4 | unverändert | unabhängig | 1.3.0 freigegeben | 1.3.0 nach bewusster Promotion |

JAR und Frontend-ZIP einschließlich ihrer Digests werden weitergereicht. Ein erneuter Build für prod könnte andere Bytes liefern und die Abnahme ungültig machen. Push prüft nur; Tag baut und deployt staging; ein späterer Promotion-Aufruf mit Freigabe bringt genau die geprüften Assets nach prod.

### Szenario B – Abgelehnter Release

| Schritt | main | dev | staging | prod |
| --- | --- | --- | --- | --- |
| Ausgangslage | v1.2.0 | lokal | Backend/Frontend 1.2.0 | Backend/Frontend 1.2.0 |
| v1.3.0 Backend fehlerhaft | v1.3.0 | Fehler reproduzieren | Backend 1.3.0 abgelehnt, Frontend 1.2.0 | unverändert 1.2.0/1.2.0 |
| Korrektur + Frontendänderung | Tag v1.4.0 | lokaler Fix | Kandidat 1.4.0 | unverändert 1.2.0/1.2.0 |
| G4 bestanden | v1.4.0 | unabhängig | geprüftes Paar 1.4.0/1.4.0 | beide Komponenten 1.4.0 |

Ein reiner Versionsvergleich 1.3.0→1.4.0 würde die seit Prod 1.2.0 fehlenden Backendänderungen übersehen. Selbst wenn nach der Korrektur zuletzt nur Frontend-Dateien hinzukommen, müssen nach prod beide Komponenten. Die zukünftige Promotion vergleicht getrennt gegen die tatsächlich aktiven Komponenten-Tags der Zielumgebung. Der heutige automatische staging-Releasevergleich setzt eine lückenlose Folge voraus; nach ausgelassenem/fehlgeschlagenem Deployment wird bewusst mit `--force` auf einen vollständigen Release synchronisiert. Abgelehnte Tags sind keine Rollback-Ziele.

### Szenario C – Hotfix

| Schritt | main | dev | staging | prod |
| --- | --- | --- | --- | --- |
| Fehlerbericht | unfertige 1.4.0-Commits | Featurearbeit | 1.3.0 in Abnahme | 1.2.0 fehlerhaft |
| Fix ab prod-Tag | unverändert | hotfix/1.2.1 ab v1.2.0 | 1.3.0-Kandidat dokumentiert | 1.2.0 |
| Hotfix-Abnahme | unverändert | lokaler Hotfix-Test | vorübergehend 1.2.1 | 1.2.0 |
| G4 / Notfallfreigabe | Fix zurückführen | unabhängig | 1.2.1 freigegeben | 1.2.1 |
| Nachbereitung | Fix in 1.4.0 enthalten | Featuretests erneut | 1.3.1 mit Fix erneut abnehmen | 1.2.1 |

Wir vergleichen zwei Wege: Fix direkt auf main (einfach, aber unfertige Funktionen würden mit ausgeliefert) und einen Hotfix-Branch ab dem tatsächlich aktiven Prod-Tag (zusätzliche Rückführung nötig, aber isolierter Umfang). Wir wählen `hotfix/1.2.1` ab v1.2.0; der Tag v1.2.1 liegt auf dem geprüften Fix-Commit, nicht auf einem beliebigen main-Stand.

Für den Testort sind eine temporäre dritte Cloud-Umgebung (isoliert, aber Budget/Einrichtung nötig) und eine befristete Unterbrechung der Staging-Abnahme möglich. Im kleinen Lab wählen wir Letzteres: aktives 1.3.0-Paar/Abnahme sichern, 1.2.1 auf staging testen, nach Freigabe den Fix per cherry-pick in main und den Abnahmebranch übernehmen, dort als 1.3.1 neu veröffentlichen und die Abnahme erneut starten. 1.3.0 ohne den Fix darf nicht mehr nach prod, sonst kehrt der Fehler zurück.

```mermaid
gitGraph
  commit id: "Basis" tag: "v1.2.0"
  branch hotfix/1.2.1 order: 2
  checkout main
  branch release/1.3
  commit id: "Kandidat" tag: "v1.3.0"
  checkout main
  merge release/1.3
  commit id: "unfertig 1.4"
  checkout hotfix/1.2.1
  commit id: "Hotfix" tag: "v1.2.1"
  checkout main
  cherry-pick id: "Hotfix"
  checkout release/1.3
  cherry-pick id: "Hotfix" tag: "v1.3.1"
```

Der Hotfix-Branch wird mit `git switch -c hotfix/1.2.1 v1.2.0` angelegt. Der Ablauf des Fixes und seine Rückführung:

```mermaid
flowchart LR
  B[v1.2.0] --> R[v1.3.0] --> M[main: unfertig 1.4]
  B --> H[hotfix/1.2.1: Fix und Tag v1.2.1]
  H --> S[staging-Prüfung] --> F[Freigabe] --> P[prod 1.2.1]
  H --> C[cherry-pick nach main und release/1.3]
  C --> N[v1.3.1: neue Abnahme]
```

Stand 09.12.2026: Die Umsetzung zu 324-3 erlaubt isolierte Hotfix-Tags ausserhalb main, prüft Regression vorher/nachher, vergleicht je Zielkomponente mit der laufenden Version und verwendet keine Latest-Auswahl. Hotfix-Releases erhalten --latest=false. Der aktuelle Ablauf und noch offene menschliche/Cloud-Nachweise stehen in [324-3-checkliste.md](324-3-checkliste.md).

### Szenario D – Rollback oder Hotfix?

| Schritt | main | dev | staging | prod |
| --- | --- | --- | --- | --- |
| Fehler nach Promotion | v1.4.0 | Diagnose | 1.4.0 | 1.4.0 fehlerhaft |
| Rollback möglich | unverändert | Fix vorbereiten | Diagnose 1.4.0 | letztes gutes Paar 1.3.1 |
| Rollback ungeeignet | Fix-Branch ab produktivem Stand | gezielter Fix | 1.4.1 prüfen | bis Freigabe kontrollierter Betrieb, danach 1.4.1 |

Rollback ist meist schneller, wenn unveränderte, freigegebene Assets vorhanden und Daten kompatibel sind. Ein Hotfix ist nötig, wenn die alte Version denselben Fehler hat, eine wichtige Sicherheitskorrektur verlieren würde oder Daten nicht mehr lesbar wären. Ein Hotfix braucht zusätzliche Änderung und Tests; ein Rollback riskiert Funktionsverlust und bei persistenten Daten einen Schema-Konflikt. Technisch wird das letzte freigegebene Komponentenpaar explizit ohne Änderungserkennung erneut installiert und danach geprüft. Bei geändertem Spielstandformat wären ein getesteter Restore/Down-Migration oder ein vorwärtskompatibler Fix nötig; blindes Zurücksetzen des JAR genügt nicht.

## 4. Verbindliche Projektregeln

Featureänderungen kommen per geprüftem Branch nach main. Reguläre Releases werden als stabile vX.Y.Z-Tags auf einem geprüften main-Commit veröffentlicht. Hotfixes zweigen vom aktiven Prod-Tag ab, erhalten eine Patch-Version und müssen zurück nach main und in noch offene Release-Kandidaten. Ein Tag wird nicht auf neue Bytes umgebogen. Abgelehnte Kandidaten bleiben dokumentiert; eine Korrektur benötigt einen neuen Tag und eine neue Abnahme.

Die Freigabe gilt für ein Komponentenpaar mit Digests, nicht nur für einen Versionsnamen. Jede Umgebung erhält eigene Endpoints und State; nichts wird pro Ziel neu gebaut. Manuelle Prod-Installation in 324-2 ist ein dokumentierter Bootstrap, noch keine automatische Promotion. Rollback- und Notfallregeln einschließlich Befugnissen stehen im [Quality-Gate-Kapitel](quality-gates.md).

## 5. Infrastrukturentscheidung und Übernahme (324-2)

| Ansatz | State und Risiko bei falschem destroy | Aufwand der Übernahme |
| --- | --- | --- |
| Modul + Root-Verzeichnis je Umgebung | State je Root; falsches Verzeichnis kann trotzdem die falsche Umgebung löschen, daher Konto-/Zielprüfung nötig | Bestehende Ressourcen müssten mit moved-Blöcken/state mv ins Modul adressiert werden; höhere Migrationskomplexität |
| Gemeinsamer Root + Workspaces + kleine Variablendateien | Eigenständiger State je Workspace; falscher Workspace bleibt gefährlich, ist keine IAM-Grenze | Bestehender account-qualifizierter lab-Workspace kann unverändert Staging verwalten; keine State-Kopie erforderlich |

Entscheid: gemeinsamer Root unter `infra/`, feste Parameterdateien unter `infra/environments/` und ein Konto-/Ziel-prüfender Helfer `scripts/infra/environment.ps1`. Er wählt staging als bestehenden Workspace `lab-<Konto>` und prod als `prod-<Konto>`. So bleiben die Ressourcenadressen gleich. Vor Änderungen wird der State lokal unter `.tools/state-backups/` gesichert; dieser Ordner ist ignoriert. Keine doppelte State-Verwaltung derselben Instanz.

Für die Übernahme wird staging logisch umbenannt, ohne Instanz/EIP/Frontend neu zu bauen. `Environment=staging` und der EC2-Name werden als veränderbare Tags aktualisiert. Der bestehende Security-Group-Namenspräfix `tictactest-lab-` bleibt über `legacy_resource_prefix=lab` erhalten, weil dessen Änderung einen Ressourcenaustausch verursachen könnte. Die Gruppe ist durch Tags eindeutig staging zugeordnet. Keine neue environmentabhängige user_data bei der Übernahme: `user_data_replace_on_change=true` würde sonst die Instanz ersetzen und App-Dateien verlieren.

Prod verwendet denselben Root mit `environment=prod` und ohne Legacy-Präfix. Für prod wird ein neuer State angelegt; eigene EIP, Instanz und Security Group entstehen. Der lokale Helfer bindet Pläne an Konto und Umgebung und verlangt vor einem Destroy die normale OpenTofu-Bestätigung. Die später geforderte Isolation wird erst nach Kontrolle beider Instanz-IDs durch einen gezielten Staging-Abbau/-Wiederaufbau bei laufendem Prod nachgewiesen. Dabei darf keine Prod-Ressource im Staging-Destroy-Plan stehen.

`moved` und `tofu state mv` wären bei geänderten Ressourcenadressen nötig. Hier bleiben diese identisch; weder Import noch State-Verschiebung ist erforderlich. Tatsächliche Pläne, IDs, URL-Vergleiche, neue Ressourcen und der Isolationstest werden ausschließlich nach Ausführung in [environments-evidence.md](environments-evidence.md) dokumentiert.

Workspace-Trennung ersetzt keine IAM-Grenze und kein `prevent_destroy`. Die optionalen Prod-Löschschutz-/Banner-/TLS-Erweiterungen sind in diesem Auftrag nicht implementiert. Referenzen: [OpenTofu Workspaces](https://opentofu.org/docs/cli/workspaces/) und [state mv](https://opentofu.org/docs/cli/commands/state/mv/). Für die heutige Migration genügt derselbe Ressourcenadressraum im unveränderten Staging-State.

## 6. GitHub Environments

Der Release-Workflow ruft den gemeinsamen Deploy-Workflow ausdrücklich mit `target_environment=staging` auf. Manueller Dispatch erlaubt die feste Auswahl staging/prod für Wiederaufbau und den initialen Prod-Deploy. Jobs binden die ausgewählte GitHub-Environment; `concurrency` serialisiert pro Ziel. `environment-info.yml` zeigt nur die sechs nicht geheimen Output-Variables und prüft den Zielnamen.

Beide Environments verwenden dieselben Namen: `DEPLOYMENT_ENVIRONMENT`, `AWS_REGION`, `INSTANCE_ID`, `FRONTEND_URL`, `TERMINAL_URL`, `BACKEND_VERSION_URL`. `configure-github.mjs OUTPUTS staging|prod` validiert alle Werte vor dem Schreiben, insbesondere Umgebung und gemeinsame URL-Origin. Nach jedem Apply werden alle sechs aus den frischen Outputs übertragen. Gemeinsame Lab-Credentials gehören als drei Repository-Secrets zusammen; es gibt beim SSM-Ansatz keine SSH-Schlüssel. Details und Priorität gleichnamiger Werte: [deployment.md](deployment.md).
