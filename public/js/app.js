/* HBDYWI Digital Companion · Volume One
 * Tabs: Journey · Today (workbook) · MOVE Log · Prayer · Victory
 * Content comes only from content.js (published text). Reader entries live in HBStore.
 */
(function () {
  const C = window.HB_CONTENT, CFG = window.HB_CONFIG, S = window.HBStore;
  const GUIDED = C.days.length; // 24
  const MAXM = CFG.maxMovesPerDay || 5;
  const app = document.getElementById('app');
  const sheetEl = document.getElementById('sheet');
  const toastEl = document.getElementById('toast');
  const NUMW = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
    'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty', 'Twenty-One', 'Twenty-Two', 'Twenty-Three', 'Twenty-Four'];

  // theme from config (future volumes)
  const T = CFG.theme || {};
  const rs = document.documentElement.style;
  [['--brand', T.brand], ['--brand-deep', T.brandDeep], ['--accent', T.accent], ['--gold', T.gold], ['--paper', T.paper], ['--ink', T.ink]]
    .forEach(([k, v]) => v && rs.setProperty(k, v));

  // ---------- tiny DOM helper ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && k !== 'list' && k !== 'type') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(9)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }
  const pad = (n) => String(n).padStart(2, '0');
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const maxDay = () => GUIDED + (S.state.extra || 0);
  const content = (n) => C.days[n - 1];
  const fmtDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const words = (s) => (s || '').trim().split(/\s+/).filter(Boolean).length;

  function toast(msg) {
    toastEl.textContent = msg; toastEl.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (toastEl.hidden = true), 2600);
  }

  function autogrow(ta) {
    const fit = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight + 2, 96) + 'px'; };
    ta.addEventListener('input', fit); requestAnimationFrame(fit);
    return ta;
  }

  // ---------- moves + completion history ----------
  function allCompleted() {
    // each move chain (cid) counts once, on its first completion
    const seen = new Map();
    for (let n = 1; n <= maxDay(); n++) {
      const d = S.state.days[n]; if (!d) continue;
      for (const m of d.moves || []) {
        if (!m.done || !m.doneAt || !m.text.trim()) continue;
        const k = m.cid || m.id, prev = seen.get(k);
        if (!prev || m.doneAt < prev.doneAt) seen.set(k, { day: n, text: m.text.trim(), doneAt: m.doneAt, id: m.id });
      }
    }
    return [...seen.values()].sort((a, b) => a.doneAt.localeCompare(b.doneAt));
  }
  const countByDay = (list) => list.reduce((o, m) => ((o[m.day] = (o[m.day] || 0) + 1), o), {});

  function dayHasWork(n) {
    const d = S.state.days[n]; if (!d) return false;
    const has = (v) => v && (typeof v === 'string' ? v.trim() : Object.values(v).some(has));
    return has(d.f) || has(d.review) || (d.prayer || '').trim() || (d.moves || []).some((m) => m.text.trim());
  }

  // ---------- routing ----------
  const TABS = [
    ['journey', 'Journey', '<path d="M4 19c3-7 6-1 9-8s5-6 7-6" /><circle cx="4" cy="19" r="1.6"/><circle cx="20" cy="5" r="1.6"/>'],
    ['today', 'Today', '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'],
    ['moves', 'MOVE Log', '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'],
    ['prayer', 'Prayer', '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>'],
    ['victory', 'Victory', '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/>']
  ];
  function route() {
    const [, tab = 'journey', d] = (location.hash || '#/journey').split('/');
    let day = parseInt(d, 10) || S.state.last.day || 1;
    day = Math.min(Math.max(day, 1), maxDay());
    return { tab: TABS.some((t) => t[0] === tab) ? tab : 'journey', day };
  }
  const go = (tab, day) => { location.hash = `#/${tab}` + (day ? `/${day}` : ''); };
  window.addEventListener('hashchange', render);

  // ---------- shell ----------
  function render() {
    const r = route();
    if (S.cloud && !S.user()) return renderAuth();
    if (r.tab !== 'journey' && r.tab !== 'victory') { S.state.last.day = r.day; S.state.last.tab = r.tab; S.save(); }
    const main = h('main', { class: 'main', id: 'main' });
    const views = { journey: vJourney, today: vToday, moves: vMoves, prayer: vPrayer, victory: vVictory };
    main.append(views[r.tab](r.day));
    const status = h('span', { class: 'save', id: 'save' });
    app.replaceChildren(
      h('header', { class: 'top' },
        h('div', { class: 'top-in' },
          h('a', { class: 'brand', href: '#/journey' },
            h('b', null, 'How Bad Do You Want It?'),
            h('small', null, `${C.volume.name} / ${C.volume.title}`)),
          status,
          h('button', { class: 'icon-btn', 'aria-label': 'Account and data', onclick: openSettings, html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>' }))),
      main,
      h('nav', { class: 'tabs', 'aria-label': 'Sections' }, TABS.map(([k, label, icon]) =>
        h('a', { href: k === 'journey' || k === 'victory' ? `#/${k}` : `#/${k}/${r.day}`, class: r.tab === k ? 'on' : '', 'aria-current': r.tab === k ? 'page' : null },
          h('span', { class: 'ti', html: `<svg viewBox="0 0 24 24">${icon}</svg>` }), h('span', null, label))))
    );
    paintStatus(S.status);
    window.scrollTo(0, 0);
    if (r.tab === 'today') resumeSection();
  }
  function paintStatus(s) {
    const el = document.getElementById('save'); if (!el) return;
    const txt = { saving: 'Saving…', saved: S.cloud ? 'Saved' : 'Saved on this device', offline: 'Offline · saved on this device', error: 'Could not save' }[s] || '';
    el.textContent = txt; el.className = 'save ' + s;
  }
  S.onStatus(paintStatus);

  function dayBar(n, tab) {
    const c = content(n);
    const prev = n > 1 ? h('a', { class: 'dnav', href: `#/${tab}/${n - 1}`, 'aria-label': 'Previous day' }, '‹') : h('span', { class: 'dnav off' }, '‹');
    const next = n < maxDay() ? h('a', { class: 'dnav', href: `#/${tab}/${n + 1}`, 'aria-label': 'Next day' }, '›') : h('span', { class: 'dnav off' }, '›');
    return h('div', { class: 'daybar' }, prev,
      h('a', { class: 'dmid', href: '#/journey', title: 'All days' },
        h('small', null, `Day ${pad(n)}`), h('b', null, c ? c.title : 'MOVE Log')), next);
  }

  // ---------- field widgets ----------
  function bindText(get, set, opts = {}) {
    const ta = h('textarea', { class: 'ta' + (opts.big ? ' big' : ''), placeholder: opts.ph || 'Write here…', value: get() || '', rows: 3 });
    ta.addEventListener('input', () => { set(ta.value); S.save(); });
    ta.addEventListener('focus', () => opts.section && (S.state.last.section = opts.section));
    return autogrow(ta);
  }
  function bindLine(get, set, opts = {}) {
    const i = h('input', { class: 'in', type: opts.type || 'text', placeholder: opts.ph || '', value: get() || '' });
    i.addEventListener('input', () => { set(i.value); S.save(); });
    return i;
  }
  function fieldEl(n, f, section) {
    const F = S.day(n).f;
    const lab = (t) => t ? h('label', { class: 'flabel' }, t) : null;
    const help = f.help ? h('p', { class: 'fhelp' }, f.help) : null;
    switch (f.t) {
      case 'text':
        return h('div', { class: 'field' }, lab(f.label), bindText(() => F[f.k], (v) => (F[f.k] = v), { ph: f.ph, big: f.big, section }), help);
      case 'line':
        return h('div', { class: 'field' }, lab(f.label), bindLine(() => F[f.k], (v) => (F[f.k] = v), { ph: f.ph }));
      case 'list': {
        const arr = F[f.k] = F[f.k] || [];
        return h('div', { class: 'field' }, lab(f.label),
          h('ol', { class: 'flist' }, Array.from({ length: f.n }, (_, i) => h('li', null, bindLine(() => arr[i], (v) => (arr[i] = v))))));
      }
      case 'table': {
        const o = F[f.k] = F[f.k] || {};
        return h('div', { class: 'field' }, lab(f.label),
          h('div', { class: 'tbl' + (f.tall ? ' tall' : ''), style: `--cols:${f.cols.length}` },
            f.rows.some(Boolean) ? h('span') : null, f.cols.map((c) => h('span', { class: 'th' }, c)),
            f.rows.map((r, ri) => [r ? h('span', { class: 'rh' }, r) : null,
              f.cols.map((c, ci) => f.tall
                ? bindText(() => o[`${ri},${ci}`], (v) => (o[`${ri},${ci}`] = v), { ph: c })
                : bindLine(() => o[`${ri},${ci}`], (v) => (o[`${ri},${ci}`] = v), { ph: c }))])));
      }
      case 'rows': return rowsField(n, f, lab);
      case 'people': return peopleField(n, f);
      case 'progress': {
        const o = F[f.k] = F[f.k] || {};
        return h('div', { class: 'field progress' }, h('div', { class: 'ptitle' }, 'My Progress Record'),
          f.prompts.map((p, i) => h('div', { class: 'prow' }, h('label', { class: 'flabel' }, p.label),
            p.help ? h('p', { class: 'fhelp' }, p.help) : null,
            bindText(() => o[i], (v) => (o[i] = v), { section }))));
      }
      case 'ref': {
        const v = (S.state.days[f.from[0]] || { f: {} }).f[f.from[1]];
        const shown = Array.isArray(v) ? v.filter(Boolean) : (v || '').trim();
        return h('div', { class: 'ref' }, h('small', null, f.label),
          shown && shown.length ? (Array.isArray(shown) ? h('ol', null, shown.map((x) => h('li', null, x))) : h('p', null, shown))
            : h('p', { class: 'muted' }, h('a', { href: `#/today/${f.from[0]}` }, `Not written yet. Open Day ${NUMW[f.from[0]]}`)));
      }
    }
    return null;
  }
  function rowsField(n, f, lab) {
    const F = S.day(n).f;
    let arr = F[f.k];
    if (!arr) {
      arr = F[f.k] = [];
      if (f.fromPeople) {
        const ppl = ((S.state.days[f.fromPeople[0]] || { f: {} }).f[f.fromPeople[1]] || []).filter((p) => p && p.name);
        ppl.forEach((p) => arr.push([p.name, '']));
      }
    }
    const wrap = h('div', { class: 'field' }, lab(f.label));
    const body = h('div', { class: 'rows' });
    const draw = () => {
      body.replaceChildren(
        ...arr.map((row, ri) => h('div', { class: 'row', style: `--cols:${f.cols.length}` },
          f.cols.map((c, ci) => {
            const choice = f.choice && f.choice[ci];
            if (choice) {
              const s = h('select', { class: 'in', 'aria-label': c }, h('option', { value: '' }, c), choice.map((o) => h('option', { value: o, selected: row[ci] === o }, o)));
              s.addEventListener('change', () => { row[ci] = s.value; S.save(); });
              return s;
            }
            const dated = f.dates && f.dates.includes(ci);
            const i = bindLine(() => row[ci], (v) => (row[ci] = v), { ph: c, type: dated ? 'date' : 'text' });
            i.setAttribute('aria-label', c);
            return i;
          }),
          h('button', { class: 'x', 'aria-label': 'Remove row', onclick: () => { arr.splice(ri, 1); S.save(); draw(); } }, '×'))),
        arr.length < (f.max || 10) ? h('button', { class: 'add', onclick: () => { arr.push(f.cols.map(() => '')); S.save(); draw(); body.querySelector('.row:last-of-type input, .row:last-of-type select')?.focus(); } }, `+ Add ${f.cols[0].toLowerCase().startsWith('what') ? 'row' : f.cols[0].toLowerCase()}`) : null
      );
    };
    if (!arr.length) arr.push(f.cols.map(() => ''));
    draw();
    wrap.append(body);
    return wrap;
  }
  function peopleField(n, f) {
    const F = S.day(n).f;
    const arr = F[f.k] = F[f.k] || [];
    const wrap = h('div', { class: 'field' });
    const STATUS = ['Not yet asked', 'Invited', 'Said yes', 'Declined'];
    const draw = () => {
      wrap.replaceChildren(
        ...arr.map((p, i) => h('div', { class: 'person' },
          h('div', { class: 'phead' }, h('b', null, p.name || `Prayer partner ${i + 1}`),
            h('button', { class: 'x', 'aria-label': 'Remove person', onclick: () => { arr.splice(i, 1); S.save(); draw(); } }, '×')),
          h('div', { class: 'pgrid' },
            h('div', null, h('label', { class: 'flabel' }, 'Name'), bindLine(() => p.name, (v) => { p.name = v; })),
            h('div', null, h('label', { class: 'flabel' }, 'Invitation'), (() => {
              const s = h('select', { class: 'in' }, STATUS.map((o) => h('option', { value: o, selected: p.status === o }, o)));
              s.addEventListener('change', () => { p.status = s.value; S.save(); }); return s;
            })()),
            h('div', { class: 'wide' }, h('label', { class: 'flabel' }, 'Why I trust them'), bindLine(() => p.trust, (v) => (p.trust = v))),
            h('div', null, h('label', { class: 'flabel' }, 'How we will communicate'), bindLine(() => p.comm, (v) => (p.comm = v), { ph: 'Group text, call…' })),
            h('div', null, h('label', { class: 'flabel' }, 'Check-in arrangement'), bindLine(() => p.checkin, (v) => (p.checkin = v), { ph: 'Weekly, Sunday evening…' })),
            h('div', { class: 'wide' }, h('label', { class: 'flabel' }, 'Conversation notes'), bindText(() => p.notes, (v) => (p.notes = v), { ph: 'What we talked about…' }))))),
        arr.length < f.max ? h('button', { class: 'add', onclick: () => { arr.push({ status: STATUS[0] }); S.save(); draw(); } }, '+ Add person') : h('p', { class: 'fhelp' }, 'Up to three people.')
      );
    };
    draw();
    return wrap;
  }

  // ---------- Journey ----------
  // "Put it on your phone" card: hidden once installed or dismissed.
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
  const isApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  function installCard() {
    if (isApp() || S.state.prefs.installHidden) return null;
    const card = h('div', { class: 'card install' },
      h('img', { src: 'img/icon-180.png', alt: '', class: 'iicon' }),
      h('div', null,
        h('div', { class: 'kicker' }, 'Use it like an app'),
        h('p', null, 'Put your Companion on your phone’s home screen. It takes one minute.'),
        h('div', { class: 'irow' },
          installEvt ? h('button', { class: 'btn small', onclick: async () => { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; if (r.outcome === 'accepted') card.remove(); } }, 'Add it now') : null,
          h('a', { class: 'btn small' + (installEvt ? ' ghost' : ''), href: 'install.html' }, 'Show me how'),
          h('button', { class: 'linkish', onclick: () => { S.state.prefs.installHidden = true; S.save(); card.remove(); } }, 'I’ve done this'))));
    return card;
  }
  function myItCard(compact) {
    const inp = h('input', { class: 'in myit-in', value: S.state.myIt || '', placeholder: 'Name the goal you are working toward', 'aria-label': 'MY IT' });
    inp.addEventListener('input', () => { S.state.myIt = inp.value; S.save(); });
    return h('div', { class: 'card myit' + (compact ? ' compact' : '') }, h('div', { class: 'kicker' }, 'MY IT'), inp,
      compact ? null : h('p', { class: 'fhelp' }, 'Your overarching goal. It carries across every daily log, and you can edit it any time.'));
  }
  function vJourney() {
    const done = allCompleted();
    const last = S.state.last || { day: 1, tab: 'today' };
    const lastDay = Math.min(last.day || 1, maxDay());
    const started = Object.keys(S.state.days).length > 0;
    const grid = h('div', { class: 'grid' });
    const byDay = countByDay(done);
    for (let n = 1; n <= maxDay(); n++) {
      const cls = ['dcell', dayHasWork(n) ? 'worked' : '', n === lastDay ? 'now' : '', n > GUIDED ? 'extra' : ''].join(' ');
      grid.append(h('a', { class: cls, href: n > GUIDED ? `#/moves/${n}` : `#/today/${n}`, 'aria-label': `Day ${n}${dayHasWork(n) ? ', has entries' : ''}` },
        h('small', null, 'Day'), h('b', null, pad(n)), byDay[n] ? h('i', { title: 'completed moves' }, byDay[n]) : null));
    }
    return h('div', { class: 'view journey' },
      h('section', { class: 'hero' },
        h('img', { src: CFG.theme.cover, alt: 'How Bad Do You Want It? Volume One Companion Workbook cover', class: 'cover' }),
        h('div', null,
          h('div', { class: 'kicker gold' }, `${C.volume.name} · Digital Companion`),
          h('h1', null, 'Your 24-day companion'),
          h('p', null, C.volume.subtitle + '. Open any day, and the companion keeps your place.'),
          h('a', { class: 'btn', href: `#/${last.tab || 'today'}/${lastDay}` }, started ? `Continue Day ${NUMW[lastDay] || lastDay}` : 'Begin Day One'))),
      installCard(),
      myItCard(),
      prayerTeamCard(lastDay),
      h('a', { class: 'card stat', href: '#/victory' },
        h('b', null, done.length), h('span', null, done.length === 1 ? 'completed move' : 'completed moves'),
        h('small', null, 'Actual actions you checked off in your MOVE Log →')),
      h('h2', { class: 'h2' }, 'The days'),
      grid,
      h('p', { class: 'legend' }, h('span', { class: 'lg worked' }), 'has your entries ', h('span', { class: 'lg now' }), 'where you left off ', h('span', { class: 'lg num' }, '3'), 'completed moves'));
  }

  // ---------- Today (workbook) ----------
  function sec(id, title, open, ...kids) {
    const d = h('details', { class: 'sec', id: 'sec-' + id, open: open || null }, h('summary', null, h('span', null, title)), h('div', { class: 'sec-in' }, kids));
    d.addEventListener('toggle', () => { if (d.open) { S.state.last.section = id; S.save(); } });
    return d;
  }
  const paras = (arr, cls) => (arr || []).map((p) => h('p', { class: cls || null }, p));
  function vToday(n) {
    const c = content(n);
    if (!c) return h('div', { class: 'view' }, dayBar(n, 'today'),
      h('div', { class: 'card center' }, h('div', { class: 'kicker' }, `Day ${n}`), h('h2', { class: 'h2' }, 'The journey continues'),
        h('p', null, 'There is no guided assignment after Day Twenty-Four. Your MOVE Log, MY IT, history and carry-forward tools keep going.'),
        h('a', { class: 'btn', href: `#/moves/${n}` }, 'Open this MOVE Log')));
    const r = c.reflection, a = c.assignment;
    const reflection = h('div', null,
      paras(r.intro, 'lead'),
      r.items.map((it, i) => h('div', { class: 'q' },
        it.title ? h('h4', null, r.items.length > 1 ? `${i + 1}. ${it.title}` : it.title) : null,
        it.text.map((t, j) => h('p', null, r.items.length > 1 && !it.title && j === 0 ? `${i + 1}. ${t}` : t)),
        it.fields.map((f) => h('details', { class: 'resp', open: !!S.day(n).f[f.k] || r.items.length === 1 || null },
          h('summary', null, (S.day(n).f[f.k] || '').trim() ? 'My reflection ✓' : 'Write my reflection'), fieldEl(n, f, 'reflection'))))));
    const assignment = h('div', null,
      h('h3', { class: 'atitle' }, a.title),
      paras(a.intro),
      a.fields.map((f) => fieldEl(n, f, 'assignment')),
      a.parts.map((p) => h('div', { class: 'part' },
        h('h4', null, h('span', null, p.label + ':'), ' ' + p.heading),
        paras(p.paras),
        p.fields.map((f) => fieldEl(n, f, 'assignment')))));
    return h('div', { class: 'view today' },
      dayBar(n, 'today'),
      h('div', { class: 'dayhead' },
        h('div', { class: 'kicker' }, `Day ${NUMW[n]}`), h('h1', null, c.title), c.subtitle ? h('p', { class: 'sub' }, c.subtitle) : null),
      c.anchor ? h('aside', { class: 'anchor', 'aria-label': "Today's Anchor" }, h('small', null, "Today's Anchor"), h('p', null, c.anchor)) : null,
      sec('scripture', 'Scripture', false, c.scripture.map((s) => h('p', { class: s.startsWith('Additional') || s.startsWith('Textual') ? 'small' : 'verse' }, s))),
      sec('reflection', r.label ? `Reflection · ${r.label}` : 'Reflect on This', true, reflection),
      sec('assignment', 'Action Assignment', false, assignment),
      c.note.length ? h('aside', { class: 'note' }, h('small', null, 'Beat Procrastination Note'), paras(c.note)) : null,
      n > 1 ? prayerTeamCard(n, true) : null,
      c.footnote.length ? h('div', { class: 'foot' }, paras(c.footnote)) : null,
      h('p', { class: 'fhelp center flow' }, 'Next: pray, then log your moves.'),
      h('div', { class: 'next-row' },
        h('a', { class: 'btn', href: `#/prayer/${n}` }, 'Next: Prayer Journal →')));
  }
  function resumeSection() {
    const id = S.state.last.section; if (!id) return;
    const el = document.getElementById('sec-' + id); if (!el) return;
    el.open = true;
    if (id !== 'reflection') requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  }

  // ---------- MOVE Log ----------
  function vMoves(n) {
    const d = S.day(n);
    const list = h('div', { class: 'moves' });
    const snap = h('div', { class: 'snap' });
    const drawSnap = () => {
      const k = d.moves.filter((m) => m.done && m.text.trim()).length;
      snap.replaceChildren(h('small', null, "Today's Victory Snapshot"), h('b', null, k ? `${k} ${k === 1 ? 'move' : 'moves'} completed` : 'No moves checked off yet'));
    };
    const drawMoves = () => {
      list.replaceChildren(
        ...d.moves.map((m, i) => {
          const cb = h('input', { type: 'checkbox', checked: !!m.done, 'aria-label': 'Completed' });
          cb.addEventListener('change', () => {
            m.done = cb.checked; m.doneAt = cb.checked ? new Date().toISOString() : null;
            S.save(); drawSnap(); row.classList.toggle('done', m.done);
            if (m.done) toast('Move completed ✓');
          });
          const txt = h('input', { class: 'in mtext', value: m.text, placeholder: 'A move I intend to make today' });
          txt.addEventListener('input', () => { m.text = txt.value; S.save(); });
          const tags = [];
          if (m.src) tags.push(h('span', { class: 'tag' }, `from Day ${pad(m.src.day)}`));
          (m.to || []).forEach((t) => tags.push(h('a', { class: 'tag', href: `#/moves/${t.day}` }, `copied to Day ${pad(t.day)}`)));
          const viaCopy = !m.done && (m.to || []).some((t) => ((S.state.days[t.day] || {}).moves || []).some((x) => x.id === t.id && x.done));
          if (viaCopy) tags.push(h('span', { class: 'tag ok' }, 'completed on a later day'));
          const row = h('div', { class: 'move' + (m.done ? ' done' : '') }, h('label', { class: 'cb' }, cb, h('span')), txt,
            tags.length ? h('div', { class: 'tags' }, tags) : null,
            h('button', { class: 'x', 'aria-label': 'Remove move', onclick: () => { d.moves.splice(i, 1); S.save(); drawMoves(); drawSnap(); } }, '×'));
          return row;
        }),
        d.moves.length < MAXM ? h('button', { class: 'add', onclick: () => { d.moves.push({ id: uid(), text: '', done: false }); S.save(); drawMoves(); list.querySelector('.move:last-of-type .mtext')?.focus(); } },
          d.moves.length ? '+ Add a move (optional)' : '+ Add your first move') : h('p', { class: 'fhelp' }, 'Five is the most a day can hold. Fewer is fine.'));
    };
    drawMoves(); drawSnap();
    const R = d.review;
    const REV = [
      ['acc', 'Look What I Accomplished!', 'My accomplishments today.'],
      ['radar', 'Still on My Radar', 'Actions to continue, adjust, or carry into another day.'],
      ['disc', 'Something I Discovered Along the Way', 'Ideas, lessons, observations, or information worth remembering.'],
      ['newMoves', 'Tomorrow’s New Moves', 'New actions that emerged from today’s work.'],
      ['first', 'My First Move Tomorrow', 'The first action I intend to take tomorrow.']
    ];
    return h('div', { class: 'view moveslog' },
      dayBar(n, 'moves'),
      h('div', { class: 'dayhead' }, h('div', { class: 'kicker' }, `Day ${pad(n)}`), h('h1', null, 'The MOVE Log')),
      myItCard(true),
      h('section', { class: 'card' },
        h('h3', { class: 'h3' }, 'Today’s Moves'), h('p', { class: 'fhelp' }, 'List up to five actions you intend to take today.'),
        list, snap),
      h('section', { class: 'card' },
        h('h3', { class: 'h3' }, 'Review today. Prepare for tomorrow.'),
        REV.map(([k, t, help]) => h('div', { class: 'field' }, h('label', { class: 'flabel big' }, t), h('p', { class: 'fhelp' }, help),
          bindText(() => R[k], (v) => (R[k] = v), { ph: 'One per line' }))),
        h('button', { class: 'btn', onclick: () => openCarry(n) }, 'Carry forward to another day…'),
        h('p', { class: 'fhelp' }, 'Nothing rolls over by itself. You choose what to copy, and today’s entries stay as they are.')));
  }

  function openCarry(n) {
    const d = S.day(n);
    const items = [];
    d.moves.filter((m) => !m.done && m.text.trim()).forEach((m) => items.push({ text: m.text.trim(), kind: 'Unfinished move', move: m }));
    [['first', 'First move tomorrow'], ['newMoves', 'New move'], ['radar', 'On my radar'], ['disc', 'Discovery']].forEach(([k, kind]) =>
      (d.review[k] || '').split('\n').map((s) => s.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean).forEach((t) => items.push({ text: t, kind })));
    const target = Math.min(n + 1, maxDay() + 1);
    const sel = h('select', { class: 'in' });
    for (let k = n + 1; k <= Math.max(maxDay() + 1, n + 1); k++) sel.append(h('option', { value: k, selected: k === target }, k > maxDay() ? `Day ${pad(k)} (new log)` : `Day ${pad(k)}${content(k) ? ' · ' + content(k).title : ''}`));
    const checks = items.map((it) => { const cb = h('input', { type: 'checkbox', checked: it.kind === 'Unfinished move' || it.kind === 'First move tomorrow' }); it.cb = cb; return h('label', { class: 'citem' }, cb, h('span', null, it.text, h('small', null, it.kind))); });
    openSheet(h('div', null,
      h('h3', { class: 'h3' }, 'Carry forward'),
      items.length ? h('div', null,
        h('p', { class: 'fhelp' }, 'Pick what to copy into a future MOVE Log. You can edit or remove the copies there.'),
        h('div', { class: 'clist' }, checks),
        h('label', { class: 'flabel' }, 'Copy into'), sel,
        h('div', { class: 'sheet-actions' },
          h('button', { class: 'btn ghost', onclick: closeSheet }, 'Cancel'),
          h('button', { class: 'btn', onclick: () => {
            const to = parseInt(sel.value, 10);
            if (to > maxDay()) S.state.extra = to - GUIDED;
            const td = S.day(to);
            const picked = items.filter((it) => it.cb.checked);
            const room = MAXM - td.moves.length;
            if (!picked.length) return toast('Choose at least one item.');
            if (room <= 0) return toast(`Day ${to} already holds five moves.`);
            picked.slice(0, room).forEach((it) => {
              const m = { id: uid(), text: it.text, done: false, src: { day: n, id: it.move ? it.move.id : null } };
              if (it.move) { m.cid = it.move.cid || it.move.id; it.move.cid = m.cid; (it.move.to = it.move.to || []).push({ day: to, id: m.id }); }
              td.moves.push(m);
            });
            S.save(); closeSheet();
            toast(picked.length > room ? `Copied ${room}. Day ${to} is full at five moves.` : `Copied ${picked.length} to Day ${to}.`);
            go('moves', to);
          } }, 'Copy')))
        : h('div', null, h('p', null, 'Nothing to carry yet. Unfinished moves and the lines you write under Still on My Radar, Something I Discovered, Tomorrow’s New Moves and My First Move Tomorrow will show up here.'),
          h('div', { class: 'sheet-actions' }, h('button', { class: 'btn', onclick: closeSheet }, 'OK')))));
  }

  // ---------- Prayer ----------
  function vPrayer(n) {
    const c = content(n), d = S.day(n);
    const ta = bindText(() => d.prayer, (v) => { d.prayer = v; count(); }, { ph: 'Write or dictate your prayer here…', big: true });
    ta.classList.add('prayer-ta');
    const wc = h('span', { class: 'wc' });
    const count = () => { const w = words(d.prayer); wc.textContent = `${w.toLocaleString()} ${w === 1 ? 'word' : 'words'}`; wc.classList.toggle('over', w > CFG.prayerWordGuide); };
    count();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const review = h('div', { class: 'dictation', hidden: true });
    const mic = h('button', { class: 'mic', disabled: !SR, 'aria-label': 'Speak your prayer', html: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>' });
    let rec = null, finalText = '';
    const stop = () => { if (rec) { rec.stop(); } };
    const start = () => {
      rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = navigator.language || 'en-US';
      finalText = '';
      const live = h('textarea', { class: 'ta', rows: 4, placeholder: 'Listening…' });
      review.replaceChildren(h('small', null, 'Review your words before adding them'), live,
        h('div', { class: 'sheet-actions' },
          h('button', { class: 'btn ghost', onclick: () => { stop(); review.hidden = true; } }, 'Discard'),
          h('button', { class: 'btn', onclick: () => {
            stop(); const t = live.value.trim();
            if (t) { d.prayer = (d.prayer ? d.prayer.replace(/\s*$/, '') + '\n\n' : '') + t; ta.value = d.prayer; ta.dispatchEvent(new Event('input')); }
            review.hidden = true;
          } }, 'Add to my prayer')));
      review.hidden = false;
      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' ';
          else interim += e.results[i][0].transcript;
        }
        live.value = (finalText + interim).trim();
      };
      rec.onend = () => { mic.classList.remove('on'); micLabel.textContent = 'Speak your prayer (optional)'; rec = null; autogrow(live); };
      rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Microphone permission was declined.' : 'Dictation stopped.');
      rec.start(); mic.classList.add('on'); micLabel.textContent = 'Listening… tap to stop';
    };
    const micLabel = h('span', null, SR ? 'Speak your prayer (optional)' : 'Voice-to-text isn’t available in this browser. Your keyboard’s dictation key works too.');
    mic.addEventListener('click', () => {
      if (rec) return stop();
      if (!S.state.prefs.micOk) return micConsent(start);
      start();
    });
    return h('div', { class: 'view prayer' },
      dayBar(n, 'prayer'),
      h('div', { class: 'dayhead' }, h('div', { class: 'kicker' }, `Day ${pad(n)}`), h('h1', null, 'My Prayer Journal')),
      c && c.prayer.length ? h('div', { class: 'guide' }, paras(c.prayer)) : null,
      h('div', { class: 'card journal' },
        h('div', { class: 'microw' }, mic, micLabel),
        review, ta,
        h('div', { class: 'jfoot' }, h('span', null, 'Private entry'), h('span', null, 'Autosave'), wc, h('span', null, `Suggested maximum: ${CFG.prayerWordGuide.toLocaleString()} words`))),
      prayerTeamCard(n),
      h('div', { class: 'next-row' },
        h('a', { class: 'btn', href: `#/moves/${n}` }, 'Next: MOVE Log →')),
      h('p', { class: 'fhelp center' }, 'Prayer is never scored or counted as a move.'));
  }
  // People from Day One (support) and Day Three (team check-in), merged by name.
  function prayerTeamCard(n, closed) {
    const d1 = (S.state.days[1] || {}).f || {}, d3 = (S.state.days[3] || {}).f || {};
    const team = new Map();
    (d1.support || []).forEach((p) => { const nm = (p.name || '').trim(); if (nm) team.set(nm.toLowerCase(), { name: nm, status: p.status, comm: p.comm, checkin: p.checkin }); });
    (d3.team || []).forEach((r) => { const nm = ((r && r[0]) || '').trim(); if (!nm) return;
      const k = nm.toLowerCase(), cur = team.get(k) || { name: nm }; if ((r[1] || '').trim()) cur.check = r[1].trim(); team.set(k, cur); });
    const list = [...team.values()];
    return h('details', { class: 'card pteam', open: list.length && !closed ? true : null },
      h('summary', null, h('span', { class: 'kicker' }, 'My Prayer Team'), h('small', null, list.length ? ` ${list.length} ${list.length === 1 ? 'person' : 'people'}` : '')),
      list.length ? h('ul', { class: 'bul' }, list.map((p) => h('li', null, h('b', null, p.name),
          [p.status, p.check && `Day 3: ${p.check}`, p.comm, p.checkin].filter(Boolean).length ? h('small', null, ' · ' + [p.status, p.check && `Day 3: ${p.check}`, p.comm, p.checkin].filter(Boolean).join(' · ')) : null)))
        : h('p', { class: 'muted' }, 'No one yet. You build your prayer team on Day One and check in with them on Day Three.'),
      h('p', { class: 'fhelp' }, h('a', { href: '#/today/1' }, 'Edit on Day One'), ' · ', h('a', { href: '#/today/3' }, 'Day Three check-in')));
  }
  function micConsent(then) {
    openSheet(h('div', null,
      h('h3', { class: 'h3' }, 'Use your microphone?'),
      h('p', null, 'Voice-to-text turns what you say into words you can review and edit before they’re added to your prayer.'),
      h('ul', { class: 'bul' },
        h('li', null, 'The microphone is on only while the button shows “Listening”.'),
        h('li', null, 'This app never records or keeps audio. Only the words you choose to add are saved.'),
        h('li', null, 'Your browser’s speech service (for example Google in Chrome, Apple in Safari) does the transcription.')),
      h('div', { class: 'sheet-actions' },
        h('button', { class: 'btn ghost', onclick: closeSheet }, 'Not now'),
        h('button', { class: 'btn', onclick: () => { S.state.prefs.micOk = true; S.save(); closeSheet(); then(); } }, 'Allow and start'))));
  }

  // ---------- Victory ----------
  function vVictory() {
    const done = allCompleted();
    const byDay = countByDay(done);
    const hist = h('ol', { class: 'hist', hidden: true }, done.length ? done.map((m) => h('li', null, h('a', { href: `#/moves/${m.day}` }, `Day ${pad(m.day)}`), h('span', null, m.text), h('time', null, fmtDate(m.doneAt))))
      : h('li', { class: 'muted' }, 'Completed moves will appear here in the order you finish them.'));
    const detail = h('div', { class: 'card daydetail', hidden: true });
    const showDay = (n) => {
      const list = done.filter((m) => m.day === n);
      detail.hidden = false;
      detail.replaceChildren(h('div', { class: 'kicker' }, `Day ${pad(n)}`),
        list.length ? h('ul', { class: 'bul' }, list.map((m) => h('li', null, m.text, h('small', null, ' · ' + fmtDate(m.doneAt))))) : h('p', { class: 'muted' }, 'No completed moves logged for this day.'),
        h('a', { class: 'btn small', href: `#/moves/${n}` }, `Open Day ${pad(n)} MOVE Log`));
      detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
    const grid = h('div', { class: 'grid vgrid' });
    for (let n = 1; n <= maxDay(); n++) grid.append(h('button', { class: 'dcell' + (byDay[n] ? ' worked' : ''), onclick: () => showDay(n) },
      h('small', null, `Day ${pad(n)}`), h('b', null, byDay[n] ? `${byDay[n]}` : '–'), h('small', null, byDay[n] ? (byDay[n] === 1 ? 'move' : 'moves') : '')));
    const days24 = Object.keys(byDay).filter((k) => +k <= GUIDED).length;
    const first = done[0], lastM = done[done.length - 1];
    const record = h('section', { class: 'card record', id: 'victory-record' },
      h('div', { class: 'rhead' }, h('small', null, `How Bad Do You Want It? · ${C.volume.name}`), h('h2', null, 'My Victory Record')),
      h('dl', { class: 'rmeta' },
        h('div', null, h('dt', null, 'MY IT'), h('dd', null, S.state.myIt || '—')),
        h('div', null, h('dt', null, 'Completed moves'), h('dd', null, String(done.length))),
        h('div', null, h('dt', null, '24-day summary'), h('dd', null, `${days24} of ${GUIDED} guided days with completed moves`)),
        first ? h('div', null, h('dt', null, 'Dates'), h('dd', null, `${fmtDate(first.doneAt)} – ${fmtDate(lastM.doneAt)}`)) : null),
      h('h3', { class: 'h3' }, 'Completed moves · chronological'),
      done.length ? h('table', { class: 'rtable' }, h('tbody', null, done.map((m) => h('tr', null, h('td', null, fmtDate(m.doneAt)), h('td', null, `Day ${pad(m.day)}`), h('td', null, m.text)))))
        : h('p', { class: 'muted' }, 'Check off moves in your MOVE Log and they’ll be recorded here.'),
      h('div', { class: 'ractions noprint' },
        h('button', { class: 'btn', onclick: () => { toast('Choose “Save as PDF” as the printer.'); setTimeout(() => window.print(), 400); } }, 'Export PDF'),
        h('button', { class: 'btn ghost', onclick: () => window.print() }, 'Print')));
    return h('div', { class: 'view victory' },
      h('div', { class: 'dayhead' }, h('div', { class: 'kicker' }, 'Your Movement Journey'), h('h1', null, 'Victory')),
      h('button', { class: 'card stat big', onclick: () => { hist.hidden = !hist.hidden; } },
        h('b', null, done.length), h('span', null, done.length === 1 ? 'completed move' : 'completed moves'), h('small', null, 'View chronological history ›')),
      hist,
      grid, detail,
      record,
      h('section', { class: 'card continue' },
        h('div', { class: 'kicker' }, 'The journey continues'),
        h('p', null, 'Create your next daily MOVE Log.'),
        h('button', { class: 'btn', onclick: () => { S.state.extra = (S.state.extra || 0) + 1; S.save(); go('moves', maxDay()); } }, `Start Day ${maxDay() + 1}`)));
  }

  // ---------- settings / data rights ----------
  function openSettings() {
    const u = S.user();
    const delBox = h('input', { class: 'in', placeholder: 'Type DELETE to confirm' });
    openSheet(h('div', null,
      h('h3', { class: 'h3' }, 'Your account and entries'),
      S.cloud ? h('p', null, `Signed in as ${u ? u.email : ''}. Your entries sync to your account and are visible only to you.`)
        : h('p', null, (window.HB_ACCOUNT && window.HB_ACCOUNT.email ? `Logged in as ${window.HB_ACCOUNT.email} (the same login as the leader dashboard). ` : '') + 'Your entries are saved privately in this browser on this device.'),
      h('div', { class: 'stack' },
        h('button', { class: 'btn ghost', onclick: () => {
          const a = h('a', { href: URL.createObjectURL(S.exportJSON()), download: `hbdywi-companion-${new Date().toISOString().slice(0, 10)}.json` }); a.click();
        } }, 'Export all my entries'),
        h('a', { class: 'btn ghost', href: '#/victory', onclick: closeSheet }, 'Victory Record (PDF / print)'),
        h('a', { class: 'btn ghost', href: 'install.html' }, 'Put it on my phone’s home screen'),
        S.cloud ? h('button', { class: 'btn ghost', onclick: async () => { await S.signOut(); closeSheet(); render(); } }, 'Sign out')
          : window.HB_SIGNOUT ? h('button', { class: 'btn ghost', onclick: () => window.HB_SIGNOUT() }, 'Log out (your entries stay on this device)') : null),
      h('details', { class: 'danger' }, h('summary', null, 'Delete my entries'),
        h('p', null, S.cloud ? 'This permanently deletes every entry and your account. It can’t be undone. Export first if you want a copy.' : 'This permanently deletes every entry on this device. It can’t be undone. Export first if you want a copy.'),
        delBox,
        h('button', { class: 'btn danger', onclick: async () => {
          if (delBox.value.trim().toUpperCase() !== 'DELETE') return toast('Type DELETE to confirm.');
          await S.deleteAll(); closeSheet(); toast('Your entries were deleted.'); go('journey'); render();
        } }, 'Delete permanently')),
      h('p', { class: 'fhelp' }, 'Volume One text © Imani Green. The author manages the content and never sees your private entries.'),
      h('div', { class: 'sheet-actions' }, h('button', { class: 'btn', onclick: closeSheet }, 'Done'))));
  }
  function openSheet(node) {
    sheetEl.replaceChildren(h('div', { class: 'sheet-bg', onclick: closeSheet }), h('div', { class: 'sheet-card', role: 'dialog', 'aria-modal': 'true' }, node));
    sheetEl.hidden = false; document.body.classList.add('locked');
    sheetEl.querySelector('button, input, select, a')?.focus();
  }
  function closeSheet() { sheetEl.hidden = true; sheetEl.replaceChildren(); document.body.classList.remove('locked'); }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheetEl.hidden) closeSheet(); });

  // ---------- sign in (cloud mode) ----------
  function renderAuth() {
    let mode = 'in';
    const email = h('input', { class: 'in', type: 'email', placeholder: 'Email', autocomplete: 'email' });
    const pw = h('input', { class: 'in', type: 'password', placeholder: 'Password (8+ characters)', autocomplete: 'current-password' });
    const msg = h('p', { class: 'fhelp' });
    const btn = h('button', { class: 'btn' }, 'Sign in');
    const sw = h('button', { class: 'linkish' }, 'New here? Create your account');
    const forgot = h('button', { class: 'linkish' }, 'Forgot password?');
    sw.onclick = () => { mode = mode === 'in' ? 'up' : 'in'; btn.textContent = mode === 'in' ? 'Sign in' : 'Create account'; sw.textContent = mode === 'in' ? 'New here? Create your account' : 'Have an account? Sign in'; };
    forgot.onclick = async () => { try { await S.resetPassword(email.value); msg.textContent = 'Check your email for a reset link.'; } catch (e) { msg.textContent = e.message; } };
    btn.onclick = async () => {
      msg.textContent = '';
      try {
        if (mode === 'in') { await S.signIn(email.value.trim(), pw.value); render(); }
        else { const r = await S.signUp(email.value.trim(), pw.value); if (r.session) { S.loadLocal(r.user.id); render(); } else msg.textContent = 'Check your email to confirm your account, then sign in.'; }
      } catch (e) { msg.textContent = e.message; }
    };
    app.replaceChildren(h('main', { class: 'auth' },
      h('img', { src: CFG.theme.cover, alt: '', class: 'cover' }),
      h('div', { class: 'card' },
        h('div', { class: 'kicker' }, `${C.volume.name} · Digital Companion`),
        h('h1', null, 'How Bad Do You Want It?'),
        h('p', null, 'Sign in to open your private workbook on any device.'),
        email, pw, btn, msg, h('div', { class: 'auth-links' }, sw, forgot))));
  }

  // ---------- boot ----------
  (async function boot() {
    if (S.cloud) { try { await S.initCloud(); } catch (e) { toast('Offline. Working from this device.'); } }
    if (!S.cloud) S.loadLocal();
    render();
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  })();
})();
