# RUDEL

Ein lokales Werwolf-Spiel für 5–20 Personen. Ein Windows-PC moderiert, alle Mitspielenden verwenden den Browser auf ihrem Handy. Gespräche finden im Raum statt. Die Spielrunde benötigt nach der Installation keinen Internetzugang.

## Erste Runde

1. **Rudel Setup 0.5.0.exe** auf dem Windows-PC (x64) ausführen und Rudel starten. Dieser Entwicklungsbuild hat keine digitale Signatur.
2. **Lobby öffnen**. Unter **Netzwerk & Hilfe** die zum WLAN passende IPv4-Adresse auswählen. Falls die Firewall fragt, den Zugriff nur im privaten Netzwerk erlauben.
3. **Dorfplatz öffnen**. Dieses zweite Fenster auf den Fernseher oder Beamer ziehen. Mit F11 oder dem Vollbildsymbol vergrößern. Dort **Ton aktivieren**. Für die Moderation muss eine lokale deutsche Stimme installiert sein. Untertitel sind voreingestellt.
4. Alle verbinden sich mit demselben WLAN, scannen den QR-Code und wählen Namen und Tierzeichen. Die Person am PC spielt ebenfalls über ihr eigenes Handy mit. Die private Steuerung bleibt auf dem PC.
5. Die erste Runde am besten mit **Klassisch** starten. Alle lesen ihre Karte und bestätigen. Nach spätestens 60 Sekunden beginnt die Nacht. Wer eine geheime Aktion hat, öffnet die eigene Karte. Für den nächsten Schritt zählt die Uhr des Servers.
6. Am Morgen diskutieren, dann auf dem Handy abstimmen. Am Ende erscheinen Rollen, Verlauf und Auszeichnungen. **Revanche in der Lobby** behält die Gruppe und die Einstellungen bei.

Beim Schließen der Steuerung endet die Sitzung. Der Spielstand einer laufenden Partie bleibt nur im Arbeitsspeicher. Wenn ein Handy kurz die Verbindung verliert, dieselbe Adresse im selben Browser wieder öffnen. Das persönliche Sitzungstoken liegt im lokalen Browserspeicher. Private Fenster, andere Browser oder eine geänderte Adresse haben keinen Zugriff darauf.

## Hilfe zum Netzwerk

- Die Adresse muss vom Handy erreichbar sein. Bei mehreren Adaptern auf die Adresse des gemeinsamen Netzes achten. Die Adressen `localhost` und `127.0.0.1` sind nur am PC nutzbar.
- Gastnetze und WLANs mit Geräteisolation können den Zugriff blockieren. VPNs können weitere Adressen einblenden. Bei geändertem Netzwerk die App vor der Runde neu starten.
- Nur in einem vertrauenswürdigen privaten Netz spielen. Der Server lauscht auf IPv4 und akzeptiert lokale bzw. private Adressen. Lokales HTTP schützt Sitzungsdaten nicht vor Mitlesen im Netz. Keine Portweiterleitung einrichten.
- Die Anzeige unter `/screen` kann auch als Zuschaueransicht verwendet werden. Die Bedienung erfordert einen zufälligen Host-Schlüssel und eine Verbindung über die lokale Loopback-Adresse. Den privaten Link geheim halten.
- Nur der Host erhält die Zusammenfassung der letzten 30 beendeten Partien. Diese enthält Datum, Gruppengröße, Sieger, Nachtzahl und Auszeichnungen mit Spielernamen. Die Datei `rudel-history.json` liegt im Electron-Benutzerdatenordner bzw. beim direkten Serverstart im aktuellen Verzeichnis. Nach Schließen des Spiels kann sie zum Löschen der Chronik entfernt werden.

## Entwicklung

Node.js ab 22.12, npm und für den Installer Windows x64. Getestet mit Node.js 24.13. Die erste Einrichtung und das erstmalige Paketieren laden Abhängigkeiten und Build-Werkzeuge.

```powershell
npm ci
npm test
npm run build
npm start
```

Der Server zeigt die drei Einstiegsadressen im Terminal. Standardport ist 3000. Ein eigener Port lässt sich vor dem Start mit `$env:PORT=3100` wählen. Die Desktop-App weicht bei belegtem Port automatisch aus. `npm run dev` baut und startet die Browserfassung. Nach Quelltextänderungen erneut bauen.

| Befehl | Ergebnis |
| --- | --- |
| `npm run desktop` | Lokale Electron-App mit Server und eigener Fensterverwaltung |
| `npm run installer` | Windows-Installer in `release/` |
| `npm test` | Vitest für Engine, Rechte, Sitzungen und 80 simulierte Runden |
| `npm run test:browser` | Nach dem Build mit installiertem Chrome fünf unabhängige mobile Browseransichten, öffentliche Anzeige und Steuerung. Für Edge vorher `$env:CHANNEL="msedge"` setzen |
| `node tests/desktop.mjs` | Nach dem Paketieren Fenster, QR-Code, Tonsteuerung, deutsche Stimme und Beenden prüfen |

## Aufbau

Die TypeScript-Projekte teilen sich eine Paketdefinition und ein Lockfile. `apps/server` stellt Fastify, Socket.IO und die Adressauswahl bereit. `packages/engine` enthält die vom Transport unabhängige Zustandsmaschine. Zufall und Zeit sind für Tests steuerbar. `packages/shared` definiert den Nachrichtenvertrag, Zod-Schemata und Rollen. Die React-Ansichten liegen in `apps/host-ui` und `apps/player-ui`, gemeinsame Komponenten in `packages/ui`. `apps/desktop` startet den gebündelten Server in Electron.

Die Zustandsprojektionen sind getrennt. Nur die eigene Verbindung erhält Rolle, Aktionsziele und private Ergebnisse. Das Rudel sieht seine Mitwölfe und ihre aktuelle Zielwahl. Der Server prüft Sitzung, Phase, Frist, gültige Ziele und bereits abgegebene Aktionen. Im Browser werden keine Entscheidungen über den Spielausgang getroffen.

[Spielregeln und Sonderfälle](docs/regeln.md) · [Bild- und Tonquellen](docs/artwork.md). Der Build legt Lizenzhinweise unter `/client-licenses.txt` und `/server-licenses.txt` ab.

## Stand der Erprobung

Entwicklungsstand 0.5.0. Die automatisierten Simulationen prüfen vollständige Abläufe. Aussagen über die Gewinnchancen der Fraktionen erfordern echte Spielrunden. Tests auf realen iPhones und Android-Geräten sowie eine Offline-Neuinstallation auf einem sauberen Windows-System stehen aus.
