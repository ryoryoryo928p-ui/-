// =========================================================
//  接客無双 スモークテスト（通しプレイを自動で回して、JSエラーが0件か確かめる）
//
//  使い方（リポジトリのいちばん上で）:
//    npm install --no-save playwright   ← 初回だけ（ブラウザが無ければ npx playwright install chromium も）
//    node tests/smoke.js                ← 全部（約1〜2分）
//    node tests/smoke.js --runs 3       ← 回す回数を減らす
//
//  ゲーム本体のファイルは一切書き換えない。ブラウザの中でボタンを押す代わりに、
//  画面ごとに「いちばん無難な選択」を自動で選んで、最後の結果画面まで進める。
//  途中で JS のエラーが出たり、同じ画面で動かなくなったら失敗（exit 1）。
// =========================================================
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const RUNS = Number((args[args.indexOf('--runs') + 1]) || 0) || null;

// ---- 小さな静的サーバー（file:// だと動かない機能があるため） ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
function serve() {
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent(req.url.split('?')[0]);
    const f = path.join(ROOT, p === '/' ? 'index.html' : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

// ---- 1手すすめる（ブラウザの中で動く） ----
// 戻り値: 'done'（結果画面まで来た） / それ以外は今やったことの説明
function step(opt) {
  const vis = (el) => el && el.offsetParent !== null;
  const click = (el) => { el.click(); return true; };
  // 確認ダイアログは「はい」側を押す
  const ask = document.querySelector('#askconfirm [data-a="yes"]');
  if (ask) { ask.click(); return 'confirm'; }
  if (G.paused) { G.paused = false; render(); return 'unpause'; }
  if (G.logOpen || G.pileView || G.saveModal) { G.logOpen = false; G.pileView = false; G.saveModal = false; render(); return 'close modal'; }
  const s = G.screen;
  if (s === 'title') {
    if (opt.done) return 'done';
    G.chooseMode(opt.mode); return 'chooseMode';
  }
  if (s === 'char') {
    // 難易度は Save.data.diff（セットアップで指定）。キャラは指定のもの
    G.chooseChar(opt.char, true); return 'chooseChar';
  }
  if (s === 'turn') {
    // モーダル（イベント・持ち込み・入れかえ・お客さん選びなど）は最初の選択肢（イベント中は busy のまま待っている）
    const rare = document.querySelector('.modal [onclick^="G.pickRare("]');
    if (rare) return click(rare) && 'pickRare';
    // 持ち物がいっぱいのときはカバンから選べない（押しても「いっぱい」と出るだけ）ので、持っていかない側を押す
    if (G.bagChoice && G.items.length >= itemSlots(curLevel())) { G.pickBag(null); return 'pickBag(null)'; }
    const ev = [...document.querySelectorAll('.evbtn')].find(vis);
    if (ev) return click(ev) && 'evbtn:' + (ev.getAttribute('onclick') || '').slice(0, 30);
    if (G.busy) return 'busy';
    if (G.extraPick && G.hand.length && !G.hand.some(h => G.canPay(G.cardCost(CARDS[h.id])))) { G.skipPick(); return 'skipPick'; }
    // 必殺 → 使えるカード → ステージ終了
    const skill = document.querySelector('.skillcard:not(.used):not(.unplayable)');
    if (skill && opt.useSkill && Math.random() < 0.3) return click(skill) && 'skill';
    const cards = [...document.querySelectorAll('.hand .card')].filter(c => !c.classList.contains('unplayable') && !c.classList.contains('hppay'));
    if (cards.length && G.waiting().length) return click(cards[Math.floor(Math.random() * cards.length)]) && 'card';
    G.endTurn(); return 'endTurn';
  }
  if (s === 'reward') {
    const gift = document.querySelector('[onclick^="G.takeBossGift("]');
    if (gift) return click(gift) && 'bossGift';
    if (G.pendingItem) { const sk = document.querySelector('[onclick^="G.skipItem("]'); if (sk) return click(sk) && 'skipItem'; }
    const c = document.querySelector('.choices [onclick^="G.takeReward("]');
    if (c) return click(c) && 'takeReward';
    G.takeReward(null); return 'takeReward(null)';
  }
  if (s === 'rest') {
    if (G.pendingItem) { G.skipItem(); return 'skipItem'; }
    if (!G.restInfo.plan) { G.restPlan('focus'); return 'restPlan'; }
    const b = [...document.querySelectorAll('.restbtn[onclick^="G.restAction("]')].find(x => !x.disabled);
    if (b) return click(b) && 'restAction';
    return 'rest?';
  }
  if (s === 'result') {
    if (G.result.lrChoice && !G.result.lrPicked) { G.pickLR(G.result.lrChoice[0]); return 'pickLR'; }
    if (G.result.weekOver && MODES[G.mode].days === 1) return 'done';
    G.afterResult(); return 'afterResult';
  }
  if (s === 'shop') {
    const i = G.shop.items.findIndex(it => !it.sold && it.price <= G.money);
    if (i >= 0 && Math.random() < 0.5) { G.buy(i); return 'buy'; }
    G.nextDay(); return 'nextDay';
  }
  if (s === 'weekend') return 'done';
  return 'unknown screen ' + s;
}

// ---- 1回分の通しプレイ ----
async function playRun(page, url, opt) {
  const errors = [];
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  page.on('pageerror', e => errors.push('pageerror: ' + (e.stack || e.message)));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|play\(\) request|NotAllowedError|NotSupportedError/.test(m.text())) errors.push('console.error: ' + m.text()); });
  page.on('dialog', d => d.dismiss().catch(() => {}));

  // セーブを用意してから読み込む
  await page.goto(url + '/index.html?blank');
  await page.evaluate(({ save }) => { localStorage.clear(); if (save) localStorage.setItem(SAVE_KEY, JSON.stringify(save)); }, { save: opt.save });
  await page.goto(url + '/index.html');
  await page.waitForFunction(() => typeof G !== 'undefined' && document.querySelector('#app').children.length > 0);
  await page.evaluate((o) => {
    G.fast = true;                       // wait() を0msに
    Save.data.fxMode = 'off';            // 演出なし
    // 開発者モードは「深夜の固定」と「無敵（1週間を最後まで回すため）」だけ使う。ONの間はセーブに書かれない
    if (o.night !== undefined || o.god) { Dev.on = true; Dev.prob.night = o.night ? 'on' : 'off'; Dev.god = !!o.god; }
    try { Sound.play = () => {}; } catch (e) { /* */ }
  }, { night: opt.night, god: opt.god });

  let last = '', same = 0, steps = 0, screens = new Set();
  for (;;) {
    screens.add(await page.evaluate(() => G.screen));
    let r;
    try { r = await page.evaluate(step, opt); } catch (e) { errors.push('step: ' + e.message); break; }
    const scr = await page.evaluate(() => G.screen);
    screens.add(scr);
    if (r === 'done') break;
    const sig = r + '|' + scr + '|' + (await page.evaluate(() => [G.turnIdx, G.hand.length, G.waiting ? G.waiting().length : 0, G.player && G.player.mental].join(',')));
    same = sig === last ? same + 1 : 0; last = sig;
    if (same > 200) {
      const btns = await page.evaluate(() => [...document.querySelectorAll('button, [onclick]')].filter(b => b.offsetParent !== null).map(b => (b.getAttribute('onclick') || b.textContent).trim().slice(0, 40)).slice(0, 15).join(' / '));
      errors.push(`動かなくなった: ${sig}\n押せるもの: ${btns}`); break;
    }
    if (++steps > 6000) { errors.push('手数が多すぎる（無限ループ？）'); break; }
    if (r === 'busy') await page.waitForTimeout(20);
  }
  const info = await page.evaluate(() => ({ screen: G.screen, rank: G.result && G.result.rank, night: G.night, rate: G.result && G.result.rate, fainted: G.result && G.result.fainted, hp: G.player && G.player.hp, dev: Dev.on + '' + Dev.god, log: (G.fullLog || []).slice(-8).join(' / '), days: (G.history || []).length, weekDays: MODES.week.days }));
  if (opt.mode === 'week' && opt.god && info.days !== info.weekDays) errors.push(`1週間が${info.days}日で終わった（早退=${info.fainted} 体力${info.hp} dev=${info.dev} ${info.log}）`);
  if (!screens.has('result')) errors.push('結果画面まで行かなかった');
  return { errors, steps, screens: [...screens], info };
}

// ---- テストの組み合わせ ----
function buildCases(save) {
  const chars = save.chars;
  const cases = [];
  // 全キャラ × 単発（昼／深夜を交互）
  chars.forEach((c, i) => cases.push({ name: `単発 ${c}${i % 2 ? '（深夜）' : ''}`, mode: 'single', char: c, night: !!(i % 2), useSkill: true, save: save.full }));
  // 新しいセーブ（はじめて遊ぶ状態）で単発
  cases.push({ name: `単発 はじめてのセーブ ${save.firstChar}`, mode: 'single', char: save.firstChar, night: false, useSkill: true, save: null });
  // 1週間シフト（深夜あり）
  cases.push({ name: `1週間 ${chars[0]}（深夜・無敵で5日）`, mode: 'week', char: chars[0], night: true, god: true, useSkill: true, save: save.full });
  return cases;
}

(async () => {
  const srv = await serve();
  const url = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 860 } });

  // キャラ一覧と、全キャラ解放のセーブを作る
  await page.goto(url + '/index.html');
  await page.waitForFunction(() => typeof G !== 'undefined');
  const save = await page.evaluate(() => {
    localStorage.clear();
    const ids = Object.keys(CHARS);
    const first = ids.find(id => !CHARS[id].unlockLv) || ids[0];
    const full = JSON.parse(JSON.stringify(Save.data));
    full.xp = 1e7; full.tutorialDone = '2026-01-01'; full.plays = 10; full.diff = 'easy';
    return { chars: ids, firstChar: first, full };
  });

  let cases = buildCases(save);
  if (RUNS) cases = cases.slice(0, RUNS);
  let fail = 0;
  for (const c of cases) {
    const t0 = Date.now();
    const r = await playRun(page, url, c);
    const ok = r.errors.length === 0 && (r.info.screen === 'result' || r.info.screen === 'weekend' || r.info.screen === 'title');
    if (!ok) fail++;
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${c.name}  ${r.steps}手 ${((Date.now() - t0) / 1000).toFixed(1)}秒  → ${r.info.screen} ランク${r.info.rank || '-'}${c.mode === 'week' ? ` ${r.info.days}日` : ''}${r.info.night ? ' 🌙' : ''}`);
    r.errors.slice(0, 5).forEach(e => console.log('     ' + e.split('\n').slice(0, 4).join('\n     ')));
  }
  await browser.close();
  srv.close();
  console.log(fail ? `\n❌ ${fail} / ${cases.length} 件失敗` : `\n✅ ${cases.length} 件すべてJSエラー0件で完走`);
  process.exit(fail ? 1 : 0);
})();
