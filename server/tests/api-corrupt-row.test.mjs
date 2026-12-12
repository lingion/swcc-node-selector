import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

import { Storage } from '../src/storage.mjs';
import { createApiServer } from '../src/api.mjs';

function seedCorruptRow(storage) {
  storage.upsertNode({
    fingerprint: 'fp-badrow',
    source_id: 's1',
    original_name: 'N1',
    normalized_name: 'US-X',
    protocol: 'vless',
    egress_ip: '1.2.3.4',
    gemini_status: 'PASS',
    gemini_details: { probe_version: 4 },
  });
  storage.db.prepare('UPDATE nodes SET gemini_details_json = ? WHERE fingerprint = ?').run('{broken', 'fp-badrow');
  storage.upsertNode({
    fingerprint: 'fp-goodrow',
    source_id: 's1',
    original_name: 'N2',
    normalized_name: 'US-Y',
    protocol: 'vless',
    egress_ip: '1.2.3.5',
    gemini_status: 'PASS',
    gemini_details: { probe_version: 4, antigravity_tier: 'STRICT' },
  });
}

test('admin nodes endpoints survive a corrupt details row and still list every node', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-adminrow-test-'));
  let server;
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    seedCorruptRow(storage);
    const orchestrator = { lastRunStatus: { state: 'idle', last_finished_at: null } };
    const settings = { server: { token: 'tok-a' } };
    server = createApiServer({ orchestrator, storage, settings });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;

    const jsonRes = await fetch(`${base}/admin/nodes?token=tok-a&format=json`);
    assert.equal(jsonRes.status, 200, 'JSON ledger must not 500 on one corrupt row');
    const body = await jsonRes.json();
    assert.equal(body.nodes.length, 2);
    const bad = body.nodes.find((n) => n.fingerprint === 'fp-badrow');
    assert.deepEqual(bad.gemini_details, {}, 'corrupt details degrade to empty object');

    const htmlRes = await fetch(`${base}/admin/nodes?token=tok-a`);
    assert.equal(htmlRes.status, 200, 'HTML ledger must not 500 on one corrupt row');
    const html = await htmlRes.text();
    assert.ok(html.includes('fp-badro'), 'corrupt row still rendered');
    assert.ok(html.includes('fp-goodr'), 'healthy row still rendered');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('admin ledger also survives valid JSON of the wrong shape (null details / object sources)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-adminshape-test-'));
  let server;
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    seedCorruptRow(storage);
    // Parseable but wrong-typed columns: manual edit / bad migration writes
    // literal null into details and an object into sources.
    storage.db.prepare('UPDATE nodes SET gemini_details_json = ? WHERE fingerprint = ?').run('null', 'fp-badrow');
    storage.db.prepare('UPDATE nodes SET intel_sources_json = ? WHERE fingerprint = ?').run('{}', 'fp-goodrow');
    const orchestrator = { lastRunStatus: { state: 'idle', last_finished_at: null } };
    const settings = { server: { token: 'tok-a' } };
    server = createApiServer({ orchestrator, storage, settings });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;

    const jsonRes = await fetch(`${base}/admin/nodes?token=tok-a&format=json`);
    assert.equal(jsonRes.status, 200);
    const body = await jsonRes.json();
    assert.equal(body.nodes.length, 2);
    const bad = body.nodes.find((n) => n.fingerprint === 'fp-badrow');
    assert.deepEqual(bad.gemini_details, {}, 'null details degrade to empty object');
    const objSrc = body.nodes.find((n) => n.fingerprint === 'fp-goodrow');
    assert.deepEqual(objSrc.intel_sources, [], 'object sources degrade to empty array');

    const htmlRes = await fetch(`${base}/admin/nodes?token=tok-a`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('fp-badro'), 'null-details row still rendered');
    assert.ok(html.includes('fp-goodr'), 'object-sources row still rendered');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});