import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeTrackerJoinMode, trackerJoinDestinations, renderTrackerJoinIngame, renderTrackerJoinDiscord } from '../src/managed-tracker-join.js';

const id = '76561198216342725';
const stats = {
  known: true, steamId: id, rank: 'Platinum', hours: 145.25,
  lifetime: { kills: 1250, deaths: 650, headshots: 320, rounds: 35 },
  month: { kills: 100, deaths: 42, headshots: 33, rounds: 4 },
  season: { kills: 200, deaths: 101, headshots: 50, rounds: 9 }
};

test('modes are opt-in and invalid values fail closed', () => {
  assert.equal(normalizeTrackerJoinMode(undefined), 'off');
  assert.equal(normalizeTrackerJoinMode('BOTH'), 'both');
  assert.equal(normalizeTrackerJoinMode('random'), 'off');
  assert.deepEqual(trackerJoinDestinations('off'), { ingame: false, discord: false });
  assert.deepEqual(trackerJoinDestinations('ingame'), { ingame: true, discord: false });
  assert.deepEqual(trackerJoinDestinations('discord'), { ingame: false, discord: true });
  assert.deepEqual(trackerJoinDestinations('both'), { ingame: true, discord: true });
});
test('ingame join text shows external rank kills deaths KD HS and time under WARDOGS limit', () => {
  const message = renderTrackerJoinIngame({ name: 'PlayerName' }, stats);
  assert.match(message, /PlayerName/);
  assert.match(message, /Platinum/);
  assert.match(message, /1,250/);
  assert.match(message, /650/);
  assert.match(message, /1\.92/);
  assert.match(message, /320/);
  assert.match(message, /145\.3h/);
  assert.ok(message.length <= 200);
});
test('missing stats fall back to join-only text without inventing numbers', () => {
  const ingame = renderTrackerJoinIngame({ name: 'Newbie' }, { known: false });
  const discord = renderTrackerJoinDiscord({ name: 'Newbie' }, { known: false }, 'EU1');
  assert.match(ingame, /Newbie joined/);
  assert.doesNotMatch(ingame, /K \d/);
  assert.match(discord, /no tracker stats/i);
});
test('Discord formatting sanitizes external name and disables mention abuse', () => {
  const message = renderTrackerJoinDiscord({ name: '@everyone **alert**\nsecond' }, stats, 'EU1');
  assert.doesNotMatch(message, /@everyone/);
  assert.match(message, /All-time:/);
  assert.match(message, /Month:/);
  assert.match(message, /Season:/);
  assert.match(message, /autdogs\.at\/spieler\/76561198216342725/);
  assert.ok(message.length <= 1500);
});
test('join handling is on confirmed roster events, asynchronous, bounded and server-scoped', () => {
  const src = readFileSync(new URL('../src/managed-bots.js', import.meta.url), 'utf8');
  assert.match(src, /queueTrackerJoins\(bot, state, client, trackerJoined\.filter/);
  assert.match(src, /managedJoinCandidates\(state\.trackerJoinTracker, players, 3/);
  assert.match(src, /markManagedJoinBoundary\(state\.trackerJoinTracker/);
  assert.match(src, /emptyRosterMissingThreshold: WELCOME_EMPTY_ROSTER_CONFIRM_POLLS/);
  assert.match(src, /TRACKER_JOIN_MAX_QUEUE = 40/);
  assert.match(src, /TRACKER_JOIN_MAX_WORKERS = 2/);
  assert.match(src, /void deliverTrackerJoin\(bot, state, client, item\.player\)/);
  assert.match(src, /await getAutdogsPlayerStats\(steamId\)/);
  assert.match(src, /state\.trackerJoinTracker\?\.active\?\.has\(steamId\)/);
  assert.match(src, /allowedMentions: \{ parse: \[\] \}/);
  assert.match(src, /lastTrackerJoinError/);
});
test('configuration is saved and exported and imported, defaulting OFF for existing users', () => {
  const web = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');
  const db = readFileSync(new URL('../src/db.js', import.meta.url), 'utf8');
  assert.match(web, /name="trackerJoinMode"/);
  assert.match(web, /const trackerJoinMode=/);
  assert.match(web, /welcomeWhisperMessage,trackerJoinMode,dynamicNameEnabled/);
  assert.match(web, /patch\.trackerJoinMode=/);
  assert.match(db, /trackerJoinMode: 'off'/);
  assert.match(db, /trackerJoinMode: \['ingame','discord','both'\]/);
});
