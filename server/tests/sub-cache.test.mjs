import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

import { ConfigValidator } from '../src/validator.mjs';
import { Storage } from '../src/storage.mjs';
import { Orchestrator } from '../src/orchestrator.mjs';

function mkProbed(ip, overrides = {}) {
  return {
    success: true,
    egress_ip: ip,
    country_code: 'US',
    city: 'SantaClara',
    asn: 14061,
    facility_name: 'DigitalOcean',
    facility_confidence: 'A',
    gemini_status: 'PASS',
    meta: { proxyDict: { name: ip, type: 'vless', server: ip, port: 443, uuid: 'u' } },
    ...overrides,
  };
}

test('Orchestrator does not serve an expired sing-box snapshot as fresh alongside fresh YAML', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gns-sbcache-test-'));
  try {
    const storage = new Storage(path.join(tmpDir, 'state.sqlite3'));
    let fetchCalls = 0;
    const fetcher = {
      async fetchAll() {
        fetchCalls++;
        return [{ sourceId: 's1', prefix: '[T]', type: 'clash_proxies', data: [{ name: 'N1', type: 'vless', server: '1.1.1.1', port: 443, uuid: 'u' }] }];
      },
    };
    const probeRunner = {
      async probeAllNodes(metas) {
        return metas.map((meta) => mkProbed('16.179.53.161', { meta }));
      },
    };
    const settings = { cache: { upstream_ttl_seconds: 1800 }, ads: {} };
    const orc = new Orchestrator({ fetcher, probeRunner, storage, mihomoBin: null, geodataDir: null, settings });

    // Fresh YAML cache but expired sing-box cache (e.g. DB written by an older
    // version that only cached YAML, or partial write). Must regenerate both.
    storage.setSubCache('sub_probed_clash_yaml', 'proxies: []', { generated_at: 'old' }, 1800);
    storage.setSubCache('sub_probed_singbox_json', '{"old":true}', { generated_at: 'old' }, -10);

    const result = await orc.generateSubscription();
    assert.equal(fetchCalls, 1, 'must run the pipeline when the sing-box snapshot is not fresh');
    assert.equal(result.meta.cached, false);
    assert.ok(!result.singbox.includes('"old"'));
    const sb = JSON.parse(result.singbox);
    assert.deepEqual(ConfigValidator.validateSingBoxStructure(sb), []);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
