# RUDEL mit GitHub Actions veröffentlichen

## Testlauf

Bei einem Push auf `main` oder über [RUDEL Windows → Run workflow](https://github.com/SHaagmann/Rudel/actions/workflows/windows.yml) laufen Tests und Windows-Build. Das ZIP-Artefakt `RUDEL-<Version>-windows-x64` enthält den unsignierten Testinstaller, die Spielanleitung und das Changelog. Die Artefakte des Testlaufs bleiben sieben Tage verfügbar. Auch bei manuellem Start auf einem Tag wird kein Release veröffentlicht.

## Stabile Version

1. Änderungen auf `main` einchecken. Optional eine redaktionelle Zusammenfassung in `docs/releases/1.2.0.md` ablegen. Die Datei enthält den Text unterhalb der automatisch erzeugten Versionsüberschrift. Ohne Datei werden die Commit-Betreffzeilen seit dem letzten stabilen Tag mit Links verwendet.
2. Im sauberen Arbeitsverzeichnis die gewünschte neue Version mit npm setzen. Das folgende Beispiel erstellt einen Versionscommit und den zugehörigen lokalen Tag.
3. Branch und Tag zusammen pushen. Der Tag-Push löst die Veröffentlichung aus.

```powershell
npm version 1.2.0
git push --atomic origin main refs/tags/v1.2.0
```

Der Workflow akzeptiert stabile Tags im Format `vX.Y.Z`. Versionsnummer, Paket-Lockfile und Tag müssen übereinstimmen. Branch- und Tag-Läufe sind getrennt. Nur der Tag-Lauf darf veröffentlichen. Die Versionsnummer der App wird beim Build aus `package.json` übernommen.

Die Anleitung wird aus dem Spielteil der README und `docs/regeln.md` erstellt. Der Windows-Runner prüft das Paket, die Desktop- und Browserabläufe, die mobile Spielleitung sowie den Signaturstatus. Der Veröffentlichungsjob erstellt einen GitHub-Herkunftsnachweis für die EXE. Dieser lässt sich mit `gh attestation verify Rudel-Setup-1.2.0.exe --repo SHaagmann/Rudel` prüfen. Er ersetzt keine Windows-Authenticode-Signatur.

Ein Entwurf wird erst nach dem Upload und dem Abgleich von Größe und SHA-256 aller drei Dateien als aktuelles Release veröffentlicht. Die [Website](https://shaagmann.github.io/rudel-site/) liest die stabile Version über GitHub aus. Bereits bestehende Releases und ältere Versionen werden nicht überschrieben. Nach einem unterbrochenen Upload den vorhandenen Entwurf vor einem erneuten Lauf prüfen. Den Tag eines veröffentlichten Builds nicht verschieben.

## Optionale Signierung des Windows-Installers

Standardmäßig bleibt `RUDEL_SIGNING` leer. Das Release weist auf die fehlende digitale Signatur hin. Der integrierte [SignPath-Schritt](https://docs.signpath.io/trusted-build-systems/github) wird nur für neue Release-Tags mit aktivierter Konfiguration ausgeführt.

Für eine kostenlose Signierung durch die [SignPath Foundation](https://signpath.org/apply) sind unter anderem eine geeignete Open-Source-Lizenz, die Freigabe des Projekts, die vorgeschriebenen Angaben zur Signierung und eine Freigabe jeder Signaturanfrage nötig. Vor der Aktivierung die [Bedingungen](https://signpath.org/terms) für alle Komponenten und die Website prüfen.

Nach der Freischaltung in SignPath ein GitHub-Actions-Projekt für dieses Repository mit einer ZIP-Artefaktkonfiguration für genau eine Datei `Rudel-Setup-*.exe` im Stammverzeichnis einrichten. Die Produktdaten und die Herkunft des Builds in der Signierrichtlinie einschränken und einen Zeitstempel anfordern. Die Integration signiert den äußeren NSIS-Installer. Die darin enthaltenen Binärdateien werden nicht einzeln signiert.

Unter **Settings → Secrets and variables → Actions** die Werte aus SignPath hinterlegen.

| Typ | Name | Wert |
| --- | --- | --- |
| Secret | `SIGNPATH_API_TOKEN` | Token mit Berechtigung zum Einreichen der Signaturanfrage |
| Variable | `SIGNPATH_ORGANIZATION_ID` | Organisations-ID |
| Variable | `SIGNPATH_PROJECT_SLUG` | Projektkennung |
| Variable | `SIGNPATH_SIGNING_POLICY_SLUG` | Kennung der produktiven Signierrichtlinie |
| Variable | `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG` | Kennung der ZIP-Konfiguration |
| Variable | `RUDEL_SIGNING` | Zum Schluss auf `signpath` setzen |

Die Signatur muss innerhalb von 55 Minuten in SignPath freigegeben werden. Bei fehlgeschlagener Signatur, fehlendem Zeitstempel oder fehlerhaften Produktdaten stoppt der Lauf vor der Veröffentlichung. Zugangsdaten gehören ausschließlich in die Secret-Verwaltung. Schreibzugriff auf Release-Tags und Workflow-Dateien auf vertrauenswürdige Personen beschränken.
