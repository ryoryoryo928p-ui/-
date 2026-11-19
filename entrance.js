// 入店の演出：扉をタップ → 扉が開く → 光の中へ → 店内（合計 約2.5秒）
(() => {
  'use strict';

  const KEY = 'marron.skipEntrance';
  const entrance = document.getElementById('entrance');
  const alley = document.getElementById('alley');
  const doorway = document.getElementById('doorway');
  const door = document.getElementById('door');
  const page = document.querySelector('.page');
  const prefs = Array.from(document.querySelectorAll('.skip-pref'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timers = [];
  let busy = false;

  // 「次回から演出なし」の設定はこのブラウザにだけ保存する
  function readSkip() {
    try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function writeSkip(on) {
    try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch (e) { /* 保存できない環境では何もしない */ }
  }
  function syncPrefs(on) { prefs.forEach((p) => { p.checked = on; }); }

  prefs.forEach((p) => p.addEventListener('change', () => {
    writeSkip(p.checked);
    syncPrefs(p.checked);
  }));

  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function show() {
    clearTimers();
    busy = false;
    entrance.className = 'entrance';
    entrance.hidden = false;
    page.inert = true;
    document.body.style.overflow = 'hidden';
    window.scrollTo(0, 0);
  }

  function finish() {
    clearTimers();
    busy = false;
    entrance.hidden = true;
    entrance.className = 'entrance';
    page.inert = false;
    document.body.style.overflow = '';
  }

  // 入口を通ったら店内の画面へ（app.js が受け取る）
  function entered() {
    finish();
    document.dispatchEvent(new CustomEvent('marron:entered'));
  }

  function skip() {
    if (entrance.hidden) return;
    clearTimers();
    entrance.classList.add('leaving', 'quick');
    later(entered, 260);
  }

  function enter() {
    if (busy) return;
    busy = true;

    // 扉の中心に向かってズームする
    const a = alley.getBoundingClientRect();
    const d = doorway.getBoundingClientRect();
    const ox = d.left + d.width / 2 - a.left;
    const oy = d.top + d.height * 0.55 - a.top;
    alley.style.transformOrigin = `${ox}px ${oy}px`;
    entrance.style.setProperty('--ox', `${(ox / a.width) * 100}%`);
    entrance.style.setProperty('--oy', `${(oy / a.height) * 100}%`);

    entrance.classList.add('opening');
    if (reduceMotion) {
      later(() => entrance.classList.add('leaving'), 500);
      later(entered, 1100);
      return;
    }
    later(() => entrance.classList.add('entering'), 700);   // 0.7秒: 扉が開ききる頃に前へ進む
    later(() => entrance.classList.add('leaving'), 1900);   // 1.9秒: 光が満ちたら店内へ
    later(entered, 2500);                                   // 2.5秒: 終わり → 店内
  }

  door.addEventListener('click', enter);
  document.getElementById('skip-btn').addEventListener('click', skip);
  const replay = document.getElementById('replay-entrance');
  if (replay) replay.addEventListener('click', show);
  document.addEventListener('marron:show-entrance', show);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !entrance.hidden) skip();
  });

  const skipNow = readSkip();
  syncPrefs(skipNow);
  if (skipNow) finish(); else show();
})();
