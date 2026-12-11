import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test('GroupBuilder terminates and produces unique names when sanitized names collide at the 62-char cap', () => {
  const script = `
    import { GroupBuilder } from ${JSON.stringify(path.join(__dirname, '../src/groups.mjs'))};
    const longCity = 'A'.repeat(80);
    const mk = (ip) => ({
      success: true, egress_ip: ip, country_code: 'US', city: longCity,
      asn: 14061, facility_name: 'DigitalOcean', facility_confidence: 'A',
      gemini_status: 'PASS',
      meta: { proxyDict: { name: ip, type: 'vless', server: ip, port: 443, uuid: 'u' } },
    });
    const cfg = GroupBuilder.buildFromProbedNodes([mk('1.2.3.4'), mk('1.2.3.5'), mk('1.2.3.6')]);
    const names = cfg.proxies.map((p) => p.name);
    if (new Set(names).size !== 3) { console.error('duplicate names', names); process.exit(1); }
    if (names.some((n) => !n || n.length > 62)) { console.error('bad name length', names); process.exit(1); }
    console.log('OK');
  `;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 10000, encoding: 'utf8' });
  assert.equal(res.status, 0, `builder hung or failed: signal=${res.signal} stderr=${res.stderr}`);
  assert.ok(res.stdout.includes('OK'));
});

test('SingBoxBuilder terminates and produces unique tags when sanitized names collide at the 62-char cap', () => {
  const script = `
    import { SingBoxBuilder } from ${JSON.stringify(path.join(__dirname, '../src/singbox.mjs'))};
    const longCity = 'B'.repeat(80);
    const mk = (ip) => ({
      success: true, egress_ip: ip, country_code: 'US', city: longCity,
      asn: 14061, facility_name: 'DigitalOcean', facility_confidence: 'A',
      gemini_status: 'PASS',
      meta: { proxyDict: { name: ip, type: 'vless', server: ip, port: 443, uuid: 'u' } },
    });
    const cfg = SingBoxBuilder.buildFromProbedNodes([mk('1.2.3.4'), mk('1.2.3.5'), mk('1.2.3.6')]);
    const tags = cfg.outbounds.filter((o) => o.type === 'vless').map((o) => o.tag);
    if (new Set(tags).size !== 3) { console.error('duplicate tags', tags); process.exit(1); }
    if (tags.some((t) => !t || t.length > 62)) { console.error('bad tag length', tags); process.exit(1); }
    console.log('OK');
  `;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 10000, encoding: 'utf8' });
  assert.equal(res.status, 0, `builder hung or failed: signal=${res.signal} stderr=${res.stderr}`);
  assert.ok(res.stdout.includes('OK'));
});
