// Public AUTDOGS stats are optional join announcements; they never participate
// in moderation, ban checks, or the primary WARDOGS player/status polls.
export const TRACKER_JOIN_MODES = Object.freeze(['off', 'ingame', 'discord', 'both']);

export function normalizeTrackerJoinMode(value) {
  const mode = String(value || '').toLowerCase().trim();
  return TRACKER_JOIN_MODES.includes(mode) ? mode : 'off';
}

export function trackerJoinDestinations(value) {
  const mode = normalizeTrackerJoinMode(value);
  return { ingame: mode === 'ingame' || mode === 'both', discord: mode === 'discord' || mode === 'both' };
}

function clean(value, max = 60) {
  return String(value ?? '').replace(/[\r\n\t\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function number(value) {
  const n = Number(value);
  return value === null || value === undefined || value === '' || !Number.isFinite(n) || n < 0 ? null : n;
}
function compactNumber(value) {
  const n = number(value);
  return n === null ? '—' : Math.trunc(n).toLocaleString('en-US');
}
function kdRatio(stats) {
  const kills = number(stats?.lifetime?.kills), deaths = number(stats?.lifetime?.deaths);
  if (kills === null || deaths === null) return '—';
  return deaths === 0 ? (kills > 0 ? '∞' : '0.00') : (kills / deaths).toFixed(2);
}
function hours(stats) {
  const h = number(stats?.hours), ms = number(stats?.lifetime?.playMs);
  const value = h ?? (ms === null ? null : ms / 3_600_000);
  return value === null ? '—' : `${Math.round(value * 10) / 10}h`;
}
function periodLine(period) {
  if (!period || typeof period !== 'object') return '—';
  return `K ${compactNumber(period.kills)} / D ${compactNumber(period.deaths)} / HS ${compactNumber(period.headshots)} / R ${compactNumber(period.rounds)}`;
}
export function trackerJoinPlayerName(player, stats) {
  return clean(player?.name || stats?.name || 'Player', 48) || 'Player';
}
export function renderTrackerJoinIngame(player, stats) {
  const name = trackerJoinPlayerName(player, stats);
  if (!stats?.known) return `[JOIN] ${name} joined | AUTDOGS: no tracker data`.slice(0, 200);
  const rank = clean(stats.rank, 32);
  const text = `[JOIN] ${name} | AUTDOGS${rank ? ` ${rank}` : ''} | K ${compactNumber(stats.lifetime?.kills)} D ${compactNumber(stats.lifetime?.deaths)} KD ${kdRatio(stats)} HS ${compactNumber(stats.lifetime?.headshots)} | ${hours(stats)}`;
  return text.slice(0, 200);
}
function escapeDiscord(value) {
  // Name and rank are supplied by a third party. Keep them from creating
  // formatting, links or pings even before allowedMentions is applied.
  return clean(value, 90).replace(/([\\`*_~|>\[\]()])/g, '\\$1').replace(/@/g, '@\u200b');
}
export function renderTrackerJoinDiscord(player, stats, serverLabel = '') {
  const name = escapeDiscord(trackerJoinPlayerName(player, stats));
  const label = escapeDiscord(serverLabel || 'WARDOGS');
  const title = `🟢 **${name}** joined **${label}**`;
  if (!stats?.known) return `${title}\nAUTDOGS: no tracker stats available.`;
  const rank = escapeDiscord(stats.rank || '—');
  const lifetime = periodLine(stats.lifetime);
  const month = periodLine(stats.month);
  const season = periodLine(stats.season);
  const profile = /^7656119\d{10}$/.test(String(stats.steamId || '')) ? `https://autdogs.at/spieler/${stats.steamId}` : '';
  return `${title}\n**AUTDOGS** · Rank ${rank} · K/D ${kdRatio(stats)} · Playtime ${hours(stats)}\nAll-time: ${lifetime}\nMonth: ${month}\nSeason: ${season}${profile ? `\n${profile}` : ''}`.slice(0, 1500);
}
