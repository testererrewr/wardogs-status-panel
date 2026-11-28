// AUTDOGS permits only a personal in-game greeting, not third-party lookups or storage.
import { safeHttpText } from './target-safety.js';
export const AUTDOGS_TRACKER_ORIGIN = 'https://autdogs.at';
export const TRACKER_REQUEST_LIMIT = 110; // leave headroom below documented 120/min/IP
const requestTimes = [];

export function trackerSteamId(value) {
  return typeof value === 'string' && /^\d{17}$/.test(value.trim()) ? value.trim() : null;
}
export function parseAutdogsGreeting(payload, requestedSteamId) {
  const id = trackerSteamId(requestedSteamId);
  if (!id || !payload || typeof payload !== 'object' || Array.isArray(payload) || payload.steamId !== id || typeof payload.known !== 'boolean') throw new Error('AUTDOGS: invalid response or SteamID');
  if (payload.optOut === true && payload.known !== false) throw new Error('AUTDOGS: inconsistent privacy status');
  // For opt-outs the documented greeting is a generic welcome. Never use stats fields.
  if (typeof payload.greeting !== 'string' || !payload.greeting.trim() || payload.greeting.length > 256 || /[\x00-\x08\x0b-\x1f\x7f]/.test(payload.greeting)) throw new Error('AUTDOGS: invalid greeting');
  return payload.greeting;
}
export async function getAutdogsGreeting(rawSteamId, { name = '', server = '', request = safeHttpText, now = Date.now } = {}) {
  const steamId = trackerSteamId(rawSteamId);
  if (!steamId) throw new Error('AUTDOGS: invalid SteamID64');
  const at = now();
  while (requestTimes.length && at - requestTimes[0] >= 60_000) requestTimes.shift();
  if (requestTimes.length >= TRACKER_REQUEST_LIMIT) throw new Error('AUTDOGS: local request limit reached');
  requestTimes.push(at);
  const url = new URL(`${AUTDOGS_TRACKER_ORIGIN}/api/stats/${steamId}`);
  if (name) url.searchParams.set('name', String(name).slice(0,40));
  if (server) url.searchParams.set('server', String(server).slice(0,80));
  const response = await request(url.toString(), { timeoutMs: 8000, retryTransient: false, maxBytes: 64 * 1024, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`AUTDOGS: HTTP ${response.status}`);
  let payload;
  try { payload = JSON.parse(response.text); } catch { throw new Error('AUTDOGS: invalid JSON'); }
  // No cache, persistence, or forwarding of statistics.
  return parseAutdogsGreeting(payload, steamId);
}
