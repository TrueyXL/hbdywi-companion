/* "Put your Companion on your phone" guide: picks the reader's phone, shows their saved code. */
(function () {
  const ua = navigator.userAgent;
  const guess = /android/i.test(ua) ? 'android' : 'iphone';
  const pick = () => {
    const want = (location.hash || '').replace('#', '');
    const p = want === 'iphone' || want === 'android' ? want : guess;
    document.body.dataset.p = p;
    document.querySelectorAll('.pick').forEach((a) => a.classList.toggle('on', a.dataset.p === p));
  };
  window.addEventListener('hashchange', () => { pick(); window.scrollTo(0, 0); });
  pick();
  let code = null;
  try { code = localStorage.getItem('hbc:code'); } catch (e) {}
  if (code) {
    const pretty = code.length === 11 ? `${code.slice(0, 3)}-${code.slice(3, 7)}-${code.slice(7)}` : code;
    document.querySelectorAll('.codeval').forEach((u) => { u.textContent = pretty; u.classList.add('set'); });
  }
})();
