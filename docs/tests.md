# Prüfprotokoll für RUDEL

## Änderungen in 1.2.0

- `tests/bots.test.ts` spielt 1.200 Solorunden mit allen zwölf Rollen und 80 gemischte Partien über die fünf Regelmodi und alle Dorfgrößen. Weitere Fälle prüfen die gemeinsame Jagd, Pause, geheime Stimmen und die Verteilung der Eingaberechte.
- `tests/server.test.ts` prüft, dass nur die private PC-Steuerung die Solokarte erhält, dass eine belegte Lobby geschützt bleibt und dass nach der Solorunde die ursprünglichen Einstellungen wieder gelten.
- `npm run test:bots` spielt am PC eine Solorunde inklusive Neuladen und kombiniert anschließend einen Handyspieler, einen Tischplatz und vier Bots mit einer gekoppelten Spielleitung im mobilen Browserprofil. Der Test umfasst die gemeinsame Jagd, die Dorfversammlung und die Abstimmung.
- `npm run test:desktop` öffnet zusätzlich im Windows-Paket eine Solorunde als Seher und prüft das Ergebnis der ersten Untersuchung.

## Änderungen in 1.1.0

- Mit `BALANCE=1` liefen alle 37 Tests einschließlich 8.000 Modellrunden. Der zusätzliche Servertest prüft Einmalcode, getrennte Rechte, Wiederverbindung und Widerruf der Handy-Sitzung.
- Der Chrome-Test mit `MOBILE_DIRECTOR=1` öffnet die private Einladung im mobilen Browserprofil über die Lobby-Adresse, lädt den Tab neu und leitet eine vollständige Tischrunde. Anschließend trennt der PC die Verbindung. Der Test liest den Einladungswert aus der autorisierten PC-Sitzung. Eine Kamera wird dabei nicht verwendet.
- Mit `TEST_BUZZ=1` zeichnet der Browsertest die Aufrufe einer nachgebildeten Vibrations-API für die fünf Spielenden auf. Er prüft die gespeicherte Einstellung, den Testknopf, die Kartenverteilung und das Signal für den Seher. Ob ein Gerät tatsächlich vibriert, lässt sich damit nicht feststellen.
- Die gepackte Windows-App wurde mit frischem Profil gestartet. Beide Fenster und die 26 lokalen Tondateien wurden geprüft. Eine Neuinstallation über den Assistenten und Tests mit physischen Handys stehen aus.

## Bisherige Prüfung in 1.0.0

- Node.js 24.13, Windows x64, TypeScript-Prüfung und Vite-Produktionsbuild.
- `npm test` prüft die Spielregeln und den Nachrichtenvertrag. Mit gesetztem `BALANCE=1` liefen alle 36 Tests inklusive des längeren Simulationslaufs.
- Manuelle Runde mit fünf Tischplätzen, eigener Zuteilung, freier Ansage, privater Seherantwort, Angriff, Wahl, Dorfsieg und Revanche. Ein Neustarttest prüft Spielhistorie, gespeicherte Vorlagen, Löschung und die Rückkehr zur geschützten Automatik.
- Browserablauf mit fünf getrennten Sitzungen über die lokale Adresse in Chrome und Edge. Dazu ein Durchlauf mit fünf mobilen WebKit-Profilen und ein gemischter Lauf mit Android-17-WebView auf einem frischen Emulator und vier Chrome-Sitzungen. Der Browsertest kürzt Wartezeiten durch die Phasensteuerung ab. Der Simulationstest verwendet die Serverfristen.
- Windows-Installer mit NSIS gebaut. Das eingebettete Anwendungspaket wurde in einen separaten leeren Ordner entpackt und mit neuem Profil geöffnet. Der Test blockiert externe Seitenanfragen im Browserkontext und prüft das zweite Fenster, den QR-Code, die Tonsteuerung, die Decodierung aller 26 lokalen Tondateien und das Abschalten des Servers.

Die Windows-Installation über den Assistenten auf einem neuen, physisch getrennten Rechner, echte iPhones und Android-Handys, das Scannen über eine Smartphone-Kamera sowie die Spielbalance mit realen Gruppen sind noch zu erproben. WebKit unter Windows bildet nicht alle Eigenheiten von Safari auf iOS ab. Der Windows-Build ist unsigniert.

## Modellrunden

`tests/balance.test.ts` simuliert bei fester Zufallsfolge 100 Spiele je Modus und Gruppengröße. Die Tabelle [simulation.csv](simulation.csv) enthält die Ergebnisse für die 80 Kombinationen. Die Spielfiguren folgen einfachen Regeln. Wölfe koordinieren sich auf ein Ziel. Dorfbewohner folgen mit einer festgelegten Wahrscheinlichkeit einem gemeinsamen Verdacht oder dem Hinweis des Sehers. Weitere Aktionen treffen zufällige gültige Ziele. Der Narr verfolgt im Modell keine eigene Bluffstrategie.

| Modus | Siege des Rudels vor der Anpassung | Siege des Rudels danach |
| --- | ---: | ---: |
| Klassisch | 1.098 / 1.600 | 816 / 1.600 |
| Schnellrunde | 1.098 / 1.600 | 816 / 1.600 |
| Expertenmodus | 701 / 1.600 | 701 / 1.600 |
| Chaos | 898 / 1.600 | 768 / 1.600 |
| Eigene Regeln mit Standardwerten | 1.098 / 1.600 | 816 / 1.600 |

**Auswirkung auf die Voreinstellungen.** Die bisherige Faustformel war die gerundete Gruppengröße geteilt durch fünf. Bei 20 Personen gewann das Rudel damit 77 von 100 klassischen Modellrunden. Mit drei statt vier Wölfen gewann es 52. Die Gruppengrößen 5–9, 10–17 und 18–20 starten jetzt mit einem, zwei beziehungsweise drei Wölfen. Der Expertenmodus behält die frühere Formel. Die manuelle Wahl der Wolfszahl hat Vorrang.

Das Modell nutzt für Klassisch, Schnellrunde und unveränderte eigene Regeln dieselben Entscheidungen. Es simuliert keine Unterschiede im Gespräch durch kürzere Timer. Daher liefern diese drei Reihen gleiche Ergebnisse. Die Quoten beschreiben die Reaktion des Modells auf die Regeländerung und lassen sich nicht als Gewinnprognose auf eine reale Gruppe übertragen.

## Nachstellen

```powershell
npm ci
$env:BALANCE="1"
npm test
npm run build
npm run test:director
npm run test:browser
$env:CHANNEL="msedge"
npm run test:browser
node_modules/.bin/playwright-core install webkit
$env:CHANNEL="webkit"
npm run test:browser
npm run installer
npm run test:desktop
```

Der optionale Android-Lauf kann eine eigens für den Test geöffnete, leere Android-WebView über den lokalen Testport in `RUDEL_WEBVIEW_PORT` verwenden. Der Desktop-Test verwendet standardmäßig die App in `release/win-unpacked`. Für ein getrennt entpacktes Paket akzeptiert er den Pfad zur EXE über `RUDEL_EXE`.
