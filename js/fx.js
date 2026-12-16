// =========================================================
//  演出と効果音
//  画面は毎回まるごと描き直すので、演出は body 直下に重ねて出す
// =========================================================

// ----- 音量設定（BGM/SE別。一時停止メニューのスライダーで調整・保存） -----
// iPhoneは Audio.volume が効かないので、BGMもWeb Audioのゲイン経由で音量を変える。
// 初期値は BGM 0.30（従来の実質最大の約1/3）、SE 0.80（従来より少し小さめ）。
const Vol = {
  bgm: 0.30,
  se: 0.80,
  load() {
    try {
      const v = JSON.parse(localStorage.getItem('reji-mae-vol') || 'null');
      if (v) {
        if (typeof v.bgm === 'number') this.bgm = Math.min(1, Math.max(0, v.bgm));
        if (typeof v.se === 'number') this.se = Math.min(1, Math.max(0, v.se));
      }
    } catch (e) { /* 保存できない環境 */ }
  },
  save() {
    try { localStorage.setItem('reji-mae-vol', JSON.stringify({ bgm: this.bgm, se: this.se })); } catch (e) { /* 保存できない環境 */ }
  },
  set(kind, v) {
    v = Math.min(1, Math.max(0, v));
    if (kind === 'bgm') { this.bgm = v; if (Sound.bgmGain) Sound.bgmGain.gain.value = v; }
    else { this.se = v; if (Sound.seGain) Sound.seGain.gain.value = v; }
    this.save();
  },
};
Vol.load();
// スライダー操作（再描画しないのでドラッグ中に値が飛ばない）
function setVolFromSlider(kind, el) {
  Vol.set(kind, Number(el.value) / 100);
  const lab = document.getElementById(kind === 'bgm' ? 'volBgmVal' : 'volSeVal');
  if (lab) lab.textContent = Math.round(Vol[kind] * 100) + '%';
  if (kind === 'se' && !Sound.muted && Date.now() - (setVolFromSlider._t || 0) > 150) { setVolFromSlider._t = Date.now(); Sound.play('tap'); } // SEはその場で確認できるように（間引き付き）
}

// ----- BGM（場面ごとに曲をループ。🔊でオンオフ） -----
const BGM = {
  tracks: { normal: 'audio/perfectly_stocked.mp3', trouble: 'audio/pantry_panic.mp3', shop: 'audio/sunday_market_stroll.mp3', result: 'audio/stage_clear_bonus.mp3', menu: 'audio/sunlight_through_the_blinds.mp3' },
  els: {},
  current: null,     // いま鳴らしたい曲
  unlocked: false,   // ブラウザは最初のタップまで音を出せない
  retryPending: false, // play() が弾かれたら次の契機（タップ・復帰）で再試行
  el(name) {
    if (!this.els[name]) {
      const a = new Audio(this.tracks[name]);
      a.loop = true; a.preload = 'auto';
      this.els[name] = a;
      this.route(a);
    }
    return this.els[name];
  },
  // ゲイン経由に接続する（要素ごとに1回だけ。AudioContextがまだ無いときは後で）
  route(a) {
    if (a._routed) return;
    const ac = Sound.ac();
    if (!ac || !Sound.bgmGain) return;
    try {
      ac.createMediaElementSource(a).connect(Sound.bgmGain);
      a._routed = true;
    } catch (e) { /* 接続できなくても素の音量で鳴る */ }
  },
  routeAll() { for (const a of Object.values(this.els)) this.route(a); },
  // いまの状況でどっちの曲を鳴らすか
  want() {
    if (typeof G === 'undefined') return 'normal';
    if (G.event) return 'trouble';
    if (G.screen === 'store' || G.screen === 'shop') return 'shop';
    if (G.screen === 'result' || G.screen === 'weekend') return 'result';
    if (['title', 'modes', 'char', 'room', 'howto', 'zukan', 'daily', 'records'].includes(G.screen)) return 'menu';
    if (G.screen === 'turn') {
      const w = G.waiting();
      if (w.some(c => CUSTOMERS[c.id].kind === 'boss')) return 'trouble';
      if (w[0] && CUSTOMERS[w[0].id].kind === 'claim') return 'trouble';
    }
    return 'normal';
  },
  playEl(a) {
    try {
      const p = a.play();
      if (p && p.catch) p.then(() => { this.retryPending = false; }).catch(() => { this.retryPending = true; });
      else this.retryPending = false;
    } catch (e) { this.retryPending = true; }
  },
  // 鳴らすのは常に1曲だけ。切り替え時はほかの曲を必ず止める
  update() {
    if (typeof G !== 'undefined' && G.fast) return;
    if (typeof document !== 'undefined' && document.hidden) { this.pauseAll(); return; }
    const name = Sound.muted || !this.unlocked ? null : this.want();
    for (const [k, a] of Object.entries(this.els)) {
      if (k !== name && !a.paused) a.pause();
    }
    if (name) {
      const a = this.el(name);
      this.route(a);
      if (name !== this.current && !['normal', 'menu'].includes(name)) a.currentTime = 0; // トラブル・お店・結果の曲は毎回頭から
      if (a.paused) this.playEl(a);
    }
    this.current = name;
  },
  pauseAll() {
    for (const a of Object.values(this.els)) if (!a.paused) a.pause();
  },
  // バックグラウンドへ回ったら止め、戻ったら続きから再開する
  pauseForBackground() { this.pauseAll(); },
  resume() {
    if (typeof document !== 'undefined' && document.hidden) return; // 隠れている間は絶対に鳴らさない
    const wasStopped = Sound.wake(); // interrupted等からも起こす
    this.routeAll();
    this.update();
    // 要素は再生中表示なのにcontextが止まっていた（他アプリの割り込み）場合は止めて鳴らし直す
    const a = this.current && this.els[this.current];
    if (wasStopped && a && !a.paused && !Sound.muted && this.unlocked) {
      a.pause();
      this.playEl(a);
    }
  },
  unlock() {
    if (this.unlocked) { this.resume(); return; }
    this.unlocked = true;
    Sound.wake();
    this.routeAll();
    this.update();
  },
};
document.addEventListener('pointerdown', () => BGM.unlock(), { capture: true });
document.addEventListener('keydown', () => BGM.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) BGM.pauseForBackground();
  else BGM.resume();
});
window.addEventListener('pagehide', () => BGM.pauseForBackground());
window.addEventListener('pageshow', () => BGM.resume());
window.addEventListener('focus', () => BGM.resume());

// ----- 効果音（Web Audio で鳴らす。音声ファイルは使わない） -----
const Sound = {
  ctx: null,
  bgmGain: null, // BGM用マスターゲイン（iPhoneで音量を効かせるため）
  seGain: null,  // SE用マスターゲイン
  muted: false,
  init() {
    try { this.muted = localStorage.getItem('reji-mae-muted') === '1'; } catch (e) { /* 保存できない環境 */ }
  },
  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem('reji-mae-muted', this.muted ? '1' : '0'); } catch (e) { /* 保存できない環境 */ }
    if (!this.muted) this.play('tap');
    render();
    if (typeof BGM !== 'undefined') BGM.update();
  },
  ac() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = Vol.bgm;
      this.bgmGain.connect(this.ctx.destination);
      this.seGain = this.ctx.createGain();
      this.seGain.gain.value = Vol.se;
      this.seGain.connect(this.ctx.destination);
    }
    return this.ctx;
  },
  // suspended だけでなく interrupted（他アプリの音声割り込み）等からも起こす。
  // 止まっていたら true を返す（BGMの鳴らし直し判定用）。
  wake() {
    const ac = this.ac();
    if (!ac) return false;
    if (ac.state !== 'running') {
      try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 次の契機で再試行 */ }
      return true;
    }
    return false;
  },
  // 単音：周波数、長さ、波形、開始までの遅れ、音量
  tone(freq, dur, type = 'sine', delay = 0, vol = 0.15, slideTo = null) {
    const ac = this.ac();
    if (!ac) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.seGain || ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  noise(dur, delay = 0, vol = 0.08) {
    const ac = this.ac();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    const g = ac.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(g).connect(this.seGain || ac.destination);
    src.start(ac.currentTime + delay);
  },
  play(name) {
    if (this.muted || (typeof G !== 'undefined' && G.fast)) return;
    this.wake();
    try {
      switch (name) {
        case 'tap': this.tone(880, 0.06, 'square', 0, 0.05); break;
        case 'draw': this.tone(1200, 0.05, 'triangle', 0, 0.06); break;
        case 'play': this.tone(500, 0.12, 'triangle', 0, 0.12, 900); break;
        case 'serve': this.tone(990, 0.08, 'square', 0, 0.05); break;
        case 'paid': // レジの「チャリン」
          this.tone(1318, 0.12, 'triangle', 0, 0.14);
          this.tone(1760, 0.25, 'triangle', 0.08, 0.12);
          break;
        case 'hurt': this.tone(180, 0.25, 'sawtooth', 0, 0.1, 90); break;
        case 'mental': this.tone(420, 0.3, 'sine', 0, 0.12, 260); break;
        case 'guard': this.tone(660, 0.1, 'square', 0, 0.06); this.tone(660, 0.1, 'square', 0.08, 0.05); break;
        case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.15, 'sine', i * 0.07, 0.1)); break;
        case 'shuffle': this.noise(0.25, 0, 0.06); this.noise(0.2, 0.15, 0.05); break;
        case 'turn': this.tone(660, 0.1, 'triangle', 0, 0.1); this.tone(880, 0.18, 'triangle', 0.1, 0.1); break;
        case 'skill': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.2, 'triangle', i * 0.06, 0.12)); break;
        case 'gacha': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.16, 'triangle', i * 0.07, 0.1)); break;
        case 'gachafanfare': [784, 988, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.35, 'triangle', i * 0.09, 0.13)); break;
        case 'rank': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.25, 'triangle', i * 0.12, 0.12)); break;
        case 'fail': [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'sine', i * 0.18, 0.1)); break;
        case 'yay': // クリア時のよろこび（ファミコン風のぴこぴこ。.yay のアニメのコマに合わせてある）
          this.tone(330, 0.06, 'square', 0.40, 0.05);           // しゃがむ「ぽ」
          this.tone(392, 0.14, 'square', 0.52, 0.06, 1046);     // ジャンプ「ぴょん↑」
          this.tone(1046, 0.07, 'square', 0.78, 0.05);          // 着地「ぴ」
          this.tone(1318, 0.07, 'square', 0.86, 0.05);          // 「こ」
          this.tone(523, 0.14, 'square', 0.98, 0.06, 1318);     // 2回目のジャンプ
          [[1046, 0.05], [1318, 0.035], [1568, 0.035]].forEach(([f, v]) => this.tone(f, 0.3, 'square', 1.24, v));   // じゃーん（ドミソ）
          this.tone(523, 0.3, 'triangle', 1.24, 0.1);
          break;
        case 'sad': // Dや早退のしょんぼり「ぷぅ〜」（.sad のアニメのコマに合わせてある）
          this.tone(494, 0.16, 'square', 0.10, 0.045);
          this.tone(466, 0.16, 'square', 0.30, 0.045);
          this.tone(440, 0.16, 'square', 0.50, 0.045);
          this.tone(415, 0.60, 'square', 0.72, 0.045, 330);   // ぷぅ〜↓
          this.tone(208, 0.60, 'triangle', 0.72, 0.08, 165);
          break;
        case 'piron': // お客さんが満足して帰るときの小さな「ピロン♪」（チャリンのあとに控えめに）
          this.tone(1760, 0.05, 'square', 0.16, 0.025);
          this.tone(2349, 0.09, 'square', 0.21, 0.025);
          break;
        case 'buy': this.tone(1046, 0.1, 'triangle', 0, 0.1); this.tone(1568, 0.2, 'triangle', 0.08, 0.1); break;
      }
    } catch (e) { /* 音が出せなくてもゲームは続ける */ }
  },
};
Sound.init();

// ----- 重ねて出す演出 -----
const FX = {
  layer() {
    let l = document.getElementById('fx');
    if (!l) { l = document.createElement('div'); l.id = 'fx'; document.body.appendChild(l); }
    return l;
  },
  // 演出の長さ（設定：ふつう / 短め / なし）
  MODES: { normal: { label: 'ふつう', k: 0.8 }, short: { label: '短め', k: 0.45 }, off: { label: 'なし', k: 0 } },
  mode() { const m = typeof Save !== 'undefined' && Save.data.fxMode; return this.MODES[m] ? m : 'normal'; },
  k() { return this.MODES[this.mode()].k; },
  toggleMode() {
    const order = ['normal', 'short', 'off'];
    Save.data.fxMode = order[(order.indexOf(this.mode()) + 1) % order.length];
    Save.store();
    toast(`演出：${this.MODES[this.mode()].label}`);
    render();
  },
  add(html, cls, ms) {
    ms = Math.round(ms * this.k());
    const el = document.createElement('div');
    el.className = cls;
    el.style.animationDuration = `${ms}ms`;
    el.innerHTML = html;
    this.layer().appendChild(el);
    setTimeout(() => el.remove(), ms);
    return el;
  },

  // 画面中央のバナー（ステージ開始など）
  banner(title, sub = '') {
    if (G.fast || !this.k()) return;
    this.add(`<div class="bn-title">${title}</div>${sub ? `<div class="bn-sub">${sub}</div>` : ''}`, 'fx-banner skippable', 950);
  },

  // タップで飛ばせる演出（バナー・カットイン）
  waiters: [],
  // ms たつか、タップで飛ばされたら進む
  hold(ms) {
    ms = Math.round(ms * this.k());
    if (G.fast || !ms) return Promise.resolve();
    return new Promise(r => {
      const done = () => { clearTimeout(t); this.waiters = this.waiters.filter(w => w !== done); r(); };
      const t = setTimeout(done, ms);
      this.waiters.push(done);
    });
  },
  showing() { const l = document.getElementById('fx'); return !!(l && l.querySelector('.skippable')); },
  skip() {
    const l = document.getElementById('fx');
    if (l) l.querySelectorAll('.skippable').forEach(el => el.remove());
    this.waiters.slice().forEach(w => w());
  },

  // スキルカードのカットイン
  cutin(charEmoji, skillName) {
    if (G.fast) return;
    Sound.play('skill');
    if (!this.k()) return;
    this.add(`<div class="ci-band"><span class="ci-emoji">${charEmoji}</span><span class="ci-name">${skillName}</span></div>
      <div class="ci-sparkles">${'<i></i>'.repeat(12)}</div>`, 'fx-cutin skippable', 750);
  },

  // 石町ちゃんの超大成功：画面がピカッと光る
  superFlash() {
    if (G.fast) return;
    Sound.play('skill');
    if (!this.k()) return;
    this.add('<div class="sf-text">🌟 超大成功！！</div>', 'fx-super', 900);
  },

  // ガチャ演出（単発）：マシンが震えて、レア度色に光ってアイテムが飛び出す
  gacha(r, icon, name) {
    if (G.fast) return;
    Sound.play('gacha');
    if (!this.k()) return;
    if (r === 'SSR') setTimeout(() => Sound.play('gachafanfare'), Math.round(800 * this.k()));
    this.add(`<div class="gx-rays"></div>
      <div class="gx-machine">🎰</div>
      <div class="gx-burst"><div class="gx-icon">${icon}</div><div class="gx-rarity">${r}</div><div class="gx-name">${name}</div></div>
      <div class="gx-sparks">${'<i></i>'.repeat(14)}</div>`, `fx-gacha gx-${r} skippable`, 1700);
  },

  // ガチャ演出（10連）：10個が順番に弾けて出る。SSRがあれば金色＋ファンファーレ
  gacha10(list) {
    if (G.fast || !list.length) return;
    Sound.play('gacha');
    if (!this.k()) return;
    const hasSSR = list.some(x => x.r === 'SSR');
    if (hasSSR) setTimeout(() => Sound.play('gachafanfare'), Math.round(1300 * this.k()));
    const cells = list.map((x, i) => `<div class="gx10-cell gx10-${x.r}" style="animation-delay:${(0.25 + i * 0.13).toFixed(2)}s"><span>${ITEMS[x.id].icon}</span><small>${x.r}</small></div>`).join('');
    this.add(`<div class="gx-rays"></div><div class="gx10-title">${hasSSR ? '✨ SSRが来た！！ ✨' : '10連ガチャ！'}</div><div class="gx10-grid">${cells}</div>`, `fx-gacha fx-gacha10 ${hasSSR ? 'gx-SSR' : 'gx-SR'} skippable`, 2400);
  },

  // シャッフル（カードが広がって集まる）
  shuffle() {
    if (G.fast) return;
    Sound.play('shuffle');
    this.add(`<div class="sh-cards">${'<i></i>'.repeat(6)}</div><div class="sh-text">シャッフル！</div>`, 'fx-shuffle', 1000);
  },

  // 使ったカードがお客さんの方へ飛んでいく
  flyCard(rect, html) {
    if (G.fast || !rect) return;
    const el = this.add(html, 'fx-fly', 600);
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width}px`;
  },

  // お客さんの吹き出し
  bubble(targetId, text, kind = '') {
    if (G.fast) return;
    requestAnimationFrame(() => {
      const t = document.getElementById(targetId);
      if (!t) return;
      const r = t.getBoundingClientRect();
      const el = this.add(esc(text), `fx-bubble ${kind}`, 1600);
      el.style.left = `${r.left + r.width / 2}px`;
      el.style.top = `${r.top}px`;
    });
  },

  // キラキラ（お会計・回復）
  // お客さんが満足して帰ったとき、店員のアイコンが一瞬ガッツポーズ（img/dot/guts/キャラキー.png を上に重ねる）
  guts() {
    if (G.fast || !this.k()) return;
    requestAnimationFrame(() => {
      const icon = document.querySelector('#player img.icon');
      if (!icon || document.querySelector('.fx-guts')) return;   // 連続でお会計しても重ねない
      const r = icon.getBoundingClientRect();
      if (!r.width) return;
      const el = this.add(`<img src="img/dot/guts/${G.charId}.png" alt="">`, 'fx-guts', 600);
      Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    });
  },

  burst(targetId, chars = ['✨', '💴', '⭐']) {
    if (G.fast) return;
    requestAnimationFrame(() => {
      const t = document.getElementById(targetId);
      if (!t) return;
      const r = t.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      for (let i = 0; i < 8; i++) {
        const el = this.add(chars[i % chars.length], 'fx-particle', 800);
        const ang = (Math.PI * 2 * i) / 8;
        el.style.left = `${cx}px`;
        el.style.top = `${cy}px`;
        el.style.setProperty('--dx', `${Math.cos(ang) * 60}px`);
        el.style.setProperty('--dy', `${Math.sin(ang) * 60}px`);
      }
    });
  },

  // 画面全体がゆれる・赤く光る（ダメージ）
  hit() {
    if (G.fast) return;
    this.add('', 'fx-flash', 350);
    const app = document.getElementById('app');
    app.classList.remove('quake');
    void app.offsetWidth;
    app.classList.add('quake');
  },
};

// 演出中のタップは「スキップ」だけにして、下のボタンには届かせない
let fxSwallow = false;
document.addEventListener('pointerdown', e => {
  if (FX.showing()) { FX.skip(); fxSwallow = true; e.preventDefault(); e.stopPropagation(); }
}, { capture: true });
document.addEventListener('click', e => {
  if (fxSwallow) { fxSwallow = false; e.preventDefault(); e.stopPropagation(); }
}, { capture: true });
