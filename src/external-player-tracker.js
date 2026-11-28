// Optional, on-demand external player stats. An untrusted third-party tracker
// is never a source of truth for game-server status, bans or moderation.
import { safeHttpText } from './target-safety.js';

export const AUTDOGS_TRACKER_ORIGIN = 'https://autdogs.at';
const TTL_MS = 45_000;
const MAX_CACHE_ROWS = 200;
const cache = new Map();
const pending = new Map();

export function trackerSteamId(value) {
  const id = String(value ?? '').trim();
  return /^7656119\d{10}$/.test(id) ? id : null;
}

function finiteNonnegative(value) {
  const n = Number(value);
  return value === null || value === undefined || value === '' || !Number.isFinite(n) || n < 0 ? null : n;
}
function statPeriod(value) {
  const raw = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    kills: finiteNonnegative(raw.kills), deaths: finiteNonnegative(raw.deaths),
    headshots: finiteNonnegative(raw.headshots), headshotRate: finiteNonnegative(raw.headshotRate),
    playMs: finiteNonnegative(raw.playMs), rounds: finiteNonnegative(raw.rounds), cash: finiteNonnegative(raw.cash)
  };
}

export function parseAutdogsStats(payload, requestedSteamId) {
  const id = trackerSteamId(requestedSteamId);
  if (!id) throw new Error('Invalid SteamID64');
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('Ungültige AUTDOGS-API-Antwort');
  if (payload.known === false) return { known: false, steamId: id };
  if (payload.known !== true || String(payload.steamId || '') !== id) throw new Error('Unerwartete AUTDOGS-API-Antwort');
  const month = payload.month && typeof payload.month === 'object' ? payload.month : {};
  const season = payload.season && typeof payload.season === 'object' ? payload.season : {};
  const firstSeen = finiteNonnegative(payload.firstSeen), lastSeen = finiteNonnegative(payload.lastSeen);
  return {
    known: true, steamId: id,
    name: String(payload.name || 'Unknown').slice(0, 100),
    rank: String(payload.rank || '').slice(0, 70),
    clanTag: String(payload.clanTag || '').slice(0, 50),
    hours: finiteNonnegative(payload.hours), firstSeen, lastSeen,
    lifetime: statPeriod(payload.lifetime),
    month: { ...statPeriod(month), key: /^\d{4}-\d{2}$/.test(String(month.key || '')) ? month.key : '' },
    season: { ...statPeriod(season), name: String(season.name || '').slice(0, 80) },
    // Never trust an external response to redirect the user to an arbitrary URL.
    profileUrl: `${AUTDOGS_TRACKER_ORIGIN}/spieler/${id}`
  };
}

export async function getAutdogsPlayerStats(rawSteamId, { request = safeHttpText, now = Date.now } = {}) {
  const steamId = trackerSteamId(rawSteamId);
  if (!steamId) throw new Error('Ungültige SteamID64 (17 Ziffern erforderlich).');
  const cached = cache.get(steamId);
  if (cached && now() - cached.at < TTL_MS) return cached.value;
  if (pending.has(steamId)) return pending.get(steamId);
  const promise = (async () => {
    // Fixed public HTTPS origin and a validated numeric identifier prevent SSRF.
    const url = `${AUTDOGS_TRACKER_ORIGIN}/api/stats/${steamId}`;
    const response = await request(url, { timeoutMs: 4_000, maxBytes: 64 * 1024, headers: { Accept: 'application/json' } });
    let value;
    if (response.status === 404) value = { known: false, steamId };
    else {
      if (!response.ok) throw new Error(`AUTDOGS-API nicht erreichbar (HTTP ${response.status}).`);
      let payload;
      try { payload = JSON.parse(response.text); } catch { throw new Error('AUTDOGS hat keine gültigen JSON-Daten geliefert.'); }
      value = parseAutdogsStats(payload, steamId);
    }
    // Small bounded in-process cache; only fetch stats when explicitly requested.
    if (cache.size >= MAX_CACHE_ROWS) cache.delete(cache.keys().next().value);
    cache.set(steamId, { at: now(), value });
    return value;
  })();
  pending.set(steamId, promise);
  try { return await promise; } finally { pending.delete(steamId); }
}
