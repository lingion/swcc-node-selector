import test from 'node:test';
import assert from 'node:assert/strict';

import { GroupBuilder } from '../src/groups.mjs';
import { SingBoxBuilder } from '../src/singbox.mjs';
import { ConfigValidator } from '../src/validator.mjs';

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

test('Ad whitelist/blacklist entries with rule-breaking characters are dropped from both kernels', () => {
  const options = {
    adWhitelist: ['good.example.com', 'bad,domain', 'has space.com', '', 'ok-2.example.net'],
    adBlacklist: ['ads.example.com', 'evil,reject', 'x\ny.example.com'],
  };
  const cfg = GroupBuilder.buildFromProbedNodes([mkProbed('1.2.3.4')], options);
  assert.ok(cfg.rules.includes('DOMAIN-SUFFIX,good.example.com,国内直连'));
  assert.ok(cfg.rules.includes('DOMAIN-SUFFIX,ok-2.example.net,国内直连'));
  assert.ok(cfg.rules.includes('DOMAIN-SUFFIX,ads.example.com,广告拦截'));
  for (const rule of cfg.rules) {
    assert.ok(!rule.includes('bad,domain'), `malformed whitelist rule leaked: ${rule}`);
    assert.ok(!rule.includes('has space'), `malformed whitelist rule leaked: ${rule}`);
    assert.ok(!rule.includes('evil,reject'), `malformed blacklist rule leaked: ${rule}`);
    assert.ok(!rule.includes('\n'), `newline leaked into rule: ${rule}`);
  }
  // Every DOMAIN-SUFFIX rule must have exactly 3 comma-separated parts.
  for (const rule of cfg.rules.filter((r) => r.startsWith('DOMAIN-SUFFIX,'))) {
    assert.equal(rule.split(',').length, 3, `malformed rule: ${rule}`);
  }
  assert.deepEqual(ConfigValidator.validateStructure(cfg), []);

  const sb = SingBoxBuilder.buildFromProbedNodes([mkProbed('1.2.3.4')], options);
  const wlRule = sb.route.rules.find((r) => (r.domain_suffix || []).includes('good.example.com'));
  const blRule = sb.route.rules.find((r) => (r.domain_suffix || []).includes('ads.example.com'));
  assert.deepEqual(wlRule.domain_suffix, ['good.example.com', 'ok-2.example.net']);
  assert.deepEqual(blRule.domain_suffix, ['ads.example.com']);
  assert.deepEqual(ConfigValidator.validateSingBoxStructure(sb), []);
});
