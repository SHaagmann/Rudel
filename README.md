# RUDEL

[Öffentliche Browser-Demo](https://shaagmann.github.io/rudel-site/) · [Website-Repository](https://github.com/SHaagmann/rudel-site)

RUDEL ist ein lokales Werwolf-Spiel für einen Windows-PC. Spiele alleine gegen acht Bots oder besetzt gemeinsam 5–20 Plätze mit Menschen und Bots. RUDEL moderiert auf Wunsch automatisch. Bei manueller Spielleitung kann eine zusätzliche Person die Runde am PC oder Handy leiten. Nach der Installation benötigt das Spiel keinen Internetzugang.

## Alleine spielen

Wähle im Hauptmenü **Alleine spielen**. Ziehe eine zufällige Rolle oder wähle eine der zwölf Karten und klicke auf **Solorunde starten**. Du spielst als Robin direkt am PC. Mit dir sind acht Bots im Dorf. Zwei der neun Rollen gehören anfangs zum Rudel.

Bestätige die Karte mit **Nacht beginnen**. Das Spiel hält für deine Entscheidungen und die Ergebnisse an. Die Bots führen ihre Aktionen selbst aus. Deine Rolle und Hinweise findest du in der privaten Seitenleiste. Nach dem Ausscheiden kannst du weiter zuschauen oder **Direkt zur Auflösung** wählen. Ein letzter Schuss des Jägers bleibt dir dabei erhalten.

Du brauchst weder Handy noch Zeitlimit. Starte die Solorunde mit leerer Lobby und ohne gekoppelte Spielleitung. Die Solorunde verändert die Einstellungen der normalen Lobby nicht.

## Mit Bots auffüllen

1. Öffnet die **Lobby** und lasst zuerst die Menschen beitreten. In einer manuell geleiteten Runde könnt ihr auch Plätze ohne Handy hinzufügen.
2. Wählt unter **Bots** die gewünschte Gesamtzahl und klickt auf **Auffüllen**. Bei drei Menschen und neun Plätzen kommen sechs Bots dazu. **+ Bot** ergänzt einen einzelnen Platz. Über das Kreuz am Namen oder **Bots entfernen** könnt ihr vor dem Start einzelne oder alle Bots entfernen. Die gekoppelte Handy-Spielleitung hat dieselben Möglichkeiten.
3. Startet die Partie wie gewohnt. Bots erhalten eigene Karten, führen Nachtaktionen aus und stimmen selbstständig ab. Sie bleiben bei einer Revanche in der Lobby. In der Chronik sind sie gekennzeichnet und zählen nicht zur persönlichen Namensstatistik.

Wenn noch Bots leben, kannst du in der Dorfversammlung einmal pro Tag eine andere Person anklagen, verteidigen oder als angeblicher Seher beschuldigen. Wähle dafür die Person und eine der drei Aussagen. Für einen Tischplatz kann die Spielleitung den Beitrag bei eingeblendeten Rollen eintragen. Das Gespräch im Raum hören die Bots nicht. Sie reagieren auf diese Auswahlen, eigene Erkenntnisse und offene Stimmen. Auch Wölfe können bluffen.

## Erste Runde

1. Den **Windows-Installer** aus dem [aktuellen Release](https://github.com/SHaagmann/Rudel/releases/latest) auf einem Windows-PC (x64) ausführen und RUDEL starten. Der Signaturstatus steht in den Release-Hinweisen.
2. **Lobby öffnen**. Unter **Netzwerk & Hilfe** die zum WLAN passende IPv4-Adresse auswählen. Falls die Firewall fragt, den Zugriff nur im privaten Netzwerk erlauben.
3. **Dorfplatz öffnen**. Dieses zweite Fenster auf den Fernseher oder Beamer ziehen. Mit F11 oder dem Vollbildsymbol vergrößern. Dort **Ton aktivieren**. 20 deutsche Ansagen sind enthalten. Bei fehlender Aufnahme kann eine lokale deutsche Systemstimme einspringen. Untertitel sind voreingestellt.
4. Alle verbinden sich mit demselben WLAN, scannen den QR-Code und wählen Namen und Tierzeichen. Die Person am PC spielt ebenfalls über ihr eigenes Handy mit. Die private Steuerung bleibt auf dem PC.
5. Die erste Runde am besten mit **Klassisch** starten. Alle lesen ihre Karte und bestätigen. Nach spätestens 60 Sekunden beginnt die Nacht. Wer eine geheime Aktion hat, öffnet die eigene Karte. Für den nächsten Schritt zählt die Uhr des Servers.
6. Am Morgen diskutieren, dann auf dem Handy abstimmen. Am Ende erscheinen Rollen, Verlauf und Auszeichnungen. **Revanche in der Lobby** behält die Gruppe und die Einstellungen bei.

Beim Schließen der Steuerung endet die Sitzung. Der Spielstand einer laufenden Partie bleibt nur im Arbeitsspeicher. Wenn ein Handy kurz die Verbindung verliert, dieselbe Adresse im selben Browser wieder öffnen. Das persönliche Sitzungstoken liegt im lokalen Browserspeicher. Private Fenster, andere Browser oder eine geänderte Adresse haben keinen Zugriff darauf.

## Manuelle Spielleitung

In der Lobby **Manuell** wählen, wenn eine eigene Person moderiert. Sie zählt nicht zu den 5–20 Mitspielenden. Diese Person darf alle Rollen sehen. Die anderen schauen ausschließlich auf den **Dorfplatz** oder ihr Handy.

1. Handys wie gewohnt verbinden. Für alle ohne Smartphone **Name ohne Handy** ausfüllen und **Hinzufügen** wählen. Eine Runde komplett ohne Handys funktioniert ebenfalls.
2. **Zufällig austeilen** nutzt die aktuellen Regeln. Über **Rollen selbst zuteilen** und **Mit dieser Zuteilung starten** kann die Spielleitung die Besetzung jeder Karte bestimmen. Die Rollenverteilung dieser Runde wird dadurch zu „Eigene Regeln“.
3. **Rollen einblenden** zeigt die private Übersicht. Personen am Tisch ihre Rolle diskret mitteilen. Die Person links auswählen und rechts den Erhalt oder die gewünschte Aktion bestätigen. Bereits abgegebene Aktionen können nicht überschrieben werden. Das gilt auch für die Spielleitung.
4. Die Hinweise zur aktuellen Phase vorlesen oder frei sprechen. Ein Text über **Ansage zeigen** erscheint auf dem Dorfplatz und auf den Handys bis zur nächsten Phase. Die automatische Stimme schweigt. Musik und Geräusche können weiterlaufen.
5. Die Uhr dient zur Orientierung. Auch nach Ablauf sind Eingaben möglich. **Nächste Phase** schließt das Fenster. Bei offenen Entscheidungen ist eine zweite Bestätigung nötig. Fehlende Eingaben verfallen. Die Engine wertet weiterhin alle Aktionen, Folgeaktionen und Siege aus.

Geheime Handystimmen erscheinen auch in der Spielleitung nur als bestätigt. Wer am Tisch eine Wahl für andere einträgt, kennt diese Stimme zwangsläufig. Bei **Automatisch** bleibt die Rollenübersicht gesperrt. Mit **Phasen manuell freigeben** kann ein mitspielender Host den Wechsel steuern, während die normalen Fristen weiter gelten.

### Spielleitung auf dem Handy

1. Am PC die Lobby öffnen und **Manuell** wählen. Unter **Netzwerk & Hilfe** die WLAN-Adresse prüfen.
2. In der privaten Steuerung **Handy koppeln** wählen. Den privaten QR-Code nur mit dem Handy der Spielleitung scannen. Der Code gilt zwei Minuten und lässt sich einmal verwenden. Der normale QR-Code auf dem Dorfplatz bleibt für Mitspielende bestimmt.
3. Vom Handy aus Plätze hinzufügen, Karten verteilen, Entscheidungen eintragen und die Phasen wechseln. Der Windows-PC muss währenddessen laufen. Die Regeln, Chronik und Kopplung verwaltet weiterhin der PC.
4. Bei einer Unterbrechung denselben Tab erneut laden. Falls der Tab geschlossen wurde, am PC **Handy trennen** und neu koppeln. Die Kopplung gilt auch für eine Revanche. Nach der letzten Runde trennen. Ein Wechsel zu **Automatisch** oder das Beenden der App beendet die Kopplung ebenfalls.

### Vibration bei eigenen Aktionen

Auf unterstützten Geräten ist die Vibration zunächst eingeschaltet. In der Lobby **Testen** antippen. Die Einstellung bleibt im Browser für dieselbe Adresse gespeichert. Bei einer offenen Entscheidung erscheint **Du bist dran**. Lass den Spiel-Tab sichtbar und das Handy entsperrt. Nach einem Neuladen kann ein erneutes Antippen erforderlich sein. Wenn kein Signal spürbar ist, prüfe Vibration, Lautlosmodus und „Nicht stören“ in den Geräteeinstellungen. Ohne Vibrationsunterstützung bleibt der sichtbare Hinweis.

## Persönliche Einstellungen

Unter **Spielregeln** können bis zu 15 Vorlagen benannt, gespeichert und geladen werden. Nach dem Laden **Übernehmen** wählen. Die zuletzt übernommenen Regeln bleiben lokal gespeichert. Beim Neustart bleibt die private Spielleitung zunächst aus. Bei aktivierter Verbindungspause setzt der Host die Runde nach der Rückkehr eines Spielers bewusst fort.

Die Kulissen und Musikstücke **Wolfswald** und **Nebelklippen** lassen sich unabhängig kombinieren. **Eigene Ansagen** erlaubt bis zu fünf kurze lokale Audiodateien pro Phase mit jeweils höchstens 5 MB. Diese werden im lokalen Browserspeicher derselben Adresse gespeichert und ersetzen dort die mitgelieferten Ansagen. Am besten den Dorfplatz über die Steuerung öffnen. In einem anderen Browser oder bei einer anderen Portnummer stehen eigene Aufnahmen getrennt zur Verfügung.

## Hilfe zum Netzwerk

- Die Adresse muss vom Handy erreichbar sein. Bei mehreren Adaptern auf die Adresse des gemeinsamen Netzes achten. Die Adressen `localhost` und `127.0.0.1` sind nur am PC nutzbar.
- Gastnetze und WLANs mit Geräteisolation können den Zugriff blockieren. VPNs können weitere Adressen einblenden. Bei geändertem Netzwerk die App vor der Runde neu starten.
- Nur in einem vertrauenswürdigen privaten Netz spielen. Der Server lauscht auf IPv4 und akzeptiert lokale bzw. private Adressen. Lokales HTTP schützt Sitzungsdaten nicht vor Mitlesen im Netz. Keine Portweiterleitung einrichten.
- Die Anzeige unter `/screen` kann auch als Zuschaueransicht verwendet werden. Die PC-Steuerung erfordert einen zufälligen Host-Schlüssel und eine lokale Loopback-Verbindung. Für die eingeschränkte Spielleitung unter `/leitung` gibt es eine eigene Sitzung. Beide Links geheim halten.
- Nur der Host erhält die Chronik der letzten 30 beendeten Partien. Sie enthält Datum, Dauer, Modus, Namen, Rollen, Überlebende, Gewinner, MVP, Auszeichnungen und Verlauf. Abgebrochene Partien zählen nicht. Einzelstimmen erscheinen nur bei offener Wahl. Die Chronik lässt sich im Hauptmenü löschen. Frühere Kurzfassungen aus Version 0.5 bleiben lesbar. Die Datei `rudel-history.json` liegt im Electron-Benutzerdatenordner bzw. beim direkten Serverstart im aktuellen Verzeichnis. Einstellungen und Vorlagen liegen daneben in `rudel-history.json.settings.json`. Sitzungsschlüssel werden nicht mitgespeichert.

## Entwicklung

[Windows-Builds und Releases](https://github.com/SHaagmann/Rudel/actions/workflows/windows.yml) · [Anleitung zur Veröffentlichung und Signierung](docs/release.md)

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
| `npm run test:director` | Manuelle Tischrunde, private Ergebnisse, öffentliche Ansage und Chronik |
| `npm run test:bots` | Solorunde, Handy-Spielleitung, gemischte Jagd, Diskussion und Abstimmung |
| `$env:MOBILE_DIRECTOR="1"; npm run test:director` | Dieselbe Partie über ein gekoppeltes Handy im Browserprofil, einschließlich erneutem Laden und Trennung |
| `$env:TEST_BUZZ="1"; npm run test:browser` | Prüft Vibrationsaufrufe mit simulierter Browser-API, Einstellung und Aktionszuordnung |
| `npm run test:desktop` | Nach dem Paketieren die Fenster, QR-Code, 26 lokale Audiodateien und Beenden prüfen |
| `$env:BALANCE="1"; npm test` | Zusätzlich 8.000 Modellrunden ausführen und die CSV neu schreiben |

## Aufbau

Die TypeScript-Projekte teilen sich eine Paketdefinition und ein Lockfile. `apps/server` stellt Fastify, Socket.IO und die Adressauswahl bereit. `packages/engine` enthält die vom Transport unabhängige Zustandsmaschine. Zufall und Zeit sind für Tests steuerbar. `packages/shared` definiert den Nachrichtenvertrag, Zod-Schemata und Rollen. Die React-Ansichten liegen in `apps/host-ui` und `apps/player-ui`, gemeinsame Komponenten in `packages/ui`. `apps/desktop` startet den gebündelten Server in Electron.

Die Zustandsprojektionen sind getrennt. Im Automatikmodus erhält jede Person ihre eigenen privaten Ergebnisse. Ein vor dem Start ausdrücklich gewählter Spielleiter erhält die zusätzliche Rollenansicht über die authentifizierte Steuerung. Das Rudel sieht seine Mitwölfe und ihre aktuelle Zielwahl. Der Server prüft Sitzung, Phase, Frist, gültige Ziele und bereits abgegebene Aktionen. Im Browser werden keine Entscheidungen über den Spielausgang getroffen.

[Spielregeln und Sonderfälle](docs/regeln.md) · [Bild- und Tonquellen](docs/artwork.md). Der Build legt Lizenzhinweise unter `/client-licenses.txt` und `/server-licenses.txt` ab.

## Stand der Erprobung

[Testprotokoll und Balancing](docs/tests.md) · [Simulation als CSV](docs/simulation.csv). Die Tests umfassen eine Android-WebView im Emulator und iPhone-Browserprofile in WebKit. Ein Test auf physischen Handys sowie eine Neuinstallation auf einem frisch aufgesetzten Windows-System stehen aus.
