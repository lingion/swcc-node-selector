import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

import { Storage } from '../src/storage.mjs';
import { ProbeRunner } from '../src/probe_runner.mjs';

test('probeSingleNode treats a corrupt cached details row as a cache miss instead of throwing', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-corrupt-test-'));
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    storage.upsertNode({
      fingerprint: 'fp-corrupt',
      source_id: 's1',
      original_name: 'N1',
      normalized_name: 'US-X',
      protocol: 'vless',
      egress_ip: '1.2.3.4',
      gemini_status: 'PASS',
      gemini_details: { probe_version: 4 },
    });
    // Simulate on-disk corruption (partial write / manual edit).
    storage.db.prepare('UPDATE nodes SET gemini_details_json = ? WHERE fingerprint = ?').run('{bad json', 'fp-corrupt');

    const runner = new ProbeRunner({ mihomoBin: null, ipIntel: null, storage, settings: {} });
    const meta = { fingerprint: 'fp-corrupt', proxyDict: { name: 'n', type: 'vless', server: '1.2.3.4', port: 443, uuid: 'u' } };
    // mihomoBin is null so the real probe path fails fast at spawn without
    // touching the network; the point is that the corrupt cache row must not
    // throw before the probe path is reached.
    const res = await runner.probeSingleNode(meta, 0);
    assert.equal(res.success, false);
    assert.equal(res.cached, false);
    assert.ok(res.gemini_details.error, 'failure must be recorded, not thrown');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('probeSingleNode also survives a corrupt intel_sources_json row', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-corrupt2-test-'));
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    storage.upsertNode({
      fingerprint: 'fp-corrupt2',
      source_id: 's1',
      original_name: 'N2',
      normalized_name: 'US-Y',
      protocol: 'vless',
      egress_ip: '1.2.3.5',
      gemini_status: 'PASS',
      gemini_details: { probe_version: 4 },
    });
    storage.db.prepare('UPDATE nodes SET intel_sources_json = ? WHERE fingerprint = ?').run('[oops', 'fp-corrupt2');

    const runner = new ProbeRunner({ mihomoBin: null, ipIntel: null, storage, settings: {} });
    const meta = { fingerprint: 'fp-corrupt2', proxyDict: { name: 'n2', type: 'vless', server: '1.2.3.5', port: 443, uuid: 'u' } };
    const res = await runner.probeSingleNode(meta, 0);
    assert.equal(res.success, false);
    assert.equal(res.cached, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});