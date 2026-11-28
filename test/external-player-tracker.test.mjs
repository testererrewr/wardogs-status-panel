import test from 'node:test';
import assert from 'node:assert/strict';
import { trackerSteamId, parseAutdogsGreeting, getAutdogsGreeting, TRACKER_REQUEST_LIMIT } from '../src/external-player-tracker.js';
const id = '76561198216342725';
const greeting = 'Willkommen zurück auf AUTDOGS, Beispiel!\nDeine Season 3-Statistik:\n\nKills 85 | Tode 24 | K/D 3,54\nSpielzeit 3 Std. 32 Min.\n\nGesamte Statistik auf autdogs.at';
const payload = {known:true,steamId:id,greeting,season:{complete:true,kills:85,deaths:24,tracked:{kills:true,headshots:false}},lifetime:{kills:85}};
const response = body => ({ok:true,status:200,text:JSON.stringify(body)});
test('only exact 17-digit string IDs are accepted, never rounded JS numbers',()=>{
  assert.equal(trackerSteamId(id),id);
  assert.equal(trackerSteamId(Number(id)),null);
  assert.equal(trackerSteamId(id+'?x=1'),null);
  assert.equal(trackerSteamId('https://localhost/'),null);
});
test('documented greeting stays unchanged, including newlines',()=>{
  assert.equal(parseAutdogsGreeting(payload,id),greeting);
  assert.equal(parseAutdogsGreeting({...payload,season:{complete:false,tracked:{kills:false}},greeting:'Monatsstatistik\nKills 85'},id),'Monatsstatistik\nKills 85');
  assert.equal(parseAutdogsGreeting({...payload,greeting:'x'.repeat(256)},id),'x'.repeat(256));
});
test('unknown and opt-out players receive only the API generic greeting',()=>{
  for(const optOut of [true,false])assert.equal(parseAutdogsGreeting({known:false,optOut,steamId:id,greeting:'Willkommen!'},id),'Willkommen!');
  assert.throws(()=>parseAutdogsGreeting({...payload,optOut:true},id),/privacy/);
});
test('malformed, mismatched, overlong and control-character greetings are rejected',()=>{
  for(const bad of [{...payload,steamId:Number(id)},{...payload,steamId:'76561198216342726'}, {...payload,greeting:'x'.repeat(257)}, {...payload,greeting:'\0bad'}, {...payload,greeting:null}, {...payload,known:null}])assert.throws(()=>parseAutdogsGreeting(bad,id));
});
test('API receives bounded encoded parameters, fresh data, no cache or persisted stats',async()=>{
  let calls=0;
  const request=async(url,opts)=>{
    calls++;
    const u=new URL(url);
    assert.equal(u.origin,'https://autdogs.at');
    assert.equal(u.pathname,`/api/stats/${id}`);
    assert.equal(u.searchParams.get('name'),'[AUT] A&B');
    assert.equal(u.searchParams.get('server'),'EU1 '+ 'x'.repeat(76));
    assert.equal(opts.timeoutMs,8000);
    assert.equal(opts.retryTransient,false);
    assert.equal(opts.maxBytes,65536);
    return response({...payload,greeting:`Welcome ${calls}`});
  };
  const options={name:'[AUT] A&B',server:'EU1 '+'x'.repeat(100),request};
  assert.equal(await getAutdogsGreeting(id,options),'Welcome 1');
  assert.equal(await getAutdogsGreeting(id,options),'Welcome 2');
});
test('HTTP errors including 429 and invalid JSON fail without invented data',async()=>{
  for(const status of [400,429,503])await assert.rejects(getAutdogsGreeting(id,{request:async()=>({ok:false,status,text:'untrusted'})}),new RegExp(`HTTP ${status}`));
  await assert.rejects(getAutdogsGreeting(id,{request:async()=>({ok:true,status:200,text:'html'})}),/JSON/);
});
test('process-wide rolling request budget bounds traffic and resets after one minute',async()=>{
  const now=Date.now()+120000;
  let count=0;
  const request=async()=>{count++;return response(payload);};
  for(let i=0;i<TRACKER_REQUEST_LIMIT;i++) await getAutdogsGreeting(id,{request,now:()=>now});
  assert.equal(count,TRACKER_REQUEST_LIMIT);
  await assert.rejects(getAutdogsGreeting(id,{request,now:()=>now}),/limit/);
  await getAutdogsGreeting(id,{request,now:()=>now+60000});
  assert.equal(count,TRACKER_REQUEST_LIMIT+1);
});
