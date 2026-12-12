import test from 'node:test';
import assert from 'node:assert/strict';

import { Normalizer } from '../src/normalizer.mjs';

test('Normalizer rejects nodes missing protocol credentials or using unsupported protocols', () => {
  Normalizer.setHmacSecret('regression-secret');
  const base = { name: 'clean-node', server: '1.2.3.4', port: 443 };
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'vless' }, '[T]', 's').valid, false, 'vless without uuid');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'vmess' }, '[T]', 's').valid, false, 'vmess without uuid');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'trojan' }, '[T]', 's').valid, false, 'trojan without password');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'hysteria2' }, '[T]', 's').valid, false, 'hysteria2 without password');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'ss', password: 'p' }, '[T]', 's').valid, false, 'ss without cipher');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'ss', cipher: 'aes-256-gcm' }, '[T]', 's').valid, false, 'ss without password');
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'snell' }, '[T]', 's').valid, false, 'unsupported protocol');

  assert.equal(Normalizer.normalizeNode({ ...base, type: 'vless', uuid: 'u' }, '[T]', 's').valid, true);
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'trojan', password: 'p' }, '[T]', 's').valid, true);
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'ss', cipher: 'aes-256-gcm', password: 'p' }, '[T]', 's').valid, true);
  assert.equal(Normalizer.normalizeNode({ ...base, type: 'hysteria2', password: 'p' }, '[T]', 's').valid, true);
});
