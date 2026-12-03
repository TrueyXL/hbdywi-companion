/* Reader data: one JSON document per reader per volume.
 * Local mode  : localStorage only (this device).
 * Cloud mode  : Supabase auth + table companion_state (row-level security: a
 *               reader can only read/write their own row). Local copy is kept as a
 *               cache so the app works offline; last write wins by updated_at.
 */
(function () {
  const CFG = window.HB_CONFIG || {};
  const VOL = (window.HB_CONTENT && window.HB_CONTENT.volume.id) || 'v1';
  const cloud = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  let sb = null, user = null, saveTimer = null, pushTimer = null, listeners = [];

  function blank() {
    return { v: 1, vol: VOL, myIt: '', created: new Date().toISOString(), updated: null,
      last: { day: 1, tab: 'today', section: '' }, days: {}, extra: 0, prefs: { micOk: false } };
  }
  const keyFor = (uid) => `hbc:${VOL}:${uid || 'local'}`;

  const Store = {
    cloud, state: blank(), status: 'saved',
    user: () => user,
    onStatus(fn) { listeners.push(fn); },
    _status(s) { this.status = s; listeners.forEach((f) => f(s)); },

    loadLocal(uid) {
      try { const raw = localStorage.getItem(keyFor(uid)); if (raw) this.state = Object.assign(blank(), JSON.parse(raw)); else this.state = blank(); }
      catch (e) { this.state = blank(); }
      return this.state;
    },
    day(n) {
      const d = this.state.days[n] || (this.state.days[n] = { f: {}, moves: [], review: {}, prayer: '' });
      d.f = d.f || {}; d.moves = d.moves || []; d.review = d.review || {};
      return d;
    },
    save() {
      this._status('saving');
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        this.state.updated = new Date().toISOString();
        try { localStorage.setItem(keyFor(user && user.id), JSON.stringify(this.state)); }
        catch (e) { this._status('error'); return; }
        if (cloud && user) { clearTimeout(pushTimer); pushTimer = setTimeout(() => this.push(), 600); }
        else this._status('saved');
      }, 350);
    },
    async push() {
      if (!sb || !user) return;
      const { error } = await sb.from('companion_state').upsert({ user_id: user.id, volume: VOL, data: this.state, updated_at: this.state.updated });
      this._status(error ? 'offline' : 'saved');
    },
    async pull() {
      if (!sb || !user) return;
      const { data, error } = await sb.from('companion_state').select('data,updated_at').eq('user_id', user.id).eq('volume', VOL).maybeSingle();
      if (error) { this._status('offline'); return; }
      if (data && data.data && (!this.state.updated || data.updated_at > this.state.updated)) {
        this.state = Object.assign(blank(), data.data);
        localStorage.setItem(keyFor(user.id), JSON.stringify(this.state));
      } else if (this.state.updated) { await this.push(); }
    },

    // ---- accounts (cloud mode only) ----
    async initCloud() {
      if (!cloud) return null;
      await new Promise((res, rej) => {
        if (window.supabase) return res();
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
        s.onload = res; s.onerror = rej; document.head.appendChild(s);
      });
      sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null;
      if (user) { this.loadLocal(user.id); await this.pull(); }
      return user;
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error; user = data.user; this.loadLocal(user.id); await this.pull(); return user;
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw error; user = data.user; return data;
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw error;
    },
    async signOut() { if (sb) await sb.auth.signOut(); user = null; this.state = blank(); },

    // ---- reader rights: export + delete ----
    exportJSON() {
      return new Blob([JSON.stringify(this.state, null, 2)], { type: 'application/json' });
    },
    async deleteAll() {
      localStorage.removeItem(keyFor(user && user.id));
      if (sb && user) {
        await sb.from('companion_state').delete().eq('user_id', user.id);
        // removing the login itself is done by the delete_my_account() function (schema.sql)
        await sb.rpc('delete_my_account').catch(() => {});
        await sb.auth.signOut(); user = null;
      }
      this.state = blank();
    }
  };
  window.HBStore = Store;
})();
