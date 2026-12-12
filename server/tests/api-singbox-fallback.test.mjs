import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

import { Storage } from '../src/storage.mjs';
import { Orchestrator } from '../src/orchestrator.mjs';
import { createApiServer } from '../src/api.mjs';

test('sing-box route answers 503 instead of an empty 200 when no sing-box snapshot can be served', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-sbfallback-test-'));
  let server;
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    // Stale YAML fallback exists but there is no sing-box snapshot at all
    // (e.g. DB carried over from a YAML-only version), and the pipeline fails.
    storage.setSubCache('sub_probed_clash_yaml', 'proxies: []', { generated_at: 'old' }, -10);
    const fetcher = { async fetchAll() { throw new Error('upstream down'); } };
    const probeRunner = { async probeAllNodes() { return []; } };
    const settings = { server: { token: 'tok-x' }, cache: {}, ads: {} };
    const orc = new Orchestrator({ fetcher, probeRunner, storage, mihomoBin: null, geodataDir: null, settings });

    server = createApiServer({ orchestrator: orc, storage, settings });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;

    const res = await fetch(`${base}/singbox/tok-x?sync=1`);
    assert.equal(res.status, 503, 'must not serve an empty body as a valid sing-box config');
    const body = await res.json();
    assert.ok(body.error);

    // The YAML route must keep working from the stale fallback.
    const yamlRes = await fetch(`${base}/sub/tok-x`);
    assert.equal(yamlRes.status, 200);
    assert.equal(await yamlRes.text(), 'proxies: []');
  } finally {
    if (server) await new Promise((r) => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});