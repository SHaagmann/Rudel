# Prüfprotokoll für RUDEL 1.0.0

## Automatisierte Prüfung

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
