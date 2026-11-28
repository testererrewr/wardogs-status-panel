# WARDOGS Status Hub v3.12.72 – AUTDOGS Join-Ankündigungen

## Neue Funktion

- Management Bot: Beim bestätigten Join AUTDOGS-Statistiken über SteamID64 abrufen.
- Konfiguration in Bot Services → Management Bot → AUTDOGS-Spielerstatistiken bei Join.
- Modus: Aus / Ingame-Broadcast für alle / Discord-Alert-Channel / beides. Standard: Aus (explizites Opt-in).
- All-Time: Rang, Kills, Deaths, KD, Headshots, Spielzeit; Discord ergänzt Monats-/Saisonwerte und Tracker-Profil.
- Kein Datensatz/Timeout: Join-Meldung ohne Stats statt fehlerhaften Zahlen.
- Getrennter Join-Tracker mit Baseline- und Map-/Match-Schutz; kein API-Request bei jedem Poll.
- Maximal zwei gleichzeitige Tracker-Abfragen je Server, Warteschlange maximal 40, bestehender 4-Sekunden-API-Timeout, keine Blockade der WARDOGS-Polls.
- Keine Änderung an Bans, Welcome-Whispers oder Server-CFG. Keine automatische Aktivierung.

## Update

Neue Projektdateien in GitHub übernehmen. Auf der VPS:

```bash
cd /opt/wardogs-status-panel
git config core.fileMode false
git pull --ff-only
bash ./update.sh
```

Danach unter Management Bot die AUTDOGS-Join-Option auswählen und speichern. Den Management-Bot neu starten. Ein bereits verbundener Spieler löst keinen Join aus; zum Testen braucht es einen echten neuen Join. Discord-Alerts gehen in den pro Gameserver konfigurierten Alert-Channel.

Hinweis: Der konkrete Gameserver- und Discord-Versand kann nur auf der VPS live geprüft werden.
