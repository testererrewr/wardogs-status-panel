import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { safeHttpText } from '../src/target-safety.js';
import { publicWardogsConnectionError } from '../src/managed-panel-snapshot.js';
import fs from 'node:fs';

async function withLocalServer(handler, fn) {
  const server = http.createServer(handler);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { server.closeAllConnections?.(); await new Promise(resolve => server.close(resolve)); }
}

test('never waits indefinitely when a WARDOGS endpoint does not respond', async () => {
  await withLocalServer((_req, _res) => { /* broken API intentionally sends no response */ }, async (base) => {
    const start = Date.now();
    await assert.rejects(safeHttpText(`${base}/v1/status`, { allowPrivate: true, timeoutMs: 220 }), (error) => error.code === 'ETIMEDOUT');
    assert.ok(Date.now() - start < 1750, 'the call must settle even without an HTTP response');
  });
});

test('success paths are unchanged with the wall-clock deadline', async () => {
  await withLocalServer((_req, res) => { res.setHeader('Content-Type', 'application/json'); res.end('{"players":{"current":18,"max":64}}'); }, async (base) => {
    const result = await safeHttpText(`${base}/v1/status`, { allowPrivate: true, timeoutMs: 750 });
    assert.equal(result.ok, true);
    assert.equal(JSON.parse(result.text).players.current, 18);
  });
});

test('Discord errors are categorized without leaking URLs or secrets', () => {
  assert.equal(publicWardogsConnectionError('WARDOGS/API HTTP timeout during request / connect (2500 ms)'), 'API antwortet nicht (Timeout)');
  assert.equal(publicWardogsConnectionError('WARDOGS API 401: bad token'), 'API-Anmeldung abgelehnt (401/403)');
  assert.equal(publicWardogsConnectionError('getaddrinfo ENOTFOUND my-private-api.example'), 'API-Hostname nicht erreichbar (DNS)');
  assert.equal(publicWardogsConnectionError('https://secret.example:secret@host Failed'), 'WARDOGS-Status konnte nicht abgerufen werden');
});

test('management status panel surfaces offline API while the stats bot parses common WARDOGS aliases', () => {
  const managed = fs.readFileSync(new URL('../src/managed-bots.js', import.meta.url), 'utf8');
  const serverQuery = fs.readFileSync(new URL('../src/server-query.js', import.meta.url), 'utf8');
  assert.match(managed, /publicWardogsConnectionError\(serverInfo\.lastPanelStatusError\)/);
  assert.match(managed, /API nicht erreichbar/);
  assert.match(serverQuery, /data\?\.playerCount \?\? data\?\.playersOnline/);
  assert.match(serverQuery, /data\?\.maxPlayers \?\? data\?\.playerLimit/);
});
