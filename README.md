# Escape Room für Idioten

3D-Escape-Room im Browser: 12 Räume, 12 schwere Rätsel, 12 peinlich einfache Lösungen.

## Bei Cloudflare Workers veröffentlichen

Du brauchst [Node.js](https://nodejs.org) (Version 22 oder neuer) und ein kostenloses Cloudflare-Konto.

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npm run deploy
```

Danach zeigt Wrangler die Adresse an, zum Beispiel `https://escape-room-fuer-idioten.DEIN-NAME.workers.dev`. Den Namen änderst du in `wrangler.jsonc`. Es gibt keinen Server-Code, Cloudflare liefert nur fertige Dateien aus.

## Lokal ansehen

```bash
npm run dev
```

`npm run preview` startet dasselbe mit der Cloudflare-Umgebung.

## Steuerung

| | PC | iPad und Handy |
|---|---|---|
| Gehen | W A S D | linke Seite ziehen |
| Umsehen | Maus | rechte Seite wischen |
| Benutzen, aufheben | E oder Linksklick | antippen |
| Gegenstand wählen | 1 bis 6, Mausrad | Inventar antippen |
| Anwenden, drehen, kombinieren, werfen | F, R, C, G | Knöpfe rechts |
| Hinweis, Ton, Pause | H, M, Esc | Knöpfe oben |

## Aufbau

- `src/rooms/`: ein Raum je Datei, mit allen Texten, falschen Wegen und Enden
- `src/core/`: Physik, Ton, Eingabe, Spielleiter, Oberfläche
- `tests/`: spielt alle Räume automatisch durch

## Tests

Die Tests brauchen einmalig Playwright:

```bash
npm install --no-save playwright && npx playwright install chromium
```

```bash
npm test
```

## Lösungen (Achtung, Spoiler)

<details><summary>Anzeigen</summary>

| Raum | Richtige Lösung | Geheimes Ende |
|---|---|---|
| 1 Büro | An der Klinke ziehen | Urlaubsantrag stempeln, in den Postausgang legen |
| 2 Küche | Schokoladenschlüssel unter der Lampe schmelzen, echten Schlüssel nehmen | Mit dem Flyer Pizza bestellen |
| 3 Gefängnis | Hinter der Wäsche um das Gitter herumgehen | Dienstmütze aufsetzen, Sprechanlage benutzen |
| 4 Labor | Stecker ziehen | Schrumpftrank mischen, durchs Mauseloch |
| 5 Pyramide | Schlüssel unter der Fußmatte | In Klopapier wickeln, in den Sarkophag |
| 6 U-Boot | Luke dreimal drehen, hochklettern | Mit dem Pömpel den Stöpsel ziehen |
| 7 Museum | Das Kunstwerk „Tür“ ist die Tür | Banane mit Klebeband in den leeren Rahmen |
| 8 Bad | Hände waschen | Klorolle richtig herum aufhängen |
| 9 Tresorraum | Code steht auf der Rückseite des Tresors | Den Cent am Schalter einzahlen |
| 10 Spukschloss | Licht anmachen | Dem Gespenst Kakao bringen |
| 11 Raumstation | 20 Sekunden nichts anfassen | Batterien in die Fernbedienung, Weltall umschalten |
| 12 Regieraum | Schiebetür zur Seite schieben | Headset auf, Chefsessel übernehmen |

</details>
