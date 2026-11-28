import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeTrackerJoinMode, trackerJoinSteamId, deliverPrivateTrackerGreeting, TRACKER_JOIN_DELAY_MS, TRACKER_JOIN_MIN_ABSENCE_MS } from '../src/managed-tracker-join.js';
import { createManagedJoinTracker, managedJoinCandidates } from '../src/managed-welcome.js';
const id='76561198216342725', player={steamId:id,name:'Schurliii'};
const message='Willkommen zurück!\n'+ 'x'.repeat(238);
test('old public in-game modes migrate to private; Discord-only switches off',()=>{
  for (const mode of ['ingame','both','BOTH'])assert.equal(normalizeTrackerJoinMode(mode),'ingame');
  for (const mode of ['off','discord',undefined,'random'])assert.equal(normalizeTrackerJoinMode(mode),'off');
});
test('require lossless roster ID and skip numeric rows',()=>{
  assert.equal(trackerJoinSteamId(player),id);
  assert.equal(trackerJoinSteamId({steamId:Number(id)}),null);
  assert.equal(trackerJoinSteamId({steamId64:id}),id);
});
test('greeting delivered exactly once to target player after two roster checks',async()=>{
  let checks=0,calls=0,sends=0;
  const ctx={id:'EU1'};
  const result=await deliverPrivateTrackerGreeting({steamId:id,getContext:()=>ctx,findPlayer:async(c,i)=>{checks++;assert.equal(c,ctx);assert.equal(i,id);return player;},getGreeting:async(i,params)=>{calls++;assert.equal(i,id);assert.deepEqual(params,{name:'Schurliii',server:'EU1'});return message;},sendGreeting:async(c,i,m)=>{sends++;assert.equal(c,ctx);assert.equal(i,id);assert.equal(m,message);},serverName:c=>c.id});
  assert.equal(result,'sent');assert.equal(checks,2);assert.equal(calls,1);assert.equal(sends,1);
});
test('skip API if player left during loading delay, and skip send if player left during lookup',async()=>{
  let checks=0,calls=0;
  const opts={steamId:id,getContext:()=>({}),serverName:()=> 'EU1',getGreeting:async()=>{calls++;return message;},sendGreeting:async()=>assert.fail('must not send')};
  assert.equal(await deliverPrivateTrackerGreeting({...opts,findPlayer:async()=>null}),'left');assert.equal(calls,0);
  assert.equal(await deliverPrivateTrackerGreeting({...opts,findPlayer:async()=>++checks===1?player:null}),'left');assert.equal(calls,1);
});
test('bot disable during request and RCON 404 are safe; no retry or fallback broadcast',async()=>{
  let active=true,calls=0;
  const opts={steamId:id,getContext:()=>active?{}:null,serverName:()=> 'EU1',findPlayer:async()=>player,getGreeting:async()=>{active=false;return message;},sendGreeting:async()=>assert.fail('disabled')};
  assert.equal(await deliverPrivateTrackerGreeting(opts),'skipped');
  active=true;
  assert.equal(await deliverPrivateTrackerGreeting({...opts,getGreeting:async()=>message,sendGreeting:async()=>{calls++;throw Object.assign(new Error('gone'),{status:404});}}),'left');assert.equal(calls,1);
});
test('API failure produces no invented greeting or send',async()=>{
  await assert.rejects(deliverPrivateTrackerGreeting({steamId:id,getContext:()=>({}),findPlayer:async()=>player,serverName:()=> 'EU1',getGreeting:async()=>{throw new Error('429');},sendGreeting:async()=>assert.fail('no send')}),/429/);
});
test('first snapshot is baseline; brief absence does not trigger duplicate greetings; long absence does',()=>{
  const t=createManagedJoinTracker();let now=1000000;
  const poll=rows=>managedJoinCandidates(t,rows,3,{nowMs:now,minAbsenceMs:TRACKER_JOIN_MIN_ABSENCE_MS});
  assert.deepEqual(poll([player]),[]);
  for(let i=0;i<3;i++){now+=20000;poll([]);}
  now+=20000;assert.deepEqual(poll([player]),[]);
  now+=20000;poll([]);now+=600000;poll([]);now+=20000;poll([]);now+=20000;assert.deepEqual(poll([player]),[player]);
  assert.equal(TRACKER_JOIN_DELAY_MS,18000);
});
test('production path uses private RCON message, no stats disclosure endpoints or audit',()=>{
  const src=readFileSync(new URL('../src/managed-bots.js',import.meta.url),'utf8');
  const web=readFileSync(new URL('../src/index.js',import.meta.url),'utf8');
  const section=src.slice(src.indexOf('async function deliverTrackerJoin('),src.indexOf('async function pollPlayers('));
  assert.match(section,/await sleep\(Math.max\(0, item.readyAt - Date.now\(\)\)\)/);
  assert.match(section,/\/v1\/players\/\$\{encodeURIComponent\(id\)\}\/message/);
  assert.doesNotMatch(section,/broadcastManaged|appendManagedAudit|appendManagedChat|channel\.send|lastTrackerJoinPlayer/);
  assert.match(src,/minAbsenceMs: TRACKER_JOIN_MIN_ABSENCE_MS/);
  assert.match(src,/markManagedJoinBoundary\(state\.trackerJoinTracker/);
  assert.doesNotMatch(src,/getAutdogsPlayerStats|setLabel\('AUTDOGS Stats'\)/);
  assert.doesNotMatch(web,/externalTrackerPanel|getAutdogsPlayerStats|AUTDOGS Stats<\/a>/);
  assert.match(web,/res\.status\(410\)\.send\('AUTDOGS stats/);
  assert.match(web,/name="trackerJoinMode"/);
});
