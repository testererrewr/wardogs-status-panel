import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseAutdogsStats, getAutdogsPlayerStats, trackerSteamId, AUTDOGS_TRACKER_ORIGIN } from '../src/external-player-tracker.js';

const id = '76561198216342725';
const payload = {
  known:true, steamId:id, name:'[AUT] Schurliii', clanTag:null,
  firstSeen:1795807617950, lastSeen:1795831858090, hours:3.47,
  lifetime:{ kills:0, deaths:0, playMs:12491312, rounds:4, cash:0, headshots:0, headshotRate:null },
  month:{ key:'2026-11', kills:0, deaths:0, playMs:12491312, rounds:4, cash:0, headshots:0, headshotRate:null },
  season:{ id:'sb2981ccb', name:'Season 3', kills:0, deaths:0, playMs:0, rounds:0, cash:0, headshots:0, headshotRate:null },
  profileUrl:'https://autdogs.at/spieler/'+id
};
test('SteamID64 numeric validation',()=>{
  assert.equal(trackerSteamId(id),id);
  assert.equal(trackerSteamId('  '+id+'  '),id);
  for(const bad of ['http://127.0.0.1/','../../etc/passwd','76561198216342725?q=1',''] )assert.equal(trackerSteamId(bad),null);
});
test('actual AUTDOGS API shape maps lifetime month season without merging',()=>{
  const row=parseAutdogsStats(payload,id);
  assert.equal(row.name,'[AUT] Schurliii');
  assert.equal(row.lifetime.playMs,12491312);
  assert.equal(row.month.key,'2026-11');
  assert.equal(row.season.name,'Season 3');
  assert.equal(row.season.playMs,0);
  assert.equal(row.lifetime.headshotRate,null);
  assert.equal(row.profileUrl,`https://autdogs.at/spieler/${id}`);
});
test('known false is a distinct no-data state',()=>assert.deepEqual(parseAutdogsStats({known:false},id),{known:false,steamId:id}));
test('mismatched identities and malformed payloads are rejected',()=>{
  assert.throws(()=>parseAutdogsStats({...payload,steamId:'76561198216342726'},id),/Unerwartete/);
  assert.throws(()=>parseAutdogsStats({foo:'bar'},id),/Unerwartete/);
  assert.throws(()=>parseAutdogsStats([],id),/Ungültige/);
});
test('external supplied URLs never become outbound profile links',()=>{
  const row=parseAutdogsStats({...payload,profileUrl:'https://evil.test/phishing',name:'<script>alert(1)</script>'},id);
  assert.equal(row.profileUrl,`${AUTDOGS_TRACKER_ORIGIN}/spieler/${id}`);
  assert.equal(row.name,'<script>alert(1)</script>'); // HTML renderer escapes it
});
test('null and incorrect numbers do not become fake zeros',()=>{
  const row=parseAutdogsStats({...payload,lifetime:{playMs:'bad',kills:-1,deaths:0,rounds:null}},id);
  assert.equal(row.lifetime.playMs,null);
  assert.equal(row.lifetime.kills,null);
  assert.equal(row.lifetime.deaths,0);
  assert.equal(row.lifetime.rounds,null);
});
test('HTTPS request is pinned to the known public endpoint and bounded',async()=>{
  const otherId='76561198216342731';
  let calls=0;
  const res=await getAutdogsPlayerStats(otherId,{request:async(url,options)=>{
    calls++;
    assert.equal(url,`https://autdogs.at/api/stats/${otherId}`);
    assert.ok(options.timeoutMs<=4000);
    assert.ok(options.maxBytes<=64*1024);
    return {ok:true,status:200,text:JSON.stringify({...payload,steamId:otherId})};
  }});
  assert.equal(calls,1);
  assert.equal(res.steamId,otherId);
  await getAutdogsPlayerStats(otherId,{request:async()=>{throw new Error('cache not used');}});
});
test('no-data HTTP 404 maps to unknown, not a game-server failure',async()=>{
  const otherId='76561198216342732';
  const row=await getAutdogsPlayerStats(otherId,{request:async()=>({ok:false,status:404,text:''})});
  assert.equal(row.known,false);
});
test('API errors and invalid JSON are reported',async()=>{
  await assert.rejects(getAutdogsPlayerStats('76561198216342733',{request:async()=>({ok:false,status:503,text:''})}),/HTTP 503/);
  await assert.rejects(getAutdogsPlayerStats('76561198216342734',{request:async()=>({ok:true,status:200,text:'html'})}),/JSON/);
});
test('lookup is only exposed in authenticated Management Bot routes and is on demand',()=>{
  const file=readFileSync(new URL('../src/index.js',import.meta.url),'utf8');
  assert.match(file,/app\.get\('\/managed-bots\/:id\/tracker\/autdogs', requireLogin/);
  assert.match(file,/bot\.serviceId!==\'wardogs-warning-bot\'/);
  assert.match(file,/bot\.sharedPanelUserIds\.includes\(user\.discordId\)/);
  assert.match(file,/const stats=await getAutdogsPlayerStats\(query\)/);
  assert.match(file,/externalTrackerPanel\(req,freshParent\)/);
  assert.match(file,/AUTDOGS Stats<\/a>/);
  const managementSource=readFileSync(new URL('../src/managed-bots.js',import.meta.url),'utf8');
  assert.match(managementSource,/wd:ptracker:/);
  assert.match(managementSource,/interactionBot\(interaction, botId, 'view'\)/);
  assert.match(managementSource,/await getAutdogsPlayerStats\(steamId\)/);
});
