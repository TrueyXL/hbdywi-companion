/* Login gate. One login for the Companion and the leader portal (leaders.imanigreen.com): the
   Imani Green mail script checks email + password (or a one-time code), confirms the reader bought
   the Companion, and hands back the workbook key. The workbook text ships encrypted
   (content.enc.json) and is decrypted in the browser with that key. The key and the session are
   remembered on this device, so the app also opens offline. */
(function () {
  const API = (window.HB_CONFIG && window.HB_CONFIG.accountApi) || '';
  const KEY = 'hbc:code', SESSION = 'hbc:session', WHO = 'hbc:who';
  const $ = (id) => document.getElementById(id);
  const gate = $('gate'), form = $('gate-form'), msg = $('gate-msg');
  const stepLogin = $('gate-step-login'), stepPw = $('gate-step-pw');
  const email = $('gate-email'), secret = $('gate-secret'), pw1 = $('gate-pw1'), pw2 = $('gate-pw2');
  const norm = (c) => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const b = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  let pack, pending = null; // pending = a one-time-code session that must choose a password first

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
    set(KEY, norm(code));
    await load('js/store.js'); await load('js/app.js');
    gate.classList.add('gone'); document.body.classList.remove('gated');
    setTimeout(() => gate.remove(), 600);
  }
  async function call(action, data) {
    const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ type: 'account', action, ...data }) });
    return r.json();
  }
  const say = (t, kind) => { msg.textContent = t || ''; msg.className = 'gate-msg' + (kind ? ' ' + kind : ''); };
  const busy = (on) => form.querySelectorAll('button').forEach((x) => (x.disabled = on));
  const offline = () => say('Couldn’t reach the server. Check your internet and try again.', 'err');
  function show(step) {
    stepLogin.hidden = step !== 'login'; stepPw.hidden = step !== 'pw';
    $('gate-lead').textContent = step === 'pw' ? 'Welcome! Choose a password for next time.' : 'Log in to open your workbook.';
    gate.hidden = false; (step === 'pw' ? pw1 : (email.value ? secret : email)).focus();
  }
  async function finish(r) {
    set(SESSION, r.session);
    set(WHO, JSON.stringify({ name: r.name || '', email: (r.email || email.value || '').trim().toLowerCase() }));
    try { await open(await unlock(r.key), r.key); }
    catch (e) { busy(false); say('Your login worked, but the workbook could not open. Please refresh the page.', 'err'); }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!stepPw.hidden) {
      if (pw1.value.length < 8) return say('Use at least 8 characters.', 'err');
      if (pw1.value !== pw2.value) return say('The two passwords don’t match.', 'err');
      busy(true); say('Saving…');
      try {
        const r = await call('setpw', { session: pending, pw: pw1.value });
        if (!r.ok) { busy(false); return say(r.error === 'session' ? 'That code expired. Tap “Email me a code” for a new one.' : r.error, 'err'); }
        await finish(r);
      } catch (err) { busy(false); offline(); }
      return;
    }
    if (!email.value.trim() || !email.checkValidity()) return say('Enter the email you used to buy.', 'err');
    if (!secret.value.trim()) return say('Enter your password or one-time code.', 'err');
    busy(true); say('Logging in…');
    try {
      const r = await call('login', { email: email.value.trim(), secret: secret.value });
      busy(false);
      if (!r.ok) return say(r.error, 'err');
      if (r.mustSet) { pending = r.session; say(''); return show('pw'); }
      say('Opening…'); busy(true); await finish(r);
    } catch (err) { busy(false); offline(); }
  });
  $('gate-code-btn').addEventListener('click', async () => {
    if (!email.value.trim() || !email.checkValidity()) { email.focus(); return say('Type your email above first, then tap “Email me a code”.', 'err'); }
    busy(true);
    try { await call('reset', { email: email.value.trim() }); secret.value = ''; secret.focus(); say('If this email has the Companion, a one-time code is on its way. Type it in the password box.', 'ok'); }
    catch (err) { offline(); }
    busy(false);
  });

  // Signed in on this device -> open right away (works offline), then quietly check the login is still valid.
  window.HB_ACCOUNT = (() => { try { return JSON.parse(get(WHO) || 'null'); } catch (e) { return null; } })();
  window.HB_SIGNOUT = () => { [KEY, SESSION, WHO].forEach((k) => set(k, null)); location.replace(location.pathname); };
  const q = new URLSearchParams(location.search);
  if (q.get('email')) email.value = q.get('email');
  if (q.has('code') || q.has('email')) history.replaceState(null, '', location.pathname + location.hash);
  const savedKey = get(KEY), savedSession = get(SESSION);
  if (savedKey && savedSession) {
    unlock(savedKey).then((c) => open(c, savedKey)).catch(() => { set(KEY, null); show('login'); });
    if (navigator.onLine && API) call('me', { session: savedSession }).then((r) => {
      if (r && r.ok === false && r.error === 'session') window.HB_SIGNOUT(); // password changed elsewhere or access removed
      else if (r && r.ok && r.key && norm(r.key) !== savedKey) { set(KEY, norm(r.key)); location.reload(); } // workbook key changed
    }).catch(() => {});
  } else { set(KEY, null); show('login'); }
})();
