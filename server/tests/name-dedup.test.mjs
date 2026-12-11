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

test('GroupBuilder dedup names stay within 62 chars even when a single stem collides more than 99 times', () => {
  const script = `
    import { GroupBuilder } from ${JSON.stringify(path.join(__dirname, '../src/groups.mjs'))};
    const longCity = 'A'.repeat(80);
    const mk = (i) => ({
      success: true, egress_ip: '1.2.3.4', country_code: 'US', city: longCity,
      asn: 14061, facility_name: 'DigitalOcean', facility_confidence: 'A',
      gemini_status: 'PASS',
      meta: { proxyDict: { name: 'n' + i, type: 'vless', server: '1.2.3.4', port: 443, uuid: 'u' } },
    });
    const nodes = Array.from({ length: 1001 }, (_, i) => mk(i));
    const cfg = GroupBuilder.buildFromProbedNodes(nodes);
    const names = cfg.proxies.map((p) => p.name);
    if (new Set(names).size !== 1001) { console.error('duplicate names'); process.exit(1); }
    const over = names.filter((n) => n.length > 62);
    if (over.length > 0) { console.error('names over 62 chars:', over.length, over.slice(0, 2)); process.exit(1); }
    console.log('OK');
  `;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 15000, encoding: 'utf8' });
  assert.equal(res.status, 0, `builder hung or failed: signal=${res.signal} stdout=${res.stdout} stderr=${res.stderr}`);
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

test('SingBoxBuilder dedup tags stay within 62 chars even when a single stem collides more than 99 times', () => {
  const script = `
    import { SingBoxBuilder } from ${JSON.stringify(path.join(__dirname, '../src/singbox.mjs'))};
    const longCity = 'B'.repeat(80);
    const mk = (i) => ({
      success: true, egress_ip: '1.2.3.4', country_code: 'US', city: longCity,
      asn: 14061, facility_name: 'DigitalOcean', facility_confidence: 'A',
      gemini_status: 'PASS',
      meta: { proxyDict: { name: 'n' + i, type: 'vless', server: '1.2.3.4', port: 443, uuid: 'u' } },
    });
    const nodes = Array.from({ length: 1001 }, (_, i) => mk(i));
    const cfg = SingBoxBuilder.buildFromProbedNodes(nodes);
    const tags = cfg.outbounds.filter((o) => o.type === 'vless').map((o) => o.tag);
    if (new Set(tags).size !== 1001) { console.error('duplicate tags'); process.exit(1); }
    const over = tags.filter((t) => t.length > 62);
    if (over.length > 0) { console.error('tags over 62 chars:', over.length, over.slice(0, 2)); process.exit(1); }
    console.log('OK');
  `;
  const res = spawnSync(process.execPath, ['--input-type=module', '-e', script], { timeout: 15000, encoding: 'utf8' });
  assert.equal(res.status, 0, `builder hung or failed: signal=${res.signal} stdout=${res.stdout} stderr=${res.stderr}`);
  assert.ok(res.stdout.includes('OK'));
});
