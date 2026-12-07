// =========================================================
//  Claudeのページで遊ぶとき用のクラウドセーブ
//  Claudeのアプリで開くと localStorage が残らないことがあるので、
//  そのページ自身の保存場所（自分だけが読み書きできる場所）にも保存する。
//  GitHub Pages などふつうのブラウザでは何もしない（localStorage だけ）。
// =========================================================
const CloudSave = {
  ready: false,     // クラウドが使える状態か
  ref: null,        // data/users/<id>/save
  runRef: null,     // data/users/<id>/run
  last: { save: null, run: null },   // 最後に書いた中身（同じなら書かない）
  pending: { save: null, run: null },
  timer: null,
  writing: false,

  async init() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      const col = db.collection('data/users/' + id);
      this.ref = col.doc('save');
      this.runRef = col.doc('run');
      const [s, r] = await Promise.all([this.ref.get(), this.runRef.get()]);
      const cloud = s.exists ? s.data() : null;
      const local = Save.data;
      const localAt = local.savedAt || 0;
      let changed = false;
      if (cloud && typeof cloud.json === 'string' && (cloud.at || 0) > localAt) {
        // クラウドの方が新しい → そっちを使う
        try {
          const d = JSON.parse(cloud.json);
          for (const k of Object.keys(Save.data)) delete Save.data[k];
          Object.assign(Save.data, d);
          Save.fix();
          try { localStorage.setItem(SAVE_KEY, JSON.stringify(Save.data)); } catch (e) { /* */ }
          changed = true;
        } catch (e) { /* 壊れていたら使わない */ }
      }
      const run = r.exists ? r.data() : null;
      let localRun = null;
      try { localRun = JSON.parse(localStorage.getItem(RUN_KEY) || 'null'); } catch (e) { /* */ }
      if (run && typeof run.json === 'string' && (run.at || 0) > ((localRun && localRun.at) || 0)) {
        try { localStorage.setItem(RUN_KEY, run.json); changed = true; } catch (e) { /* */ }
      } else if (run && run.json === null && localRun && (run.at || 0) > localRun.at) {
        try { localStorage.removeItem(RUN_KEY); changed = true; } catch (e) { /* */ }
      }
      this.last.save = cloud ? cloud.json : null;
      this.last.run = run ? run.json : null;
      this.ready = true;
      // ローカルの方が新しければクラウドに上げる
      if (!changed || (cloud && (cloud.at || 0) < localAt)) this.saveNow();
      if (changed && ['title', 'modes', 'char', 'room', 'store', 'howto', 'zukan', 'daily', 'records'].includes(G.screen)) render();
    } catch (e) { /* 使えなければ localStorage だけ */ }
  },

  saveNow() {
    this.queue('save', JSON.stringify(Save.data));
    let rj = null;
    try { rj = localStorage.getItem(RUN_KEY); } catch (e) { /* */ }
    this.queue('run', rj);
  },
  // 書き込みはまとめて、少し待ってから1回だけ
  queue(kind, json) {
    if (!this.ready) return;
    if (json === this.last[kind] && this.pending[kind] === null) return;
    this.pending[kind] = { json };
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 1500);
  },
  async flush() {
    if (this.writing) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 800); return; }
    this.writing = true;
    try {
      for (const kind of ['save', 'run']) {
        const p = this.pending[kind];
        if (!p) continue;
        this.pending[kind] = null;
        if (p.json === this.last[kind]) continue;
        const ref = kind === 'save' ? this.ref : this.runRef;
        try {
          await ref.set({ json: p.json, at: Date.now() });
          this.last[kind] = p.json;
        } catch (e) {
          if (e && e.code === 'invalid_argument') { this.ready = false; return; }   // 書けない人（閲覧のみ）
          if (e && e.code === 'unavailable') this.pending[kind] = this.pending[kind] || p;
        }
      }
    } finally {
      this.writing = false;
      if (this.ready && (this.pending.save || this.pending.run)) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 3000); }
    }
  },
};
// ページを閉じる前に、待っている分を書く
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && CloudSave.ready) CloudSave.flush(); });
CloudSave.init();
