# Abnahme eines TicTacTest-Releases

Für jede Abnahme eine Kopie als `docs/abnahme/<version>.md` ablegen. Ein abgelehnter Release behält sein eigenes Protokoll. Nach einer Korrektur einen neuen Tag und ein neues Protokoll verwenden.

| Angabe | Eintrag |
| --- | --- |
| Release-Tag und Quellcommit | Ausfüllen |
| Ziel, Backend-Version und Frontend-Version | Ausfüllen |
| SHA-256 beider Artefakte und Konfigurationshash | Aus dem Deployment-Bericht übernehmen |
| Release-Run und Staging-Deployment | Links ergänzen |
| Datum, Start, Ende, testende Person | Ausfüllen |
| PO, verantwortliche Person für den Release und unabhängiger Reviewer | GitHub-Namen oder zuordenbare Rollen eintragen |

| Testfall | Erwartung | Beobachtung und Nachweis | Ergebnis |
| --- | --- | --- | --- |
| TC-03 | Ganze Partie in vier getrennten Staging-Sitzungen. Neustart funktioniert. | Ausfüllen | Offen |
| TC-04 | Aktive Versionen und Prüfsummen entsprechen der Kandidatenkombination. | Ausfüllen | Offen |
| TC-05 / TZ-U01–02 | Terminal und Backend gehören zu staging. Der Hinweis ist sichtbar. Formular, Terminal und Neustart sind lesbar. | Ausfüllen | Offen |
| TC-07–09 | Betroffene negative Prüfungen und Wiederherstellung sind belegt. Hohe oder kritische Fehler sperren die Freigabe. | Ausfüllen | Offen |
| TC-10 | Drei neue Personen lesen die Regeln und schaffen je einen Zug und einen Neustart ohne Hilfe. Der PO bestätigt den Spielmodus. | Beobachtungen pro Person und PO-Entscheidung ergänzen | Offen |

Diese Fälle verbinden überprüfbare Artefakte und Betriebszustände mit der Bedienbarkeit für neue Spielende. Beobachtungen aus dem Browser und von Testpersonen werden einzeln festgehalten. Bei einem Fehler Klassifikation, Auswirkung, Issue und Nachtest vermerken. Danach Entscheidung **freigegeben**, **freigegeben mit dokumentierten Auflagen** oder **abgelehnt** mit Begründung und Zeitpunkt eintragen. Die Freigabe in GitHub benötigt weiterhin die unabhängige Bestätigung.

Die Testdauer erst nach der tatsächlichen Abnahme eintragen. Automatische Berichte können den technischen Teil belegen. Die technische Prüfung kann vom Release-Autor ausgeführt werden. Eine unabhängige Person überprüft die Freigabe, damit Fehler und Annahmen aus der Umsetzung hinterfragt werden. Bedienbeobachtungen bleiben bei Testpersonen und PO. Auf prod beschränkt sich die Browserprüfung auf eine flüchtige Partie. Fehler- und Lastversuche gehören nach staging.
