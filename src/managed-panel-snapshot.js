import { wardogsPlayerRows, wardogsReportedPlayerCount } from './wardogs-players.js';

function label(value, fallback = '—') {
  const raw = value && typeof value === 'object' ? (value.name ?? value.label ?? value.id ?? '') : value;
  const clean = String(raw ?? '').trim();
  return clean && clean !== '[object Object]' ? clean : fallback;
}

export function managementPanelSummary(status, roster, serverLabel = 'WARDOGS') {
  const rows = roster === null || roster === undefined ? null : wardogsPlayerRows(roster);
  const canCount = status && (
    status.players?.current !== undefined || status.playerCount !== undefined || status.playersOnline !== undefined
  );
  const count = canCount || (rows && rows.length > 0) ? wardogsReportedPlayerCount(status, roster) : null;
  const limitRaw = status?.players?.max ?? status?.maxPlayers ?? status?.playerLimit;
  const max = Number(limitRaw);
  const capacity = limitRaw !== undefined && limitRaw !== null && limitRaw !== '' && Number.isFinite(max) && max > 0 ? String(max) : '—';
  const scoreRows = Array.isArray(status?.factionScores) ? status.factionScores : [];
  const scores = scoreRows.slice(0, 6).map(row => {
    const n = Number(row?.score);
    return `${label(row?.name, 'Team')}: ${Number.isFinite(n) ? n : '—'}`;
  }).join(' · ');
  return {
    server: label(status?.serverName, serverLabel),
    map: label(status?.map),
    players: `${count === null ? 'Lädt …' : (!canCount ? `${count} gelistet` : count)} / ${capacity}`,
    scores: scores || '—',
    hasStatus: Boolean(status),
    actionablePlayers: rows?.length ?? null
  };
}

// Discord's fixed panel is visible to more users than the web admin page:
// show the failure category, never a URL, bearer token or arbitrary error body.
export function publicWardogsConnectionError(error) {
  const raw = String(error || '').trim();
  if (!raw) return '';
  if (/\b(?:401|403)\b/.test(raw)) return 'API-Anmeldung abgelehnt (401/403)';
  if (/\b(?:ETIMEDOUT|timeout|timed out)\b/i.test(raw)) return 'API antwortet nicht (Timeout)';
  if (/\b(?:ENOTFOUND|EAI_AGAIN|DNS|aufgelöst)\b/i.test(raw)) return 'API-Hostname nicht erreichbar (DNS)';
  if (/\b(?:ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ECONNRESET|socket hang up)\b/i.test(raw)) return 'API-Verbindung fehlgeschlagen';
  if (/\b(?:404)\b/.test(raw)) return 'API-Endpunkt nicht gefunden (404)';
  return 'WARDOGS-Status konnte nicht abgerufen werden';
}
