# AUTDOGS Stats-API

Öffentliche, nur lesende Schnittstelle von autdogs.at für Ingame-Bots. **Kein API-Schlüssel nötig.**
Liefert die Statistik eines Spielers von den AUTDOGS-WARDOGS-Servern und einen fertigen Begrüßungstext.

## Endpunkt

```
GET https://autdogs.at/api/stats/<SteamID64>?name=<Ingame-Name>&server=<Servername>
```

| Parameter | Pflicht | Bedeutung |
|---|---|---|
| `<SteamID64>` (Pfad) | ja | 17-stellige SteamID64, z. B. `76561198216342725` |
| `name` (Query) | nein | Ingame-Name für den Begrüßungstext, max. 40 Zeichen |
| `server` (Query) | nein | Servername für den Begrüßungstext, max. 80 Zeichen. Ein Zusatz wie ` - discord.gg/xyz` wird abgeschnitten. Standard: `AUTDOGS` |

Kurzanleitung als JSON: `GET https://autdogs.at/api/stats`

## Statuscodes

| Status | Bedeutung |
|---|---|
| `200` | Immer bei gültiger SteamID, auch wenn der Spieler unbekannt ist. Ob Werte vorhanden sind, steht in `known`. |
| `400` | Keine gültige SteamID64 (nicht 17 Ziffern). Body: `{ "error": "Ungültige SteamID." }` |
| `429` | Mehr als 120 Anfragen pro Minute von derselben IP. Body: `{ "error": "Zu viele Anfragen. Bitte kurz warten." }` |

Alle Antworten sind JSON mit `Cache-Control: no-store`.

## Antwort: bekannter Spieler (`known: true`)

Beispiel (Aufbau echt, Zahlen beispielhaft):

```json
{
  "known": true,
  "steamId": "76561190000000001",
  "name": "Beispiel",
  "clanTag": null,
  "rank": "Gefreiter",
  "hours": 3.54,
  "firstSeen": 1795807617950,
  "lastSeen": 1795831858090,
  "previousSeen": null,
  "lifetime": {
    "kills": 85, "deaths": 24, "kd": 3.54, "playMs": 12744967, "rounds": 3, "cash": 0, "headshots": 0, "headshotRate": null,
    "tracked": { "kills": true, "deaths": true, "playMs": true, "rounds": true, "cash": false, "headshots": false }
  },
  "month": {
    "key": "2026-11",
    "kills": 85, "deaths": 24, "kd": 3.54, "playMs": 12744967, "rounds": 3, "cash": 0, "headshots": 0, "headshotRate": null,
    "tracked": { "kills": true, "deaths": true, "playMs": true, "rounds": true, "cash": false, "headshots": false }
  },
  "season": {
    "id": "sb2981ccb", "name": "Season 3", "startsAt": 1794438000000, "endsAt": 1802703540000, "complete": true,
    "kills": 85, "deaths": 24, "kd": 3.54, "playMs": 12744967, "rounds": 3, "cash": 0, "headshots": 0, "headshotRate": null,
    "tracked": { "kills": true, "deaths": true, "playMs": true, "rounds": true, "cash": false, "headshots": false }
  },
  "profileUrl": "https://autdogs.at/spieler/76561190000000001",
  "updatedAt": 1795831858090,
  "statsSince": 1795807617950,
  "sources": {
    "rcon": { "since": 1795807617950, "lastReadingAt": 1795831858090, "countersReported": true },
    "killFeed": { "since": 1795856400000 }
  },
  "greeting": "Willkommen zurück auf AUTDOGS, Beispiel!\nDeine Season 3-Statistik:\n\nKills 85 | Tode 24 | K/D 3,54\nSpielzeit 3 Std. 32 Min.\n\nGesamte Statistik auf autdogs.at"
}
```

## Antwort: unbekannter Spieler oder Statistik-Widerspruch (`known: false`)

```json
{
  "known": false,
  "optOut": false,
  "steamId": "76561190000000000",
  "greeting": "Willkommen auf AUTDOGS, Neu!\nSchön, dass du da bist – fair spielen, Spaß haben.\n\nRegeln & deine Statistik: autdogs.at\nDiscord: discord.gg/autdogs"
}
```

`optOut: true` = Spieler hat der Statistik-Erfassung widersprochen. Dann keine Werte anzeigen.

## Felder

| Feld | Typ | Bedeutung |
|---|---|---|
| `known` | boolean | `true` = Werte vorhanden |
| `optOut` | boolean | nur bei `known: false`: Spieler hat widersprochen |
| `steamId` | string | SteamID64 |
| `name` | string | Spielername laut Server |
| `clanTag` | string \| null | Clan-Kürzel, falls vorhanden |
| `rank` | string | Dienstgrad nach Spielzeit (Rekrut … General); fehlt, wenn `hours` null ist |
| `hours` | number \| null | gesamte Spielzeit in Stunden |
| `firstSeen`, `lastSeen` | number \| null | erste/letzte Sichtung auf einem AUTDOGS-Server, Unix-Zeit in **Millisekunden** (UTC) |
| `previousSeen` | number \| null | Ende der **vorigen** Spielsitzung (nach > 10 Min. Pause), Millisekunden. Für „Zuletzt online vor …“ verwenden – `lastSeen` steht beim Betreten schon auf „jetzt“ |
| `season` | object \| null | Werte der laufenden Season (`id`, `name`, `startsAt`, `endsAt`, `complete` + Werte unten); `null`, wenn keine Season läuft |
| `season.complete` | boolean | `false` = Season wurde nachträglich angelegt und der Spieler war schon vorher erfasst – Werte vor dem Anlegen fehlen. Dann lieber `month` anzeigen (der fertige `greeting` macht das selbst) |
| `month` | object | Werte des laufenden Kalendermonats (Wiener Zeit), `key` z. B. `"2026-11"` |
| `lifetime` | object | alle Werte seit Beginn der Aufzeichnung |
| `profileUrl` | string | öffentliches Spielerprofil auf autdogs.at |
| `updatedAt` | number \| null | letzte Aktualisierung der Werte dieses Spielers, Millisekunden |
| `statsSince` | number \| null | seit wann dieser Spieler erfasst wird, Millisekunden |
| `sources.rcon` | object | `since`, `lastReadingAt` (letzter Serverabruf mit diesem Spieler), `countersReported` (`false` = der Server hat beim letzten Abruf keine Kill-/Tod-Zähler für ihn geliefert) |
| `sources.killFeed.since` | number \| null | seit wann der Kill-Feed (Kopftreffer) läuft; `null` = noch nie |
| `greeting` | string | fertiger Begrüßungstext, **max. 256 Zeichen**, Zeilenumbrüche `\n`, immer vorhanden |

Werte in `season`, `month`, `lifetime`:

| Feld | Typ | Bedeutung |
|---|---|---|
| `kills`, `deaths` | number | Kills und Tode |
| `kd` | number \| null | Kills ÷ Tode, auf 2 Stellen gerundet; ohne Tode = Kills; nie `NaN`/`Infinity`. `null`, wenn Kills/Tode nicht gesichert sind (`tracked.kills = false`) |
| `rounds` | number | gespielte Runden |
| `playMs` | number | Spielzeit in Millisekunden |
| `cash` | number | im Spiel verdientes Geld (ohne Startgeld, Ausgaben ziehen nichts ab) |
| `headshots` | number | Kills per Kopftreffer |
| `headshotRate` | number \| null | Anteil Kopftreffer an den Kills (`0.18` = 18 %). `null`, solange keine Kill-Daten vorliegen – dann nichts anzeigen, nicht „0 %“ |
| `tracked` | object | je Wert `true`/`false`: wird er für diesen Spieler wirklich gemessen? |

### Fehlende Daten oder echte 0?

Die Zahlenfelder bleiben aus Kompatibilität immer Zahlen. Eine `0` ist nur dann eine echte 0, wenn `tracked.<feld>` `true` ist:

- `tracked.cash = false`: der Server hat für diesen Spieler noch nie Geld gemeldet (Erfassung seit 28.11.2026).
- `tracked.headshots = false`: der Kill-Feed lief noch nicht, als der Spieler zuletzt da war.
- `tracked.kills = false` (nur bei `season.complete = false`): Season-Werte unvollständig.

```js
const s = stats.season?.complete !== false ? stats.season : stats.month;
const hs = s.tracked?.headshots && s.headshotRate != null ? ` | Headshots ${Math.round(s.headshotRate * 100)} %` : '';
```

Aktualität: Werte sind höchstens ca. 20 Sekunden alt (RCON-Abruf alle 20 s, Kill-Feed alle 15 s gespeichert).

Zustand der Datenquellen (ohne Spielerdaten): `GET https://autdogs.at/api/stats` → `sources.killFeed` (`active`, `since`, `lastBatchAt`, `lastKillAt`, `killsReceived`).

## Einbau: Begrüßung beim Betreten

1. Bot erkennt einen neuen Spieler über die RCON-Spielerliste des Gameservers (`GET /v1/players`, SteamID neu in der Liste).
2. 15–20 Sekunden warten (Ladebildschirm), prüfen, ob der Spieler noch auf dem Server ist.
3. `GET https://autdogs.at/api/stats/<SteamID>?name=<Name>&server=<Servername>` abfragen.
4. `greeting` unverändert per RCON an den Spieler schicken:
   `POST <rcon-base>/v1/players/<SteamID>/message` mit Header `Authorization: Bearer <RCON-Passwort>` und Body `{ "message": "<greeting>" }`.
   RCON antwortet `404`, wenn der Spieler schon wieder weg ist.
5. Denselben Spieler erst nach ca. 10 Minuten Abwesenheit erneut begrüßen (nicht bei jedem Kartenwechsel).

### Node.js (18+)

```js
async function greetPlayer(rconBase, rconPassword, steamId, name, serverName = 'AUTDOGS') {
  const url = `https://autdogs.at/api/stats/${steamId}?name=${encodeURIComponent(name)}&server=${encodeURIComponent(serverName)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`autdogs.at: HTTP ${res.status}`);
  const stats = await res.json();

  const r = await fetch(`${rconBase.replace(/\/$/, '')}/v1/players/${steamId}/message`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${rconPassword}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: stats.greeting }),
    signal: AbortSignal.timeout(8000),
  });
  if (r.status === 404) return false; // Spieler nicht mehr auf dem Server
  if (!r.ok) throw new Error(`RCON: HTTP ${r.status}`);
  return true;
}
```

### Python

```python
import requests

def greet_player(rcon_base, rcon_password, steam_id, name, server_name="AUTDOGS"):
    stats = requests.get(
        f"https://autdogs.at/api/stats/{steam_id}",
        params={"name": name, "server": server_name},
        timeout=8,
    )
    stats.raise_for_status()
    r = requests.post(
        f"{rcon_base.rstrip('/')}/v1/players/{steam_id}/message",
        headers={"Authorization": f"Bearer {rcon_password}"},
        json={"message": stats.json()["greeting"]},
        timeout=8,
    )
    if r.status_code == 404:
        return False  # Spieler nicht mehr auf dem Server
    r.raise_for_status()
    return True
```

### Eigener Text statt `greeting`

Wer den Text selbst bauen will, nimmt `season` (falls nicht `null`), sonst `month`:

```js
const s = stats.season ?? stats.month;
const kd = s.deaths ? (s.kills / s.deaths).toFixed(2) : String(s.kills);
const hs = s.headshotRate == null ? '' : ` | Headshots ${Math.round(s.headshotRate * 100)} %`;
// Tausendertrennzeichen als Punkt (170.903) – schmale Leerzeichen kann die Spielschrift evtl. nicht darstellen.
const cash = s.cash.toLocaleString('de-DE');
```

Die RCON-Nachricht nimmt höchstens **256 Zeichen** an.

## Regeln

- Max. 120 Anfragen pro Minute und IP; eine Anfrage pro Beitritt reicht.
- Werte nur dem Spieler selbst anzeigen, nicht speichern oder an Dritte weitergeben.
- Spieler mit `optOut: true` nie mit Werten anzeigen.
- SteamID64 immer als **String** behandeln (17 Ziffern). Als Zahl verliert JavaScript die letzten Stellen.

## Woher die Werte kommen

| Wert | Quelle | Seit |
|---|---|---|
| Kills, Tode, Runden, Spielzeit | RCON `GET /v1/players` der AUTDOGS-Server, alle 20 s. Der Server liefert Rundenzähler; addiert wird nur der Zuwachs je Server, mehrere Server werden zusammengezählt | Beginn der Aufzeichnung (`statsSince`) |
| Cash | RCON `cash`, nur Zuwächse innerhalb einer Runde | 28.11.2026 |
| Kopftreffer, Quote | Kill-Feed des Spielservers (`killed`-Ereignisse mit `KillContext.Headshot`) | `sources.killFeed.since` |

Ältere Kill-Feed-Ereignisse lassen sich nicht nachträglich verarbeiten: Das Spiel sendet nur neue Ereignisse, RCON hat kein Archiv, und autdogs.at speichert aus Datenschutzgründen keine Roh-Ereignisse. Doppelt gesendete Ereignisse werden über ihre `eventId` erkannt (auch nach einem Neustart der Website).

## Änderungsprotokoll

**28.11.2026 – Season-Werte, K/D, Kennzeichnung fehlender Daten** (abwärtskompatibel, keine Felder entfernt oder umbenannt)

- Fehler: In `season` standen bei allen Spielern Kills, Tode und Runden auf 0. Ursache: Season 3 gilt ab 12.11., wurde aber erst am 28.11. auf autdogs.at angelegt; Season-Werte wurden nur ab dem Anlegen fortgeschrieben. Behoben: Bereits erfasste Werte werden automatisch nachgetragen (einmalig, ohne Doppelzählung).
- Neu: `kd`, `tracked`, `season.startsAt`, `season.complete`, `updatedAt`, `statsSince`, `sources`.
- `greeting`: zeigt bei unvollständiger Season die Monatswerte, Cash nur, wenn gemessen.
- Kill-Feed: SteamIDs, die als JSON-Zahl statt als String kommen, werden verworfen (sonst Zuordnung zu einer falschen, gerundeten ID).
