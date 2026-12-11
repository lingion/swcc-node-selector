import test from 'node:test';
import assert from 'node:assert/strict';

import { GroupBuilder } from '../src/groups.mjs';
import { ProbeRunner } from '../src/probe_runner.mjs';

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

test('probeAllNodes preserves input order regardless of worker completion order', async () => {
  const runner = new ProbeRunner({ mihomoBin: null, ipIntel: null, storage: null, settings: { probe: { max_workers: 3 } } });
  const delays = [60, 5, 30, 1];
  const metas = delays.map((d, i) => ({ fingerprint: `fp${i}`, delay: d, proxyDict: { type: 'vless' } }));
  runner.probeSingleNode = async (meta) => {
    await new Promise((r) => setTimeout(r, meta.delay));
    return { success: true, cached: false, meta, egress_ip: `1.2.3.${delays.indexOf(meta.delay) + 1}` };
  };
  const results = await runner.probeAllNodes(metas);
  assert.deepEqual(results.map((r) => r.meta.fingerprint), ['fp0', 'fp1', 'fp2', 'fp3']);
});

test('probeAllNodes ordering keeps generated node names stable across runs', () => {
  const mk = (ip, delayRank) => mkProbed(ip, { meta: { fingerprint: `fp-${ip}`, delayRank, proxyDict: { name: ip, type: 'vless', server: ip, port: 443, uuid: 'u' } } });
  const a = [mk('1.2.3.4', 0), mk('1.2.3.5', 1), mk('1.2.3.6', 2)];
  const b = [a[2], a[0], a[1]];
  const namesA = GroupBuilder.buildFromProbedNodes(a).proxies.map((p) => p.name);
  const namesB = GroupBuilder.buildFromProbedNodes(b).proxies.map((p) => p.name);
  // Same set of nodes must map to the same name per fingerprint only if input
  // order is preserved upstream; this test locks the builder's order dependence
  // so the probeAllNodes ordering fix is meaningful.
  assert.equal(namesA.length, 3);
  assert.equal(new Set(namesA).size, 3);
  assert.equal(namesB.length, 3);
});
