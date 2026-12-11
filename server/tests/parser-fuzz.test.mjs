import test from 'node:test';
import assert from 'node:assert/strict';

import { Parser } from '../src/parser.mjs';

// Deterministic PRNG so failures are reproducible.
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('Parser.parse never throws on arbitrary or mutated subscription payloads', () => {
  const rand = mulberry32(20261212);
  const seeds = [
    'vless://11111111-2222-3333-4444-555555555555@1.2.3.4:443?security=tls&sni=a.com#node',
    'trojan://pw@h.com:443?type=ws&path=/x#t',
    'hysteria2://pw@h.com:443?obfs=salamander&obfs-password=op#h',
    'ss://' + Buffer.from('aes-256-gcm:pw@1.2.3.4:8388').toString('base64') + '#s',
    'vmess://' + Buffer.from(JSON.stringify({ v: '2', ps: 'n', add: 'h.com', port: '443', id: 'u', aid: '0', net: 'ws', path: '/p', host: 'h.com', tls: 'tls' })).toString('base64'),
    'proxies:\n  - name: n\n    type: vless\n    server: h.com\n    port: 443\n    uuid: u',
    '- name: n\n  type: trojan\n  server: h.com\n  port: 443\n  password: p',
  ];
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789://@?=&#%.[]{}"\'\\,:+ \n\r\t中';
  const payloads = [];
  for (const s of seeds) {
    payloads.push(s);
    // mutate: delete / replace / insert random chars
    for (let k = 0; k < 60; k++) {
      const arr = [...s];
      const ops = 1 + Math.floor(rand() * 4);
      for (let o = 0; o < ops; o++) {
        const i = Math.floor(rand() * arr.length);
        const op = rand();
        if (op < 0.34) arr.splice(i, 1);
        else if (op < 0.67) arr[i] = alphabet[Math.floor(rand() * alphabet.length)];
        else arr.splice(i, 0, alphabet[Math.floor(rand() * alphabet.length)]);
      }
      payloads.push(arr.join(''));
      // also base64-wrapped variants
      if (k % 5 === 0) payloads.push(Buffer.from(arr.join('')).toString('base64'));
    }
  }
  for (let k = 0; k < 300; k++) {
    let s = '';
    const len = Math.floor(rand() * 120);
    for (let i = 0; i < len; i++) s += alphabet[Math.floor(rand() * alphabet.length)];
    payloads.push(s);
  }
  payloads.push(null, undefined, 42, {}, [null, 1, 'x', { name: 'ok', type: 'ss' }]);

  for (const p of payloads) {
    let out;
    try {
      out = Parser.parse(p);
    } catch (err) {
      assert.fail(`Parser.parse threw on payload ${JSON.stringify(String(p).slice(0, 120))}: ${err.message}`);
    }
    assert.ok(Array.isArray(out), 'parse must always return an array');
    for (const node of out) {
      assert.ok(node && typeof node === 'object', 'entries must be objects');
    }
  }
});