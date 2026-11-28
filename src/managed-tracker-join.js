import { playerSteamId } from './wardogs-players.js';
import { trackerSteamId } from './external-player-tracker.js';
export const TRACKER_JOIN_DELAY_MS = 18_000;
export const TRACKER_JOIN_MIN_ABSENCE_MS = 10 * 60_000;
// Preserve prior in-game opt-in; old Discord-only configurations turn off.
export function normalizeTrackerJoinMode(value) {
  return ['ingame', 'both'].includes(String(value || '').toLowerCase().trim()) ? 'ingame' : 'off';
}
export function trackerJoinSteamId(player) {
  const canonical = playerSteamId(player);
  // Never send a SteamID that originated as a JS number (precision loss).
  return ['steamId','steamId64','steamID','steamID64','playerSteamId','playerId','id']
    .map(key => trackerSteamId(player?.[key])).find(id => id && id === canonical) || null;
}
// Dependency injection allows testing the complete private delivery path without Docker or live RCON.
export async function deliverPrivateTrackerGreeting({ steamId, getContext, findPlayer, getGreeting, sendGreeting, serverName }) {
  let context = getContext();
  if (!context) return 'skipped';
  const player = await findPlayer(context, steamId);
  if (!player || !getContext()) return 'left';
  const message = await getGreeting(steamId, { name: player.name || '', server: serverName(context) });
  context = getContext();
  if (!context) return 'skipped';
  if (!await findPlayer(context, steamId)) return 'left';
  context = getContext();
  if (!context) return 'skipped';
  try { await sendGreeting(context, steamId, message); }
  catch (error) { if (error?.status === 404) return 'left'; throw error; }
  return 'sent';
}
