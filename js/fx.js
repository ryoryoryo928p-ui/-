// =========================================================
//  演出と効果音
//  画面は毎回まるごと描き直すので、演出は body 直下に重ねて出す
// =========================================================

// ----- BGM（通常とトラブル時の2曲をループ。🔊でオンオフ） -----
const BGM = {
  tracks: { normal: 'audio/perfectly_stocked.mp3', trouble: 'audio/pantry_panic.mp3' },
  vol: 0.35,
  els: {},
  current: null,     // いま鳴らしたい曲
  unlocked: false,   // ブラウザは最初のタップまで音を出せない
  el(name) {
    if (!this.els[name]) {
      const a = new Audio(this.tracks[name]);
      a.loop = true; a.preload = 'auto'; a.volume = 0;
      this.els[name] = a;
    }
    return this.els[name];
  },
  // いまの状況でどっちの曲を鳴らすか
  want() {
    if (typeof G === 'undefined') return 'normal';
    if (G.event) return 'trouble';
    if (G.screen === 'turn') {
      const w = G.waiting();
      if (w.some(c => c.id === 'boss')) return 'trouble';
      if (w[0] && CUSTOMERS[w[0].id].kind === 'claim') return 'trouble';
    }
    return 'normal';
  },
  update() {
    if (typeof G !== 'undefined' && G.fast) return;
    const name = Sound.muted || !this.unlocked ? null : this.want();
    if (name === this.current) return;
    this.current = name;
    for (const k of Object.keys(this.tracks)) {
      if (k === name) this.fadeTo(this.el(k), this.vol, true);
      else if (this.els[k]) this.fadeTo(this.els[k], 0, false);
    }
  },
  // 曲の切り替えは少しずつ音量を変えてつなぐ
  fadeTo(a, target, play) {
    clearInterval(a._fade);
    if (play && a.paused) { if (a.volume === 0 && a.currentTime > 0 && !a._keep) a.currentTime = 0; const p = a.play(); if (p) p.catch(() => {}); }
    const step = 0.05;
    a._fade = setInterval(() => {
      const d = target - a.volume;
      if (Math.abs(d) <= step) {
        a.volume = target; clearInterval(a._fade);
        if (target === 0) a.pause();
      } else a.volume = Math.max(0, Math.min(1, a.volume + Math.sign(d) * step));
    }, 40);
  },
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    this.update();
  },
};
document.addEventListener('pointerdown', () => BGM.unlock(), { once: true, capture: true });
document.addEventListener('keydown', () => BGM.unlock(), { once: true, capture: true });

// ----- 効果音（Web Audio で鳴らす。音声ファイルは使わない） -----
const Sound = {
  ctx: null,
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
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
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
    o.connect(g).connect(ac.destination);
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
    src.connect(g).connect(ac.destination);
    src.start(ac.currentTime + delay);
  },
  play(name) {
    if (this.muted || (typeof G !== 'undefined' && G.fast)) return;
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
        case 'rank': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.25, 'triangle', i * 0.12, 0.12)); break;
        case 'fail': [392, 330, 262].forEach((f, i) => this.tone(f, 0.3, 'sine', i * 0.18, 0.1)); break;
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
  add(html, cls, ms) {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    this.layer().appendChild(el);
    setTimeout(() => el.remove(), ms);
    return el;
  },

  // 画面中央のバナー（ターン開始など）
  banner(title, sub = '') {
    if (G.fast) return;
    this.add(`<div class="bn-title">${title}</div>${sub ? `<div class="bn-sub">${sub}</div>` : ''}`, 'fx-banner', 1400);
  },

  // スキルカードのカットイン
  cutin(charEmoji, skillName) {
    if (G.fast) return;
    Sound.play('skill');
    this.add(`<div class="ci-band"><span class="ci-emoji">${charEmoji}</span><span class="ci-name">${skillName}</span></div>
      <div class="ci-sparkles">${'<i></i>'.repeat(12)}</div>`, 'fx-cutin', 1100);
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
