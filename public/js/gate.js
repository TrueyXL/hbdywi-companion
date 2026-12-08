/* Access-code lock: the workbook text ships encrypted (content.enc.json) and is decrypted
   in the browser with the reader's code. The code is remembered on this device. */
(function () {
  const KEY = 'hbc:code';
  const gate = document.getElementById('gate'), form = document.getElementById('gate-form');
  const input = document.getElementById('gate-code'), msg = document.getElementById('gate-msg');
  const btn = form.querySelector('button');
  const norm = (c) => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const b = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  let pack;

  async function unlock(code) {
    pack = pack || await fetch('js/content.enc.json', { cache: 'no-cache' }).then((r) => r.json());
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm(code)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(pack.salt), iterations: pack.iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(pack.iv) }, key, b(pack.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  function load(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.body.appendChild(s); });
  }
  async function open(content, code) {
    window.HB_CONTENT = content;
    try { localStorage.setItem(KEY, norm(code)); } catch (e) {}
    await load('js/store.js'); await load('js/app.js');
    gate.classList.add('gone'); document.body.classList.remove('gated');
    setTimeout(() => gate.remove(), 600);
  }
  async function attempt(code, quiet) {
    btn.disabled = true; msg.textContent = quiet ? '' : 'Unlocking…'; msg.className = 'gate-msg';
    try { await open(await unlock(code), code); return true; }
    catch (e) {
      btn.disabled = false;
      if (!quiet) { msg.textContent = 'That code didn’t work. Check it and try again.'; msg.className = 'gate-msg err'; input.select(); }
      return false;
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); if (norm(input.value)) attempt(input.value); });
  const saved = (() => { try { return localStorage.getItem(KEY); } catch (e) { return null; } })();
  const fromLink = new URLSearchParams(location.search).get('code');
  // The code stays in the address while in the browser, so a home-screen copy opens without asking again.
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (fromLink && standalone) history.replaceState(null, '', location.pathname + location.hash);
  const first = fromLink || saved;
  if (first) attempt(first, true).then((ok) => { if (!ok) { try { localStorage.removeItem(KEY); } catch (e) {} gate.hidden = false; input.focus(); } });
  else { gate.hidden = false; input.focus(); }
})();
