# WARDOGS Status Hub v3.12.73 – AUTDOGS-API (28.11.2026)

Grundlage: `AUTDOGS-STATS-API.md`, neue Spezifikation vom 28.11.2026. Das dokumentierte `greeting` wird unverändert verwendet. Der Anbieter berücksichtigt Saison-Vollständigkeit, `tracked`, Opt-out und fehlende Daten im Begrüßungstext. Der Bot berechnet keine externen Statistikwerte selbst.

- Nach bestätigtem Join mindestens 18 Sekunden warten, Anwesenheit prüfen, genau eine API-Abfrage mit SteamID64 als String sowie Name und tatsächlichem Servernamen (falls verfügbar), anschließend Anwesenheit nochmals prüfen.
- Ausschließlich persönliche RCON-Nachricht: `POST /v1/players/<SteamID64>/message`, bis 256 Zeichen inklusive Zeilenumbrüche. Keine öffentlichen Announcements und keine Discord-Weitergabe. Ein HTTP 404 beim Versand wird als Spieler gegangen behandelt.
- Keine Speicherung oder Zwischenspeicherung der AUTDOGS-Antwort, kein Audit-/Chat-Eintrag mit Begrüßungstext oder Statistik. Ungültige Antwort, Rate-Limit oder API-Fehler: keine externe Begrüßung, normale Bot-Funktionen laufen weiter. 8 Sekunden HTTP-Deadline, 110 Anfragen/min pro Panel-Prozess (Reserve zum API-Limit von 120/min/IP; andere Programme an derselben IP sind nicht mitgezählt). Keine automatischen Wiederholungen der Tracker-Abfrage.
- Alte Ingame-/Both-Konfiguration → private Ingame-Nachricht. Alte Discord-only-Konfiguration → aus. Neue Auswahl: Aus oder Ingame (nur der Spieler). Alte Web-/Discord-Statistikabfragen deaktiviert, da API-Regeln keine Weitergabe an Dritte erlauben. Der alte Web-Endpunkt antwortet 410; alte Discord-Schaltflächen geben einen Hinweis aus, ohne die API abzurufen.
- Wiederbegrüßung nach ungefähr zehn Minuten bestätigter Abwesenheit, pro Gameserver. Bestehende Spieler beim Bot-Neustart werden nicht erneut begrüßt. Kein Einfluss auf die normale Welcome-Whisper-Funktion oder lokale Stats, Bans und Custom Bots.
- Historische öffentliche Discord-Nachrichten und ggf. frühere gespeicherte Chat-/Audit-Einträge werden nicht rückwirkend gelöscht.

## Update

Dateien in GitHub übernehmen, dann auf der VPS:

```bash
cd /opt/wardogs-status-panel
git config core.fileMode false
git pull --ff-only
bash ./update.sh
```

Management Bot → Konfiguration → AUTDOGS-Spielerstatistiken bei Join → Ingame (nur der Spieler), speichern und Management-Bot neu starten. Mit einem neuen Join testen. API-Schlüssel ist nicht erforderlich. Live-VPS-/RCON-/Discord-Test nicht durchgeführt.
