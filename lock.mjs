// Encrypts public/js/content.js -> public/js/content.enc.json with the code in access-code.txt.
// Run after build_content.py:  node lock.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as wc } from 'node:crypto';
const here = new URL('.', import.meta.url).pathname;
const code = readFileSync(here + 'access-code.txt', 'utf8').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
const src = readFileSync(here + 'public/js/content.js', 'utf8');
const json = src.slice(src.indexOf('{'), src.lastIndexOf('}') + 1);
JSON.parse(json);
const salt = wc.getRandomValues(new Uint8Array(16)), iv = wc.getRandomValues(new Uint8Array(12));
const ITER = 250000;
const base = await wc.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
const key = await wc.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base,
  { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = await wc.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json));
const b64 = (u) => Buffer.from(u).toString('base64');
writeFileSync(here + 'public/js/content.enc.json', JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(ct)) }));
console.log('locked', json.length, 'chars');
