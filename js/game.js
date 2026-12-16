// ===== ユーティリティ =====
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const weighted = (pool) => {
  const entries = Object.entries(pool);
  let r = Math.random() * entries.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of entries) { if ((r -= w) < 0) return k; }
  return entries[0][0];
};
const wait = (ms) => new Promise(r => setTimeout(r, G.fast ? 0 : ms));
// 開発者モード（js/dev.js）が動いているか。ONの間はセーブに書かない
const devOn = () => typeof Dev !== 'undefined' && Dev.on;
// 開発者モードで確率を固定していればその値、していなければ def
const devFix = (key, def) => (devOn() && Dev.prob[key] !== undefined && Dev.prob[key] !== 'rand') ? Dev.probValue(key) : def;
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ===== セーブ（バイトレベル） =====
const SAVE_KEY = 'reji-mae-save-v1';
const Save = {
  data: { xp: 0, plays: 0, best: null, coins: 0, furn: [], bring: [], charms: [], charmSel: {} },
  load() {
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { /* 読めなければ初期値 */ }
  },
  // 古いセーブや欠けた項目を補う
  fix() {
    const d = this.data;
    if (typeof d.coins !== 'number') d.coins = 0;
    for (const k of ['furn', 'bring', 'charms']) if (!Array.isArray(d[k])) d[k] = [];
    if (!d.charmSel || typeof d.charmSel !== 'object') d.charmSel = {};
    if (!d.charXp || typeof d.charXp !== 'object') d.charXp = {};
    // キャラLvの必要経験値が2倍になったので、古いセーブの経験値も2倍にしてレベルをそのままにする
    if (!d.cxv) { for (const k of Object.keys(d.charXp)) d.charXp[k] *= 2; d.cxv = 2; }
    // 難易度の改名：前の Normal は Easy になった（新しい Normal はバイトLv5で解放）
    if (!d.dfv) { if (d.diff === 'normal' || !d.diff) d.diff = 'easy'; d.dfv = 1; }
    if (!d.hints || typeof d.hints !== 'object') d.hints = {};
    if (!d.zukan || typeof d.zukan !== 'object') d.zukan = {};
    for (const k of ['cust', 'card', 'item']) if (!d.zukan[k] || typeof d.zukan[k] !== 'object') d.zukan[k] = {};
    // 成績（実績・成績ページ用）
    if (!d.rec || typeof d.rec !== 'object') d.rec = {};
    const r = d.rec;
    for (const k of ['shifts', 'served', 'claims', 'nights', 'weeks', 'dailyClears', 'faints']) if (typeof r[k] !== 'number') r[k] = 0;
    for (const k of ['cust', 'boss', 'chars']) if (!r[k] || typeof r[k] !== 'object') r[k] = {};
    if (!d.ach || typeof d.ach !== 'object') d.ach = {};
    // カバン（ガチャのアイテム在庫）と天井カウント
    if (!d.bag || typeof d.bag !== 'object') d.bag = {};
    if (typeof d.gachaPity !== 'number') d.gachaPity = 0;
    return d;
  },
  store() {
    if (devOn()) return;   // 開発者モード中は本編のセーブに書かない
    this.data.savedAt = Date.now();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) { /* 保存できない環境 */ }
    if (typeof CloudSave !== 'undefined') CloudSave.queue('save', JSON.stringify(this.data));
  },
};
Save.load();
Save.fix();
// ===== セーブコード（データの引っ越し・バックアップ用） =====
const SaveCode = {
  make() {
    const json = JSON.stringify(Save.data);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return 'SEKKYAKU1-' + btoa(bin);
  },
  read(code) {
    const t = String(code || '').trim().replace(/\s+/g, '');
    if (!t.startsWith('SEKKYAKU1-')) return null;
    try {
      const bin = atob(t.slice(10));
      const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
      const d = JSON.parse(new TextDecoder().decode(bytes));
      if (!d || typeof d !== 'object' || typeof d.xp !== 'number') return null;
      return d;
    } catch (e) { return null; }
  },
  async copy() {
    const ta = document.getElementById('savecode-out');
    if (!ta) return;
    try { await navigator.clipboard.writeText(ta.value); toast('📋 コピーしたよ'); }
    catch (e) { ta.focus(); ta.select(); toast('選択したので長押しでコピーしてね'); }
  },
  load() {
    const ta = document.getElementById('savecode-in');
    // 開発者モードの合言葉なら ON/OFF（通常のセーブコードとは別）
    if (typeof DEV_CODE !== 'undefined' && ta && ta.value.trim() === DEV_CODE) { ta.value = ''; G.saveModal = false; Dev.toggle(); return; }
    const d = this.read(ta && ta.value);
    if (!d) { toast('⚠️ セーブコードが読めなかった…'); return; }
    Save.data = { xp: 0, plays: 0, best: null, coins: 0, furn: [], bring: [], charms: [], charmSel: {}, ...d };
    Save.fix();
    Save.store();
    G.saveModal = false;
    toast(`✅ 読みこんだ！バイトLv${curLevel()}・${(Save.data.coins || 0).toLocaleString()}円`);
    render();
  },
  // まっさらなデータに戻す（演出・音の設定だけ残す）
  reset() {
    const keep = { fxMode: Save.data.fxMode };
    Save.data = { xp: 0, plays: 0, best: null, coins: 0, furn: [], bring: [], charms: [], charmSel: {}, ...keep };
    Save.fix();
    Save.store();
    Run.clear();
    G.resetConfirm = false;
    G.saveModal = false;
    G.screen = 'title';
    toast('🧹 データを最初からにした！');
    render();
  },
  modal() {
    if (!G.saveModal) return '';
    return `<div class="modal savemodal" onclick="if (event.target === this) { G.saveModal = false; render(); }"><div class="modal-in savebox">
      <h3>💾 セーブコード</h3>
      <p class="hint">このページはブラウザによってはデータが消えちゃうことがあるよ。<br>やめる前にコードをコピーしてメモに貼っておけば、次に開いたとき「読みこむ」で続きから遊べる。</p>
      <b>いまのデータ（バイトLv${curLevel()}・${(Save.data.coins || 0).toLocaleString()}円）</b>
      <textarea id="savecode-out" readonly rows="3" onclick="this.select()">${this.make()}</textarea>
      <button class="btn" onclick="SaveCode.copy()">📋 コピー</button>
      <hr>
      <b>コードを読みこむ</b>
      <textarea id="savecode-in" rows="3" placeholder="ここにセーブコードを貼りつけ"></textarea>
      <button class="btn" onclick="SaveCode.load()">📥 読みこむ（いまのデータは上書き）</button>
      <hr>
      <b>データを最初からにする</b>
      ${G.resetConfirm ? `<p class="hint">⚠️ バイトLv・所持金・家具・カバン・図鑑・実績・続きのデータが全部消えて、はじめからになるよ。元に戻せないので、残したいなら先に上の「コピー」でコードを取っておいてね</p>
      <button class="btn danger" onclick="SaveCode.reset()">本当に最初からにする</button><button class="btn ghost" onclick="G.resetConfirm = false; render()">やめる</button>`
      : '<button class="btn ghost" onclick="G.resetConfirm = true; render()">🧹 データを最初からにする…</button>'}
      <button class="btn ghost" onclick="G.saveModal = false; G.resetConfirm = false; render()">とじる</button>
    </div></div>`;
  },
};
// 家具の効果をまとめる
function furnFx(charId) {
  Save.fix();
  const out = { maxHp: 0, maxMental: 0, skillCost: 0, firstPlus: 0, restHp: 0, cautionPlus: 0, regen: 0, redraw: 0, toiletCd: 0, crit: 0, dojiDown: 0, learnMax: 0 };
  // みんなの小物は全員に効く
  for (const [id, f] of Object.entries(SHARED_FURN)) {
    if (!Save.data.furn.includes(id)) continue;
    for (const [k, v] of Object.entries(f.fx)) out[k] += v;
  }
  const room = FURNITURE[charId];
  if (!room) return out;
  for (const [id, f] of Object.entries(room.items)) {
    if (!Save.data.furn.includes(id)) continue;
    for (const [k, v] of Object.entries(f.fx)) out[k] += v;
  }
  return out;
}
const bringUnlocked = () => { Save.fix(); return [...BRING_START, ...Save.data.bring.filter(id => BRING[id])]; };
function findFurn(id) {
  for (const [cid, room] of Object.entries(FURNITURE)) if (room.items[id]) return { charId: cid, ...room.items[id] };
  if (SHARED_FURN[id]) return { charId: null, ...SHARED_FURN[id] };
  return null;
}
// タイトルのお店で買う（お金は永続の所持金）
function buyFurn(id) {
  const f = findFurn(id);
  if (!f || Save.data.furn.includes(id)) return;
  if (curLevel() < (f.lv || FURN_LV[id] || 1)) return;
  if (Save.data.coins < f.price) { toast('お金が足りない…'); return; }
  Save.data.coins -= f.price;
  Save.data.furn.push(id);
  Save.store();
  Sound.play('buy');
  const room = FURNITURE[f.charId];
  if (room && Object.keys(room.items).every(k => Save.data.furn.includes(k))) FX.banner('🎉 部屋完成！', `${CHARS[f.charId].name}の部屋がそろった`);
  render();
}
function buyBring(id) {
  if (bringUnlocked().includes(id) || !BRING_PRICE[id]) return;
  if (curLevel() < (BRING_LV[id] || 1)) return;
  if (Save.data.coins < BRING_PRICE[id]) { toast('お金が足りない…'); return; }
  Save.data.coins -= BRING_PRICE[id];
  Save.data.bring.push(id);
  Save.store();
  Sound.play('buy');
  render();
}
// いま付けている店員アイテム
function charmDef(charId) {
  Save.fix();
  if (devOn() && Dev.charm[charId]) { const any = [CHARS[charId].charm, ...(CHARM_ALT[charId] || [])].find(c => c.id === Dev.charm[charId]); if (any) return any; }
  const sel = Save.data.charmSel[charId];
  const alt = (CHARM_ALT[charId] || []).find(c => c.id === sel && Save.data.charms.includes(c.id));
  return alt || CHARS[charId].charm;
}
// 店員アイテムの体力・メンタル（出勤時に足される分）
const CHARM_STAT = { enedori: { hp: -1 }, shodaiapron: { hp: 2 }, cardigan: { hp: 2 }, tsue: { hp: 2 }, tegami: { mental: 4 } };
const charmStat = (charId) => ({ hp: 0, mental: 0, ...(CHARM_STAT[charmDef(charId).id] || {}) });
// 買ったのに付けていない店員アイテム（いま付けているのが最初のもので、別版を持っている）
const unequippedCharms = (charId) => charmDef(charId).id === CHARS[charId].charm.id ? (CHARM_ALT[charId] || []).filter(c => Save.data.charms.includes(c.id)) : [];
function buyCharm(id) {
  const all = Object.values(CHARM_ALT).flat();
  const c = all.find(x => x.id === id);
  if (!c || Save.data.charms.includes(id)) return;
  if (curLevel() < c.lv) return;
  if (Save.data.coins < c.price) { toast('お金が足りない…'); return; }
  Save.data.coins -= c.price;
  Save.data.charms.push(id);
  // 買ったらそのまま装備（部屋で付け替えできる）
  const owner = Object.keys(CHARM_ALT).find(k => CHARM_ALT[k].some(x => x.id === id));
  if (owner) Save.data.charmSel[owner] = id;
  Save.store();
  Sound.play('buy');
  toast(`${c.icon}${c.name}を${owner ? CHARS[owner].name + 'に' : ''}装備したよ（部屋で付け替えできる）`);
  render();
}
function equipCharm(charId, id) {
  Save.data.charmSel[charId] = id;
  Save.store();
  Sound.play('tap');
  render();
}
// ===== 🎒 カバン（全キャラ共通のアイテム在庫）と 🎰 ガチャ =====
const Bag = {
  count(id) { return (Save.data.bag && Save.data.bag[id]) || 0; },
  rarityCount(r) { return GACHA.pool[r].reduce((a, id) => a + this.count(id), 0); },
  total() { return RARITIES.reduce((a, r) => a + this.rarityCount(r), 0); },
  full(r) { return this.rarityCount(r) >= GACHA.cap[r]; },
  add(id) { Save.data.bag[id] = this.count(id) + 1; if (Save.data.zukan && Save.data.zukan.item) Save.data.zukan.item[id] = 1; },
  take(id) {
    if (!this.count(id)) return false;
    Save.data.bag[id]--;
    if (!Save.data.bag[id]) delete Save.data.bag[id];
    return true;
  },
  sell(id) {
    const r = itemRarity(id);
    if (r === 'LR') return;   // LRは売れない
    // SR以上はワンタップで売れないように確認を挟む（Rは今まで通りワンタップ）
    if ((r === 'SR' || r === 'SSR') && !this._sellOk) {
      askConfirm('アイテムを売りますか？', `「${ITEMS[id].name}」（${r}）を売ります。取り消しはできません。`, '売る', () => { this._sellOk = true; this.sell(id); this._sellOk = false; });
      return;
    }
    if (!this.take(id)) return;
    const v = GACHA.sell[r];
    Save.data.coins += v;
    G.sellAllConfirm = false;
    Save.store();
    Sound.play('buy');
    toast(`${ITEMS[id].icon}${ITEMS[id].name}を売った（+${v.toLocaleString()}円）`);
    render();
  },
  // Rをまとめて売る（1回目のタップで確認、2回目で売る）
  sellAllR() {
    const n = this.rarityCount('R');
    if (!n) return;
    if (!G.sellAllConfirm) { G.sellAllConfirm = true; render(); return; }
    GACHA.pool.R.forEach(id => { delete Save.data.bag[id]; });
    const v = n * GACHA.sell.R;
    Save.data.coins += v;
    G.sellAllConfirm = false;
    Save.store();
    Sound.play('buy');
    toast(`Rを${n}個まとめて売った（+${v.toLocaleString()}円）`);
    render();
  },
};
const Gacha = {
  left() { return Math.max(1, GACHA.pity - (Save.data.gachaPity || 0)); },
  roll(quiet = false) {
    Save.fix();
    if (G.gachaOver) return;
    if (Save.data.coins < GACHA.price) { toast('お金が足りない…'); return; }
    if (!quiet) G.gachaMulti = null;
    Save.data.coins -= GACHA.price;
    Save.data.gachaPity = (Save.data.gachaPity || 0) + 1;
    let r;
    if (Save.data.gachaPity >= GACHA.pity) r = 'SSR';   // 天井
    else { const x = Math.random(); r = x < GACHA.rates.SSR ? 'SSR' : x < GACHA.rates.SSR + GACHA.rates.SR ? 'SR' : 'R'; }
    r = devFix('gacha', r);
    if (r === 'SSR') Save.data.gachaPity = 0;
    const id = pick(GACHA.pool[r]);
    G.gachaLast = { id, r };
    if (Bag.full(r)) G.gachaOver = id;   // あふれた：売るか入れかえるか選ぶ
    else Bag.add(id);
    Save.store();
    Sound.play(r === 'R' ? 'buy' : 'heal');
    if (!quiet && !G.fast) FX.gacha(r, ITEMS[id].icon, ITEMS[id].name);
    if (!quiet) render();
  },
  // 10連：あふれたらそこで止めて、売るか入れかえるかを選ぶ
  roll10() {
    if (G.gachaOver) return;
    if (Save.data.coins < GACHA.price * 10) { toast('お金が足りない…'); return; }
    const got = [];
    for (let i = 0; i < 10; i++) {
      this.roll(true);
      got.push({ ...G.gachaLast });
      if (G.gachaOver) { if (i < 9) got.stopped = `カバンがいっぱいなので${i + 1}回で止めたよ（残りのお金は使ってない）`; break; }
    }
    G.gachaMulti = got;
    if (!G.fast && got.length) FX.gacha10(got);
    render();
  },
  // あふれたアイテムをそのまま売る
  sellNew() {
    const id = G.gachaOver;
    if (!id) return;
    const v = GACHA.sell[itemRarity(id)];
    Save.data.coins += v;
    G.gachaOver = null;
    Save.store();
    toast(`${ITEMS[id].icon}${ITEMS[id].name}をその場で売った（+${v.toLocaleString()}円）`);
    render();
  },
  // カバンの同じレア度のアイテムを1個売って、あふれたアイテムを入れる
  swap(oldId) {
    const id = G.gachaOver;
    if (!id || itemRarity(oldId) !== itemRarity(id) || !Bag.take(oldId)) return;
    const v = GACHA.sell[itemRarity(oldId)];
    Save.data.coins += v;
    Bag.add(id);
    G.gachaOver = null;
    Save.store();
    toast(`${ITEMS[oldId].icon}${ITEMS[oldId].name}を売って（+${v.toLocaleString()}円）、${ITEMS[id].icon}${ITEMS[id].name}をカバンに入れた`);
    render();
  },
};
// バイトレベルで加入するキャラ
const charLocked = (c) => !!c.unlockLv && curLevel() < c.unlockLv;
// キャラを加入レベル順に並べる
const charsInOrder = () => Object.entries(CHARS).sort((a, b) => (a[1].unlockLv || 0) - (b[1].unlockLv || 0));
const futureSlots = (cls) => FUTURE_CHARS.map(lv => cls === 'tab'
  ? `<button class="rtab lockedtab" disabled>🔒 Lv${lv}</button>`
  : `<div class="char locked"><div class="chead"><span class="cemoji">🔒</span><div><div class="cname2">？？？</div><div class="crole">近日加入予定</div><div class="cstat">バイトレベル${lv}で加入</div></div></div></div>`).join('');
function levelOf(xp) {
  let lv = 1;
  LEVEL_XP.forEach((need, i) => { if (xp >= need) lv = i + 1; });
  return lv;
}
const curLevel = () => levelOf(Save.data.xp);
// キャラごとのレベル
const charXp = (id) => { Save.fix(); return Save.data.charXp[id] || 0; };
const charLevelOf = (xp) => { let lv = 1; CHAR_LV_XP.forEach((need, i) => { if (xp >= need) lv = i + 1; }); return lv; };
// キャラLvはバイトLvの上限までしか使えない（経験値はためておけるので、上限が開いたらすぐ反映）
const charLv = (id) => Math.min(charLevelOf(charXp(id)), charLvCap(curLevel()));
// 出勤時に選んでいる難易度（解放されていなければ Easy）
const selDiff = () => { const d = diffById(Save.data.diff); return curLevel() >= d.lv ? d : DIFFS[0]; };
// いま使う必殺（キャラLv10で覚醒版）
const skillIdOf = (id) => (charLv(id) >= 10 && SKILL_AWAKE[id]) ? SKILL_AWAKE[id] : CHARS[id].skillCard;
const RANK_ORDER = ['Z', 'S5', 'S4', 'SSS', 'SS', 'S', 'A', 'B', 'C', 'D'];
const BASE_RANKS = ['S', 'A', 'B', 'C', 'D'];

let uid = 0;
const makeCard = (id) => ({ uid: ++uid, id });

// ===== ゲーム本体 =====
const G = {
  screen: 'title',
  charId: null,
  player: null,   // { hp, maxHp, mental, maxMental, guard, powers }
  deck: [],       // シフト全体のデッキ
  turnIdx: 0,     // curShift() の何番目か
  queue: [],      // レジに並んでいるお客さん
  target: null,
  drawPile: [], hand: [], discard: [], exhausted: [], benched: [],
  playedThisTurn: 0,
  stats: { served: 0, came: 0 },
  busy: false,
  log: [],
  reward: null,

  // ---------- モード・キャラ選択 ----------
  chooseMode(mode) { this.mode = mode; this.daily = null; this.diffId = selDiff().id; this.screen = 'char'; render(); },
  // 結果画面から、同じ店員でもう一回（単発シフト）
  againSame() { const id = this.charId; this.mode = 'single'; this.daily = null; this.diffId = selDiff().id; this.logOpen = false; this.chooseChar(id); },
  // ---------- 📅 今日のお題 ----------
  dailyRule() { return this.daily ? DAILY.rules.find(r => r.id === this.daily.rule) : null; },
  startDaily() {
    const d = dailySpec();
    this.mode = 'single';
    this.daily = d;
    this.diffId = 'easy';
    this.chooseChar(d.char);
  },
  toTitle() { this.screen = 'title'; render(); },

  chooseChar(id, force = false) {
    const c = CHARS[id];
    if (charLocked(c)) return;
    // シフト途中のセーブがあるときは、消える前に確認する
    if (!force && !devOn() && !this.tutorial && Run.peek()) {
      askConfirm('前のシフトの続きが消えます', `いま「▶ 続きから」で再開できるシフト（${Run.label()}）があります。新しいシフトを始めると、その続きは消えます。よいですか？`, '消して始める', () => { Run.clear(); this.chooseChar(id, true); });
      return;
    }
    this.charId = id;
    this.deck = c.deck.map(makeCard);
    // 単発シフト：前回ボス撃退でもらったレアカードを最初から持ち込む（専用カードはそのキャラのときだけ）
    this.stockUsed = null;
    const sk = Save.data.bossStock;
    if (MODES[this.mode].days === 1 && sk && CARDS[sk] && (!CARDS[sk].char || CARDS[sk].char === id)) {
      this.deck.push(makeCard(sk));
      this.stockUsed = sk;
      Save.data.bossStock = null;
      Save.store();
    }
    this.items = [];
    this.day = 0;
    this.money = 0;
    this.history = [];
    this.startShift();
  },

  // ---------- シフト開始（1日） ----------
  startShift() {
    const c = CHARS[this.charId];
    const cb = charLvBonus(charLv(this.charId));
    this.player = { hp: c.hp + cb.hp, maxHp: c.hp + cb.hp, mental: c.mental + cb.mental, maxMental: c.mental + cb.mental, guard: 0, shield: 0, nextBonus: 0, powers: {} };
    // 持ち込みアイテムをランダムで1つ
    const ff = furnFx(this.charId);
    this.ff = ff;
    const cs = charmStat(this.charId);
    this.player.maxHp += ff.maxHp + cs.hp; this.player.hp = this.player.maxHp;
    this.player.maxMental += ff.maxMental + cs.mental; this.player.mental = this.player.maxMental;
    this.bring = devOn() && Dev.bring ? (Dev.bring === 'none' ? null : Dev.bring) : pick(bringUnlocked());
    this.bringUsed = false;
    this.oshiUsed = false;
    this.shiftEnded = false;
    const dr = this.dailyRule();
    if (dr && dr.noBring) this.bring = null;
    if (dr && dr.hpMinus) { this.player.maxHp = Math.max(1, this.player.maxHp - dr.hpMinus); this.player.hp = this.player.maxHp; }
    this.pendingItem = null;
    this.pickLeft = 0; this.pendingPick = 0; this.doubleNext = 0; this.gumNext = 0; this.extraPick = false; this.studyPick = false;
    // カーナくん：覚えたボーナス
    this.learned = { good: 0, normal: 0, claim: 0 };
    if (charmDef(this.charId).id === 'tangocho') this.learned[pick(['good', 'normal', 'claim'])] = 1;
    // 横山：指サック。好きなレアをデッキに入れる
    this.rareChoice = null;
    if (charmDef(this.charId).id === 'yubisakku') {
      const pool = this.cardPool('rare');
      if (pool.length) this.rareChoice = pool;
    }
    this.chiefCount = 0;
    // Lv25からは持ち込みアイテムを2つから選べる
    this.bringChoice = null;
    if (this.bring && curLevel() >= PERK_LV.bringChoice && bringUnlocked().length > 1 && !(devOn() && Dev.bring)) {
      this.bringChoice = shuffle(bringUnlocked()).slice(0, 2);
      this.bring = this.bringChoice[0];
    }
    if (this.bring === 'cream') { this.player.maxMental += BRING_CREAM_MENTAL; this.player.mental = this.player.maxMental; }
    // カバンからアイテムを1個持っていける（使ったら在庫-1、使わなければカバンに戻る。ただしSSR/LRは下記ルール）
    this.bagItem = null; this.bagUsed = false;
    this.bagCommit = false; this.bagCommitDone = false; this.bagConfirm = null; this._bagBackup = null;
    this.bagChoice = (Bag.total() > 0 || devOn()) && !(dr && dr.noBring) && !this.tutorial;
    // キャラ詳細で先に選んであれば、そのまま持っていく（在庫がなければ出勤してから選ぶ）
    if (this.bagChoice && this.bagPre === 'none') this.bagChoice = false;
    else if (this.bagChoice && this.bagPre && this.bagPre !== 'ask' && this.applyBag(this.bagPre)) this.bagChoice = false;
    this.drawPile = shuffle(this.deck.map(x => ({ ...x })));
    this.hand = []; this.discard = []; this.exhausted = []; this.benched = [];
    this.stats = { served: 0, came: 0, claimers: 0, boss: false, bonus: 0, hpLost: 0, byCust: {}, claimServed: 0, stg: {} };
    this.eventsSeen = [];
    this.stall = 0;
    this.restBonus = 0;
    this.planClaim = false; this.planStamina = false; this.planFocus = false;   // 休憩の作戦（シフト中）
    // 今日の最終ボス（バイトレベルで候補が増える）
    this.bossIdx = FINAL_BOSSES.indexOf(pick(FINAL_BOSSES.filter(b => b.lv <= this.diff().bossLv)));
    // 難易度でステージの並びと、各ステージの人数を決める（総人数に合わせて後半から足す）
    this.layout = this.diff().death ? SHIFT_DEATH : SHIFT;
    this.counts = this.stageCounts();
    // たまに深夜シフト
    this.night = devFix('night', (dr && dr.night) || Math.random() < NIGHT.chance);
    if (this.night && this.bring === 'neckwarmer') { this.player.maxHp += 2; this.player.hp = this.player.maxHp; }
    FX.banner(this.night ? `${this.dayLabel()}（深夜）` : this.dayLabel(), this.night ? '深夜シフト！ 客は少ないけどクセが強い…' : this.bagChoice ? 'シフトスタート！ 今日の持ち込みを選ぼう' : this.bringChoice ? 'シフトスタート！ 持ち込みアイテムを選ぼう' : this.bring ? `シフトスタート！ 持ち込み：${BRING[this.bring].icon}${BRING[this.bring].name}` : (dr ? `📅 今日のお題：${dr.name}` : 'シフトスタート！'));
    this.turnIdx = 0;
    this.lastToilet = -99;
    this.log = [];
    this.fullLog = [];
    this.startTurn();
  },
  dayLabel() {
    const base = MODES[this.mode].days > 1 ? `${DAY_NAMES[this.day]}曜日` : '単発シフト';
    return this.night ? `🌙${base}` : base;
  },
  // ステージが進むごとの手間の倍率（前半は緩やか、休憩を挟むと一段上がる。ボスの手間にはかけない）
  stageScale() {
    const lay = this.layout || SHIFT;
    const rests = lay.slice(0, this.turnIdx).filter(x => x.rest).length;
    return 1 + 0.03 * this.turnIdx + 0.10 * rests;
  },
  // 今のバイトレベルで出るカード
  cardPool(rarity) {
    const lv = curLevel();
    return Object.keys(CARDS).filter(k => {
      const d = CARDS[k];
      // レアカードと unique カードは同じものを1枚までしか持てない（持っているものは出てこない）
      if ((rarity === 'rare' || d.unique) && this.deck.some(c => c.id === k)) return false;
      // 田原さん：ほかの店員の専用カード（レア以外）も出る
      const other = CHARS[this.charId] && CHARS[this.charId].helper && rarity !== 'rare' && d.char && !['fukushu'].includes(k);
      return d.rarity === rarity && (!d.char || d.char === this.charId || other) && (d.lv || 1) <= lv;
    });
  },

  // ---------- ステージ ----------
  startTurn() {
    this.folded = [];
    this.stageOver = false;
    const t = curShift()[this.turnIdx];
    if (t.rest) { this.enterRest(); return; }
    const p = this.player;
    p.guard = 0;
    if (t.boss && this.bring === 'kenshu') { p.guard += 5; this.addLog('🔰 研修バッジ：ボス戦の心がまえ（ガード+5）'); }
    if (p.powers.guardTurn) p.guard += p.powers.guardTurn;
    if (this.planStamina) { p.mental = Math.min(p.maxMental, p.mental + 3); this.addLog('💪 気合チャージ：メンタル+3'); }
    this.firstServeDone = false;
    this.turnBonus = 0;
    if (this.planFocus) this.turnBonus += 2;   // 休憩の作戦「段取りばっちり」
    this.challenge = null;
    this.event = null;
    p.shield = 0;
    if (this.charm() === 'shushu') p.guard += 1;
    if (this.charm() === 'cap') p.shield += 1;
    if (p.shield) Hint.show('shield');
    p.nextBonus = 0;
    this.skillUsed = false;
    this.turnCostUp = 0;
    this.nextCostUp = 0;
    this.blackout = false;
    this.stallActive = (this.stall || 0) > 0;
    if (this.stallActive) this.stall--;
    this.cautionUsed = false;
    this.charmUsed = false;
    this.playedThisTurn = 0;
    // お客さんがレジに並ぶ
    const ids = [];
    const df = this.diff();
    const pool = {};
    for (const [id, w] of Object.entries(t.pool)) {
      if ((CUSTOMERS[id].lv || 1) > curLevel()) continue;   // まだ来ないお客さん
      pool[id] = CUSTOMERS[id].kind === 'claim' ? w * df.claim * (1 + WEEK_HARD.claimPerDay * (this.day || 0)) : w;
      // 深夜シフト：クセの強いお客さんばかり
      if (this.night) pool[id] *= id === 'yopparai' ? NIGHT.yopparai : (NIGHT.weight[CUSTOMERS[id].kind] || 1);
    }
    const count = Math.max(3, (this.counts ? this.counts[this.turnIdx] : t.count) - (this.night && !t.boss ? NIGHT.countMinus : 0));
    // 人数で数える（中学生集団は3人ぶん）
    for (let people = 0; people < count;) { const id = weighted(pool); ids.push(id); people += CUSTOMERS[id].group || 1; }
    // バイトLv5〜：後半の道中はクレーマー系が必ず混ざる（ふつうのお客さんと入れかえ）
    if (!t.boss) {
      const claimPool = {};
      for (const [id, w] of Object.entries(t.pool)) if (CUSTOMERS[id].kind === 'claim') claimPool[id] = w;
      let need = (df.midClaim[this.turnIdx] || 0) - ids.filter(id => CUSTOMERS[id].kind === 'claim').length;
      for (let i = ids.length - 1; i >= 0 && need > 0 && Object.keys(claimPool).length; i--) {
        if (CUSTOMERS[ids[i]].kind === 'claim') continue;
        ids[i] = weighted(claimPool); need--;
      }
    }
    // 開発者モード・研修：並べるお客さんを指定
    const forced = this.tutorial ? this.tutorial.queue : (devOn() && Dev.queue.length ? Dev.queue : null);
    if (forced) { ids.length = 0; ids.push(...forced); }
    // 部活帰りの中学生集団は3人で並ぶ
    const grouped = [];
    ids.forEach(id => { const n = CUSTOMERS[id].group || 1; for (let i = 0; i < n; i++) grouped.push(id); });
    ids.length = 0; ids.push(...grouped);
    const midBoss = !t.boss && this.midStages().includes(this.turnIdx);
    const fb = this.finalBossDef();
    if (t.boss) ids.push(...fb.ids);
    if (midBoss) ids.push(fb.mid);
    // Lv20〜：ふつうのステージに、たまに通りすがりの伝説のクレーマーがまぎれる
    if (!t.boss && this.turnIdx > 0 && devFix('stray', df.stray && Math.random() < STRAY_BOSS.chance)) ids.push('bossStray');
    const scale = (DAY_NEED_SCALE[this.day] || 1) * NEED_SCALE * df.need * this.stageScale();
    const bossN = fb.ids.length;
    this.queue = ids.map((id, i) => {
      // 最後のボスの手間は難易度で決まる（軍団は人数で割る）
      const need = t.boss && fb.ids.includes(id) ? Math.round(df.bossNeed * (DAY_NEED_SCALE[this.day] || 1) * (this.isFriday() ? WEEK_HARD.fridayBoss : 1) / bossN) : Math.max(df.minNeed || 1, Math.round(CUSTOMERS[id].need * scale));   // Hard以上は軽い客も最低手間を底上げ
      return { key: i, id, need, rest: need, done: false, pat: this.patFor(id) };
    });
    // 集団は並び順に3人ずつ同じグループ
    { let gi = 0, n = 0; this.queue.forEach(c => { const g = CUSTOMERS[c.id].group; if (!g) return; c.grp = `${this.turnIdx}-${gi}`; if (++n % g === 0) gi++; }); }
    // 割り込み客は最初は並んでいない。カードを1〜3枚使ったころに、急に先頭へ割り込んでくる
    this.pendingCuts = [];
    this.queue = this.queue.filter(c => {
      if (!CUSTOMERS[c.id].cut) return true;
      this.pendingCuts.push({ c, at: rand(1, 3) });
      return false;
    });
    this.queue.forEach((c, i) => { c.key = i; });
    // 割り込み客の画面用の番号は、列の人と重ならないようにしておく
    this.pendingCuts.forEach((x, i) => { x.c.key = this.queue.length + i; });
    // 同じタイプが何人いても見分けられるように ①②… を付ける
    { const cnt = {}; [...this.queue, ...this.pendingCuts.map(x => x.c)].forEach(c => { cnt[c.id] = (cnt[c.id] || 0) + 1; c.no = cnt[c.id]; }); }
    // 伝説のクレーマーは来るたびに行動が変わる
    this.queue.forEach(c => { const def = CUSTOMERS[c.id]; if (def.moods) c.mood = pick(def.moods); });
    // ボスの特殊能力（帰ってきた伝説のクレーマーはランダム）
    this.queue.forEach(c => {
      const a = CUSTOMERS[c.id].abil;
      if (!a) return;
      c.abil = a === 'random2' ? shuffle(Object.keys(BOSS_ABIL)).slice(0, 2) : a === 'random1' ? shuffle(Object.keys(BOSS_ABIL)).slice(0, 1) : a.slice();
    });
    // 来店人数：先に並んだ人数を数える（取り巻きは addCustomer で1人ずつ数える＝二重に数えない）
    this.addCame(this.queue.length);
    this.queue.filter(c => c.abil && c.abil.includes('escort')).forEach(() => { for (let i = 0; i < 2; i++) this.addCustomer('torimaki'); });
    this.enterAnim = true;
    Sound.play('turn');
    FX.banner(`ステージ ${this.turnIdx + 1}`, t.boss ? `${fb.name}が来店…！` : midBoss ? `${fb.name}が下見に来た…！` : `お客さんが ${this.queue.length}人 並んだ`);
    this.target = null;
    this.log = [];
    // シフトの最初に、キャラLvで増えたセリフを1つ
    if (this.turnIdx === 0 && this.stockUsed && this.day === 0) this.addLog(`🎁 前回のごほうび「${CARDS[this.stockUsed].name}」を持ち込んだ！`);
    if (this.turnIdx === 0 && CHAR_LINES[this.charId]) this.addLog(`${CHARS[this.charId].name}「${pick(CHAR_LINES[this.charId].slice(0, charLv(this.charId)))}」`);
    if (this.pendingCuts.length) Hint.show('cut');
    if (this.stallActive) this.addLog('🧔 買い忘れおっちゃんがまだ戻らない…最初の接客カードは空振り');
    // 来ただけでメンタルが削られるお客さん（BBQに向かう集団）
    this.queue.forEach(c => this.arriveEffect(c));
    // ご近所手帳（近川さん）：ステージ開始時、先頭のお客さんに世間話+2
    if (this.charm() === 'gokinjo' && this.front(1)[0]) this.gossip(this.front(1)[0], 2);
    this.extraOffer = (this.player.powers.offer || 0) + (this.turnIdx === 0 && this.charm() === 'helpmemo' ? 1 : 0) + (this.planFocus ? 1 : 0);
    if (this.planFocus) { this.planFocus = false; this.addLog('🚀 段取りばっちり：このステージは接客+2・選択肢+1枚！'); }
    this.dealOffer();
    this.busy = false;
    this.screen = 'turn';
    // 接客イベント
    const evIds = Object.keys(EVENTS).filter(k => !EVENTS[k].bossOnly && !this.eventsSeen.includes(k));
    let evId = null;
    if (t.boss || midBoss) evId = 'bossChoice';
    else if (this.turnIdx > 0 && evIds.length && this.eventsSeen.length < EVENT_MAX_PER_SHIFT && devFix('event', Math.random() < EVENT_CHANCE) && !this.tutorial) {
      evId = pick(evIds);
      this.eventsSeen.push(evId);
    }
    if (evId) {
      const id = evId;
      this.event = id;
      this.busy = true;
      if (!this.fast) {
        // ステージ開始バナーのあとにイベント画面を出す
        this.eventHidden = true;
        render();
        FX.hold(950).then(() => { this.eventHidden = false; Sound.play('turn'); render(); });
        return;
      }
    }
    render();
  },

  // 選択肢（手札）を OFFER_SIZE 枚になるまで山札から出す
  dealOffer() {
    if (this.playedThisTurn > 0) Hint.show('refill');
    const size = OFFER_SIZE + (this.extraOffer || 0);
    this.extraOffer = 0;
    this.draw(Math.max(0, size - this.hand.length));
  },
  // 次の選択肢を増やす（カード効果）
  moreOptions(n) { this.extraOffer = (this.extraOffer || 0) + n; Hint.show('more'); },
  // 今の選択肢を全部捨てて引き直す（アイテム）
  // 引き直し：お客さん1人につき1回、コストなしで今の3択を入れ替える
  redrawMax() { return 1 + ((this.ff && this.ff.redraw) || 0) + (curLevel() >= PERK_LV.redraw2 ? 1 : 0) + (this.bring === 'sneaker' ? 1 : 0); },
  canRedraw() {
    const c = this.front(1)[0];
    return !!c && (c.redrawn || 0) < this.redrawMax() && this.hand.length > 0 && !this.busy;
  },
  redraw() {
    if (!this.canRedraw()) return;
    const c = this.front(1)[0];
    c.redrawn = (c.redrawn || 0) + 1;
    Sound.play('shuffle');
    this.rerollOffer();
    render();
  },
  rerollOffer() {
    this.discard.push(...this.hand);
    this.hand = [];
    this.dealOffer();
  },

  draw(n) {
    for (let i = 0; i < n; i++) {
      if (this.drawPile.length === 0) {
        if (this.discard.length === 0) break;
        this.drawPile = shuffle(this.discard);
        this.discard = [];
        FX.shuffle();
      }
      const c = this.drawPile.pop();
      this.justDrawn.add(c.uid);
      this.hand.push(c);
    }
    if (n > 0) Sound.play('draw');
  },
  justDrawn: new Set(),

  waiting() { return this.queue.filter(c => !c.done); },
  front(n) { return this.waiting().slice(0, n); },
  // 接客カードはいつも列の先頭のお客さんに効く
  currentTarget() {
    return this.front(1)[0] || null;
  },

  // コストはまずメンタルから。足りない分は体力で払う（体力が0になる使い方はできない）
  hpCost(cost) { return Math.max(0, cost - this.player.mental); },
  canPay(cost) { return this.hpCost(cost) < this.player.hp; },
  pay(cost) {
    const p = this.player;
    if (devOn() && Dev.god) return;
    const fromHp = this.hpCost(cost);
    p.mental -= cost - fromHp;
    if (cost - fromHp > 0) floatText('player', `-${cost - fromHp}💗`, 'cost');
    if (fromHp > 0) {
      p.hp -= fromHp;
      floatText('player', `無理して -${fromHp}💪`, 'dmg');
      this.histLog(`　💪 メンタルが足りず体力で払った -${fromHp} → 💪${p.hp}/${p.maxHp}`);
      Hint.show('hppay');
      shake('player');
      Sound.play('hurt');
    }
  },

  skillCost() {
    const d = SKILL_CARDS[skillIdOf(this.charId)];
    return Math.max(0, d.cost - ((this.ff && this.ff.skillCost) || 0));
  },

  tapCard(i) {
    if (this.busy) return;
    const c = this.hand[i];
    const d = CARDS[c.id];
    const cost = this.cardCost(d);
    if (!this.canPay(cost)) { toast('メンタルも体力も足りない…'); return; }
    this.commitBag();   // SSR/LRの持ち込みは、最初のカードを使った時点で消費が確定する
    this._devPre = { hp: this.player.hp, mental: this.player.mental, logLen: (this.fullLog || []).length };   // 詳細ログ：コストを払う前の数字
    if (this.player.powers.gunte && this.playedThisTurn === 0 && d.cost > 0) this.fxNote(null, '🧤軍手 コスト-1', `🧤 軍手：最初のカード「${d.name}」のコスト-1（${cost}）`, 'guard');
    if (this.turnCostUp && this.playedThisTurn === 0) this.histLog(`　⚠️ レジ故障・停電：このステージのカードはコスト+${this.turnCostUp}`);
    if (this.nextCostUp) this.fxNote(null, `🍱温め中 コスト+${this.nextCostUp}`, `🍱 お弁当の温め：このカードのコスト+${this.nextCostUp}`);
    this.pay(cost);
    const el = document.querySelectorAll('.hand .card')[i];
    FX.flyCard(el && el.getBoundingClientRect(), cardHTML(c.id));
    Sound.play('play');
    this.hand.splice(i, 1);
    // うっかりダブルスキャン：次に使うカードの効果が2回
    const twice = this.doubleNext > 0 && c.id !== 'doublescan';
    if (twice) this.doubleNext--;
    this.resolveCard(d, c);
    if (twice) { this.addLog('ピピッ…ピッ！ 効果がもう1回！'); this.resolveCard(d, c); }
    // 使ったカードの行き先
    const dest = d.type === 'power' ? 'power' : (d.dest || 'discard');
    const keep = [];
    if (dest === 'gone') this.exhausted.push(c);
    else if (dest === 'stage') this.benched.push(c);   // このステージ中は除外、ステージ終了で捨て札へ
    else if (dest === 'stay') keep.push(c);
    else if (dest === 'deck') this.drawPile.splice(Math.floor(Math.random() * (this.drawPile.length + 1)), 0, c);
    else if (dest === 'discard') this.discard.push(c);
    // レジ2台持ち：この選択肢からもう1枚選べる
    if (this.pickLeft > 0 && this.hand.length) {
      this.pickLeft--;
      this.hand = [...keep, ...this.hand];
      this.extraPick = true;
      // お勉強の「もう1枚」が使える札がなければ、メンタル+1で次へ
      if (this.studyPick && !this.hand.some(h => CARDS[h.id] && this.canPay(this.cardCost(CARDS[h.id])))) { render(); this.skipPick(); return; }
    } else {
      if (c.id !== 'benkyou') this.studyPick = false;
      this.extraPick = false;
      this.pickLeft = 0;
      // 選ばなかったカードは全部捨て札へ。次の選択肢が出てくる
      this.discard.push(...this.hand);
      this.hand = keep;
      if (this.screen === 'turn' && !this.busy) this.dealOffer();
    }
    if (this.pendingPick) { this.pickLeft = (this.pickLeft || 0) + this.pendingPick; this.pendingPick = 0; }
    render();
  },

  // ---------- 接客イベント ----------
  chooseEvent(i) {
    const ev = EVENTS[this.event];
    if (!ev) return;
    this.addLog(`${ev.name}：「${ev.choices[i].label}」`);
    this.event = null;
    this.busy = false;
    ev.choices[i].run(this);
    render();
  },
  // 伝説のクレーマーを店長に任せる
  // 今日の難易度（daily・研修は Easy）
  diff() { return diffById(this.diffId); },
  // 1週間シフトの最終日（金曜）
  isFriday() { const n = MODES[this.mode] ? MODES[this.mode].days : 1; return n > 1 && this.day === n - 1; },
  // 下見ボスが来るステージ（金曜は5ステージ目にも）
  midStages() { const m = this.diff().mid.slice(); if (this.isFriday() && !m.includes(WEEK_HARD.fridayMid)) m.push(WEEK_HARD.fridayMid); return m; },
  stageCounts() {
    const lay = this.layout || SHIFT, df = this.diff();
    const counts = lay.map(t => (t.rest ? 0 : t.count));
    const total = rand(df.total[0], df.total[1]);
    const bossN = (FINAL_BOSSES[this.bossIdx || 0] || FINAL_BOSSES[0]).ids.length;
    let extra = total - counts.reduce((a, b) => a + b, 0) - bossN;
    const slots = lay.map((t, i) => i).filter(i => !lay[i].rest && !lay[i].boss && i > 0).reverse();
    for (let k = 0; extra > 0 && slots.length; k++, extra--) counts[slots[k % slots.length]]++;
    return counts;
  },
  // お客さんの我慢（ふつうのお客さんは難易度の範囲に、クレーマーは難易度で短く）
  patFor(id) {
    const def = CUSTOMERS[id], df = this.diff();
    if (!def.patience) return 0;
    if (def.kind === 'normal') { const v = Math.max(df.pat[0], Math.min(df.pat[1], def.patience)); return (this.day || 0) >= WEEK_HARD.patMinusFrom ? Math.max(1, v - 1) : v; }
    if (def.kind === 'claim' || def.kind === 'boss') return Math.max(1, def.patience - df.claimPat + (def.kind === 'claim' && this.planClaim ? 1 : 0));   // 休憩の作戦「クレーマー警戒」
    return def.patience;
  },
  patOf(c) { return c.pat !== undefined ? c.pat : (CUSTOMERS[c.id].patience || 0); },
  // キレた時のダメージ（ふつうのお客さんは難易度の数字、クレーマー・ボスは Easy との差だけ重く）
  snapOf(c) {
    const def = CUSTOMERS[c.id], df = this.diff(), base = DIFFS[0];
    const sn = (c.mood && c.mood.snap) || def.snap || {};
    if (!sn.hp && !sn.mental) return {};
    if (def.kind === 'normal') return { hp: df.snap[0], mental: df.snap[1] };
    if (def.kind === 'claim' || def.kind === 'boss') return { hp: (sn.hp || 0) + df.snap[0] - base.snap[0], mental: (sn.mental || 0) + df.snap[1] - base.snap[1] };
    return sn;
  },
  finalBossDef() { return FINAL_BOSSES[this.bossIdx || 0] || FINAL_BOSSES[0]; },
  handOffBoss() {
    const b = this.queue.find(c => isBoss(c) && !c.done);
    if (!b) return;
    const mid = CUSTOMERS[b.id].mid;
    // 軍団は全員まとめて店長へ
    this.queue.filter(c => isBoss(c) && !c.done && !!CUSTOMERS[c.id].mid === !!mid).forEach(c => {
      c.done = true;
      c.handed = true;
      this.addCame(-1, 'handed');
    });
    this.stats.bossSkips = (this.stats.bossSkips || 0) + 1;
    if (!mid) this.stats.bossSkipped = true;
    this.addLog('店長「ここは私が対応するよ」');
  },
  addCustomer(id) {
    const need = Math.max(this.diff().minNeed || 1, Math.round(CUSTOMERS[id].need * (DAY_NEED_SCALE[this.day] || 1) * NEED_SCALE * this.diff().need * this.stageScale()));
    const key = this.nextKey();
    this.queue.push({ key, id, need, rest: need, done: false, pat: this.patFor(id), no: this.nextNo(id) });
    this.addCame(1);
  },
  // 列の中で重ならない番号（画面の id に使う）
  nextKey() { return Math.max(-1, ...this.queue.map(x => x.key), ...(this.pendingCuts || []).map(x => x.c.key)) + 1; },
  // 同じタイプのお客さんの何人目か（①②…で見分ける）
  nextNo(id) { return Math.max(0, ...this.queue.filter(x => x.id === id).map(x => x.no || 0), ...(this.pendingCuts || []).filter(x => x.c.id === id).map(x => x.c.no || 0)) + 1; },
  // ===== お会計人数の集計（ステージごと＋累計） =====
  stageStat(i = this.turnIdx) {
    const st = this.stats;
    if (!st.stg) st.stg = {};
    return st.stg[i] = st.stg[i] || { came: 0, served: 0, left: 0, handed: 0, cautioned: 0 };
  },
  // 来店人数を増減（店長に任せた・注意で帰した人は来店から外す）
  addCame(n, why = null) {
    this.stats.came += n;
    const s = this.stageStat();
    s.came += n;
    if (why) s[why] = (s[why] || 0) + 1;
  },
  // ステージの集計を詳細ログに出す
  stageSummary(note = '') {
    const s = this.stageStat(), st = this.stats;
    const keys = Object.keys(st.stg || {}).map(Number).filter(i => i <= this.turnIdx);
    const sumServed = keys.reduce((a, i) => a + st.stg[i].served, 0);
    const sumCame = keys.reduce((a, i) => a + st.stg[i].came, 0);
    const extra = [s.left ? `帰った${s.left}` : '', s.handed ? `店長${s.handed}` : '', s.cautioned ? `注意${s.cautioned}` : ''].filter(Boolean).join('・');
    const ok = sumServed === st.served && sumCame === st.came;
    const text = `📊 ステージ${this.turnIdx + 1}${note} お会計${s.served}人 / 来店${s.came}人${extra ? `（${extra}）` : ''} ｜ 累計 お会計${st.served}人 / 来店${st.came}人${ok ? '' : ` ⚠️ステージ合計とズレ（合計 ${sumServed}/${sumCame}）`}`;
    if (typeof Dev !== 'undefined') Dev.note(this, text);
    return text;
  },
  loseMental(n) {
    if (devOn() && Dev.god) return;
    this.player.mental = Math.max(0, this.player.mental - n);
    floatText('player', `-${n}💗`, 'dmg');
    this.histLog(`　💔 メンタル-${n} → 💗${this.player.mental}/${this.player.maxMental}`);
    Sound.play('mental');
  },
  // まかない：持っていないレアを1枚デッキへ
  giveRandomRare() {
    const rares = this.cardPool('rare');
    if (!rares.length) { this.gainMental(this.player.maxMental); this.addLog('もう教わることはない！（メンタル全回復）'); return; }
    const id = pick(rares);
    const card = makeCard(id);
    this.deck.push(card);
    this.discard.push({ ...card });
    this.addLog(`🍛 先輩のコツ「${CARDS[id].name}」をデッキに入れた！`);
  },
  giveRandomItem() {
    const id = pick(itemPool(curLevel()));
    if (this.giveItem(id)) this.addLog(`${ITEMS[id].icon}${ITEMS[id].name}をもらった！`);
    else this.pendingItem = id;   // 持ち物がいっぱい → 入れかえを選ぶ
  },
  // 持ち物がいっぱいのときの入れかえ
  swapItem(i) {
    const id = this.pendingItem;
    if (!id) return;
    const old = this.items[i];
    if (old === this.bagItem && !this.bagUsed && this.items.indexOf(old) === i) this.bagItem = null;   // 手放したカバンのアイテムはカバンに戻る
    this.items[i] = id;
    this.pendingItem = null;
    this.addLog(`${ITEMS[old].icon}${ITEMS[old].name}を手放して、${ITEMS[id].icon}${ITEMS[id].name}をもらった`);
    Sound.play('buy');
    render();
  },
  skipItem() {
    if (!this.pendingItem) return;
    this.addLog(`${ITEMS[this.pendingItem].name}は受け取らなかった`);
    if (this.screen === 'reward' && this.reward && this.reward.gift && this.reward.gift.item === this.pendingItem) this.reward.gift.skipped = true;
    this.pendingItem = null;
    render();
  },

  // 横山：指サックで好きなレアをデッキへ
  pickRare(id) {
    if (!this.rareChoice) return;
    if (id && this.rareChoice.includes(id)) {
      const c = makeCard(id);
      this.deck.push(c);
      this.drawPile.splice(Math.floor(Math.random() * (this.drawPile.length + 1)), 0, { ...c });
      this.addLog(`👆 「${CARDS[id].name}」をデッキに入れた`);
    }
    this.rareChoice = null;
    render();
  },
  // カバンから持っていくアイテムを選ぶ（null で持っていかない）
  pickBag(id) {
    if (!this.bagChoice) return;
    // SSR/LR（不死鳥のエプロンを除く）は「持ち込んだら消費」が確定するので、まず確認を挟む
    if (id && this.isBagCommit(id) && this.bagConfirm !== id) { this.bagConfirm = id; render(); return; }
    this.bagConfirm = null;
    if (id && !this.applyBag(id, true)) return;
    this.bagChoice = false;
    render();
  },
  // 持ち込んだら（使わなくても）消費されるアイテムか：SSR/LR。ただし不死鳥のエプロンは「発動しなければ戻る」が仕様なので対象外
  isBagCommit(id) { const r = itemRarity(id); return (r === 'SSR' || r === 'LR') && id !== 'fushicho'; },
  applyBag(id, loud = false) {
    {
      if (!Bag.count(id) && !devOn()) return false;
      if (this.items.length >= itemSlots(curLevel())) { if (loud) toast('持ち物がいっぱい…'); return false; }
      // SSR/LRの持ち込みは、取り消し用にランダム持ち込みの状態を覚えておく
      this.bagCommit = this.isBagCommit(id);
      this.bagCommitDone = false;
      this._bagBackup = this.bagCommit ? { bring: this.bring, bringChoice: this.bringChoice } : null;
      this.items.push(id);
      this.bagItem = id;
      this.bagUsed = false;
      this.addLog(`🎒 カバンから${ITEMS[id].icon}${ITEMS[id].name}を持ってきた`);
      // 持ち込みは1個まで：カバンから持っていったら、ランダムの持ち込みはなし
      const p = this.player;
      if (this.bring === 'cream') { p.maxMental -= BRING_CREAM_MENTAL; p.mental = Math.min(p.mental, p.maxMental); }
      if (this.night && this.bring === 'neckwarmer') { p.maxHp -= 2; p.hp = Math.min(p.hp, p.maxHp); }
      this.bring = null;
      this.bringChoice = null;
    }
    return true;
  },
  // 使わなかったカバンのアイテムを戻す（シフト終了時）。ただし消費が確定したSSR/LRは、残っていても取り除く
  returnBagItem() {
    if (!this.bagItem) return;
    const i = this.items.indexOf(this.bagItem);
    if (this.bagUsed) {
      if (this.bagCommitDone && i >= 0) this.items.splice(i, 1);   // 確定済みで未使用のまま残った分は消える
      this.bagItem = null; this.bagCommit = false; this.bagCommitDone = false; this._bagBackup = null;
      return;
    }
    if (i >= 0) this.items.splice(i, 1);
    this.bagItem = null; this.bagCommit = false; this._bagBackup = null;
  },
  // SSR/LRの持ち込み確定：最初のカードを使った時点で在庫-1（使わなくても戻らない）
  commitBag() {
    if (!this.bagItem || !this.bagCommit || this.bagCommitDone || this.bagUsed) return;
    this.bagCommitDone = true;
    this.bagUsed = true;
    Bag.take(this.bagItem); Save.store();
    this.addLog(`🎒 持ち込んだ${ITEMS[this.bagItem].icon}${ITEMS[this.bagItem].name}の消費が確定した（使わなくても戻らない）`);
  },
  // SSR/LRの持ち込み取り消し：最初のカードを使う前だけ、カバンに戻してランダム持ち込みも復活させる
  cancelBag() {
    if (!this.bagItem || !this.bagCommit || this.bagCommitDone || this.bagUsed) return;
    if (this.turnIdx > 0 || this.playedThisTurn > 0) return;
    const i = this.items.indexOf(this.bagItem);
    if (i >= 0) this.items.splice(i, 1);
    const bk = this._bagBackup || {};
    const p = this.player;
    this.bring = bk.bring || null;
    this.bringChoice = bk.bringChoice || null;
    if (this.bring === 'cream') { p.maxMental += BRING_CREAM_MENTAL; p.mental += BRING_CREAM_MENTAL; }
    if (this.night && this.bring === 'neckwarmer') { p.maxHp += 2; p.hp += 2; }
    this.addLog(`🎒 ${ITEMS[this.bagItem].icon}${ITEMS[this.bagItem].name}の持ち込みを取り消した（カバンに戻した）`);
    this.bagItem = null; this.bagCommit = false; this._bagBackup = null;
    render();
  },
  // 持ち込みアイテムを2つから選ぶ（Lv25〜）
  pickBring(id) {
    if (!this.bringChoice || !this.bringChoice.includes(id)) return;
    const p = this.player;
    if (this.bring === 'cream' && id !== 'cream') { p.maxMental -= BRING_CREAM_MENTAL; p.mental = Math.min(p.mental, p.maxMental); }
    if (this.bring !== 'cream' && id === 'cream') { p.maxMental += BRING_CREAM_MENTAL; p.mental += BRING_CREAM_MENTAL; }
    if (this.night && this.bring === 'neckwarmer' && id !== 'neckwarmer') { p.maxHp -= 2; p.hp = Math.min(p.hp, p.maxHp); }
    if (this.night && this.bring !== 'neckwarmer' && id === 'neckwarmer') { p.maxHp += 2; p.hp += 2; }
    this.bring = id;
    this.bringChoice = null;
    this.addLog(`持ち込み：${BRING[id].icon}${BRING[id].name}`);
    render();
  },

  // ---------- 注意する ----------
  cautionInfo() {
    const ch = CAUTION.chars[this.charId] || {};
    const rate = ch.costRate || 1;
    return {
      hp: this.cautionFree() ? 0 : Math.floor(CAUTION.hp * rate), mental: this.cautionFree() ? 0 : Math.ceil(CAUTION.mental * rate),
      success: Math.min(1, (ch.success !== undefined ? ch.success : CAUTION.success) + ((this.ff && this.ff.cautionPlus) || 0) + (curLevel() >= PERK_LV.caution ? 0.15 : 0)), penalty: ch.ratePenalty || 0,
    };
  },
  // はちみつレモン：使っておくか、持っているだけでも次の「注意する」がタダ
  cautionFree() { return !!(this.player && (this.player.powers.honey || (this.items || []).includes('honey'))); },
  cautionTarget() {
    { const dr = this.dailyRule(); if (dr && dr.noCaution) return null; }
    const c = this.front(1)[0];
    return c && (CUSTOMERS[c.id].kind === 'claim' || (CUSTOMERS[c.id].phone && !c.phoneOff)) ? c : null;   // スマホに夢中な客にも注意できる
  },
  caution() {
    if (this.busy || this.cautionUsed) return;
    const c = this.cautionTarget();
    if (!c) return;
    const info = this.cautionInfo();
    if (this.player.mental < info.mental) { toast('メンタルが足りない…'); return; }
    this.cautionUsed = true;
    if (typeof Dev !== 'undefined') Dev.before(this, '🗣️ 注意する');
    if (this.player.powers.honey) this.player.powers.honey = 0;
    else if (this.items.includes('honey')) { this.items.splice(this.items.indexOf('honey'), 1); if (this.bagItem === 'honey' && !this.bagUsed) { this.bagUsed = true; Bag.take('honey'); Save.store(); } this.addLog('🍋 はちみつレモンでのどをうるおした（注意がタダ）'); }
    const def = CUSTOMERS[c.id];
    if (info.hp) this.takeHit({ hp: info.hp });
    this.loseMental(info.mental);
    FX.bubble('player', 'お客様、困ります！', 'angry');
    if ((this.tutorial || devFix('caution', Math.random() < info.success)) && def.phone) {
      // スマホに夢中な客：帰らずにスマホをしまう（接客が半分にならなくなる）
      c.phoneOff = true;
      FX.bubble(`cust-${c.key}`, def.phoneOffSay, 'happy');
      this.addLog(`${def.name}に注意した。${def.phoneOffSay}（接客が全部届くように）`);
      Sound.play('guard');
    } else if (this.tutorial || devFix('caution', Math.random() < info.success)) {   // 研修では必ず成功
      c.done = true; c.left = true; c.cautioned = true; c.justLeft = true;
      this.addCame(-1, 'cautioned');
      this.stats.cautioned = (this.stats.cautioned || 0) + 1;
      this.stats.ratePenalty = (this.stats.ratePenalty || 0) + info.penalty;
      this.addLog(`${def.name}に注意した。しぶしぶ帰っていった`);
      Sound.play('guard');
      // ほかのお客さんもスッキリ：全員のイライラ-1、たまに次の人がお礼（メンタル+3）
      const rest = this.waiting();
      rest.forEach(x => { x.irr = Math.max(0, (x.irr || 0) - 1); });
      if (rest.length) {
        floatText('player', 'よく言った！', 'heal');
        this.addLog('👏 並んでいる人たち「よく言った！」 全員のイライラ-1');
        if (Math.random() < CAUTION.thanks) {
          const nx = rest[0];
          FX.bubble(`cust-${nx.key}`, 'ありがとね', 'happy');
          this.addLog(`${CUSTOMERS[nx.id].emoji}「ありがとね、すっきりしたわ」 メンタル+${CAUTION.thanksMental}`);
          this.gainMental(CAUTION.thanksMental);
        }
      }
    } else {
      this.addLog(`${def.name}に注意したら逆ギレされた！`);
      c.irr = (this.patOf(c) || 1) - 1;
      this.tickIrritation();
    }
    if (typeof Dev !== 'undefined') Dev.after(this);
    render();
    if (this.player.hp <= 0) { this.busy = true; wait(700).then(() => this.endShift(true)); return; }
    if (this.waiting().length === 0) { this.busy = true; wait(700).then(() => this.allServed()); }
  },

  // ---------- トイレ休憩 ----------
  toiletCd() { return Math.max(1, TOILET.cooldown - ((this.ff && this.ff.toiletCd) || 0)); },
  toiletReady() { const dr = this.dailyRule(); if (dr && dr.noToilet) return false; return this.turnIdx - this.lastToilet >= this.toiletCd(); },
  goToilet() {
    if (this.busy) return;
    if (this.dailyRule() && this.dailyRule().noToilet) { toast('今日のお題でトイレ禁止…がまん！'); return; }
    if (!this.toiletReady()) { toast(`トイレはステージ${this.lastToilet + this.toiletCd() + 1}から行けるよ`); return; }
    this.lastToilet = this.turnIdx;
    this.addLog('ちょっとトイレへ…ふぅ、すっきり！');
    FX.bubble('player', 'ちょっと失礼します！', 'happy');
    this.gainMental(TOILET.mental);
    render();
  },

  // ---------- アイテム ----------
  giveItem(id) {
    if (this.items.length >= itemSlots(curLevel())) return false;
    this.items.push(id);
    return true;
  },
  useItem(i) {
    if (this.busy || this.screen !== 'turn') return;
    const id = this.items[i];
    if (!id) return;
    if (id === 'coupon' && !this.currentTarget()) { toast('接客中のお客さんがいない'); return; }
    if (ITEMS[id].auto) { toast(`${ITEMS[id].icon}${ITEMS[id].name}は自動で発動するよ（体力が0になった瞬間）`); return; }
    if (id === 'ougon' && !this.waiting().some(c => !this.isFinalBoss(c))) { toast('お会計できるお客さんがいない（最後のボスには使えない）'); return; }
    if (id === 'shifthyo' && !curShift().some((t, i) => t.rest && i > this.turnIdx)) { toast('今日の休憩はもう終わった…（次のシフトで使おう）'); return; }
    if (id === 'shifthyo' && this.restBonus) { toast('もう使ってあるよ'); return; }
    this.items.splice(i, 1);
    // カバンから持ってきたアイテムを使ったら在庫-1
    if (this.bagItem === id && !this.bagUsed) { this.bagUsed = true; Bag.take(id); Save.store(); }
    const it = ITEMS[id];
    if (typeof Dev !== 'undefined') Dev.before(this, `🎒「${it.name}」`);
    this.addLog(`${it.name}を使った！`);
    this.cardBonus = 0;
    it.use(this);
    if (typeof Dev !== 'undefined') Dev.after(this);
    render();
    if (this.waiting().length === 0) {
      this.busy = true;
      wait(700).then(() => this.allServed());
    }
  },

  // スキルカード（1ステージに1回）
  // キャラLv6〜9のスキル強化（0〜4）
  skillUp() { return charLvBonus(charLv(this.charId)).skill; },
  // カードの実際のコスト（横浜さん：毎ステージ最初の2枚はコスト-1／全部おぼえました！は覚えた合計で増える）
  cardCost(d) {
    const ch = CHARS[this.charId];
    const base = d.dyn === 'learn' ? 2 + Math.floor(this.learnTotal() / 3) : d.cost;
    const up = (this.turnCostUp || 0) + (this.nextCostUp || 0) - (this.player.powers.gunte && this.playedThisTurn === 0 && base > 0 ? 1 : 0);   // レジ故障・停電・お弁当の温め／軍手
    if (ch && ch.smart && this.playedThisTurn < (this.charm() === 'yobimegane' ? 3 : 2)) return Math.max(0, base - 1) + up;
    return base + up;
  },
  // 横浜さんのスキル：先頭にするお客さんを選ぶ
  isFinalBoss(c) { return isBoss(c) && !CUSTOMERS[c.id].mid; },
  pickFront(key) {
    const c = this.queue.find(x => x.key === key && !x.done);
    if (!c || !this.reorderPick) return;
    // 黄金のレシート：選んだ人をすぐお会計（ふつうのお会計と同じに数える）
    if (this.pickMode === 'receipt') {
      if (this.isFinalBoss(c)) { toast('最後のボスには使えない'); return; }
      this.reorderPick = false; this.pickMode = null;
      if (typeof Dev !== 'undefined') Dev.before(this, '🧾 黄金のレシート（お客さんを選んだ）');
      this.addLog(`🧾 黄金のレシート：${CUSTOMERS[c.id].name}をすぐお会計！`);
      // 手間に関係なくその場でお会計（残高不足・世間話などで残らないように直接お会計する）
      c.charged = true;
      c.rest = 0;
      floatText(`cust-${c.key}`, '🧾即お会計', 'serve');
      this.finish(c);
      if (typeof Dev !== 'undefined') Dev.after(this);
      render();
      if (this.waiting().length === 0) { this.busy = true; wait(700).then(() => this.allServed()); }
      return;
    }
    this.reorderPick = false;
    const i = this.queue.indexOf(c);
    this.queue.splice(i, 1);
    const first = this.queue.findIndex(x => !x.done);
    this.queue.splice(first < 0 ? this.queue.length : first, 0, c);
    this.addLog(`${CUSTOMERS[c.id].name}を先にご案内`);
    if (skillIdOf(this.charId) === 'kochira_x') c.irr = 0;   // 段取り十割：選んだ人のイライラ0
    this.cardBonus = 0;
    this.serve(c, 5 + this.skillUp() * 2, false);
    if (this.hand.length === 0 && !this.busy) this.dealOffer();
    render();
  },
  tapSkill() {
    if (this.busy) return;
    if (this.skillUsed) { toast('このステージはもう使った！'); return; }
    const d = SKILL_CARDS[skillIdOf(this.charId)];
    if (!this.canPay(this.skillCost())) { toast('メンタルも体力も足りない…'); return; }
    if (d.canUse && !d.canUse(this)) { toast('今は使えない（クレーマーがいない）'); return; }
    this._devPre = { hp: this.player.hp, mental: this.player.mental, logLen: (this.fullLog || []).length };
    this.pay(this.skillCost());
    this.skillUsed = true;
    this.busy = true;
    render();
    const ch = CHARS[this.charId];
    FX.cutin(ch.icon ? `<img src="${ch.icon}" alt="">` : ch.emoji, d.name);
    FX.hold(650).then(() => {
      this.busy = false;
      // うっかりダブルスキャン：必殺にも乗る
      const twice = this.doubleNext > 0;
      if (twice) this.doubleNext--;
      this.gossipHold = true;   // 必殺で付けた世間話は、その必殺自体では発動・減衰しない
      this.resolveCard(d);
      if (twice) { this.addLog('ピピッ…ピッ！ 必殺がもう1回！'); this.resolveCard(d); }
      this.gossipHold = false;
      this.queue.forEach(c => { c.gossipNew = 0; });
      Hint.show('skill');
      // 選択肢がなくなっていたら次の選択肢を出す（無言の高速レジなど）
      if (this.hand.length === 0 && !this.busy) { this.dealOffer(); render(); }
    });
  },

  // 並んでいる全員のイライラを0に（効いた人に表示）
  calmAll() {
    let n = 0;
    this.waiting().forEach(c => { if ((c.irr || 0) > 0) { n++; popText(`cust-${c.key}`, `😌イライラ${c.irr}→0`, 'guard'); } c.irr = 0; });
    if (!n) popText('player', '😌イライラ0（対象なし）', 'guard');
    this.addLog(n ? `${n}人のイライラが0になった` : '（いまイライラしている人はいなかった）');
  },
  // このステージの接客の倍率（神対応マニュアル×3）
  multTurn(x) { this.player.powers.mult = { t: this.turnIdx + 1, x: Math.max(x, this.turnMult()) }; },
  turnMult() { const m = this.player && this.player.powers.mult; return m && m.t === this.turnIdx + 1 ? m.x : 1; },
  // カードの接客にのるボーナスの内訳（使う前に見せる用にも使う）
  bonusParts(d) {
    const p = this.player, ch = CHARS[this.charId];
    const isServe = d.type === 'serve' || d.type === 'skill';
    const parts = [];
    const add = (label, n) => { if (n) parts.push({ label, n }); };
    add('ノリノリ', p.powers.plus || 0);
    add('このステージ', this.turnBonus || 0);
    if (isServe) {
      add('次の接客', p.nextBonus || 0);
      if (this.bring === 'densetsu') add('エプロン', 1);   // 伝説のエプロン
      if (ch.servePlus && d.type === 'serve' && !(ch.servePlus < 0 && d.char === this.charId)) add(ch.servePlus < 0 ? '老眼' : '慣れ', ch.servePlus);   // 田外さんの-1は自分専用カードには付かない
      if (d.type === 'serve' && ch.learner && this.front(1)[0] && !CUSTOMERS[this.front(1)[0].id].noType) add('おぼえた', this.learned[this.kindGroup(this.front(1)[0])] || 0);
      if (!this.firstServeDone) add('1枚目', (p.powers.firstPlus || 0) + ((this.ff && this.ff.firstPlus) || 0) + (this.charm() === 'helpbadge' ? 2 : 0));
    }
    return parts;
  },
  resolveCard(d, card = null) {
    const p = this.player;
    if (typeof Dev !== 'undefined') Dev.before(this, `${d.type === 'skill' ? '💥必殺' : '🃏'}「${d.name}」`, d);
    const isServe = d.type === 'serve' || d.type === 'skill';
    this.cardBonus = this.bonusParts(d).reduce((a, x) => a + x.n, 0);
    this._spUsed = false;   // 接客上手（+）は、このカードでまだ使っていない
    const pending = p.nextBonus;
    if (isServe && !this.firstServeDone) this.firstServeDone = true;
    // 石町ちゃん：ドジっ子（大成功で2回、ドジで効果なし）
    const dj = card && CHARS[this.charId].dojiko;
    let luck = null;
    if (dj) {
      const ff = this.ff || {};
      const crit = dj.crit + (ff.crit || 0) + (p.powers.luck || 0) + (this.charm() === 'clover' ? 0.1 : 0);
      const doji = p.powers.noDojiTurn === this.turnIdx + 1 ? 0 : Math.max(0, dj.doji - (ff.dojiDown || 0));   // なんとかなった〜！のステージはドジらない
      const sup = dj.super || 0;
      const r = Math.random();
      luck = devFix('luck', r < doji ? 'doji' : r < doji + sup ? 'super' : r < doji + sup + crit ? 'crit' : null);
    }
    if (card) this.nextCostUp = 0;
    if (card && isServe && this.stallActive) { luck = 'stall'; this.stallActive = false; }
    if (luck === 'stall') {
      floatText('player', 'レジが止まってる…', 'dmg');
      this.addLog(`🧔 おっちゃん待ちで「${d.name}」が空振り…`);
    } else if (luck === 'doji') {
      floatText('player', 'ドジ…！', 'dmg');
      this.addLog(`あっ…！「${d.name}」失敗しちゃった`);
      shake('player');
      if (this.charm() === 'bansoukou') this.gainMental(2);
      if (this.charm() !== 'ichigomilk') this.tickIrritation();
    } else {
      this.inServeCard = d.type === 'serve';
      d.play(this, this.currentTarget());
      if (luck === 'crit') {
        floatText('player', '大成功！', 'heal');
        this.addLog(`✨ 大成功！「${d.name}」が2回分！`);
        d.play(this, this.currentTarget());
      }
      if (luck === 'super') {
        floatText('player', '超大成功！！', 'heal');
        FX.superFlash();
        this.addLog(`🌟 超大成功！！「${d.name}」が3回分！`);
        d.play(this, this.currentTarget());
        d.play(this, this.currentTarget());
      }
    }
    this.inServeCard = false;
    if (isServe && pending) p.nextBonus -= pending;
    this.playedThisTurn++;
    // ゾーン突入・横山の神速レジ：カードを使うたびに接客
    const lg = CHARS[this.charId].legend;
    const extraServe = (p.powers.drawServe || 0) + (lg ? lg.serve + (this.charm() === 'goldkey' ? 1 : 0) : 0);
    if (extraServe && this.front(1)[0]) {
      this.cardBonus = 0;
      this.serve(this.front(1)[0], extraServe);
    }
    // 岩田舎くん：専用カードを使うと次の選択肢+1
    const ch = CHARS[this.charId];
    if (card && ch.ownCardDraw && d.char === this.charId) this.moreOptions(ch.ownCardDraw);
    // 海枝ちゃん：推しのキーホルダー（3枚ごとにメンタル+2・まろ決定）
    if (this.charm() === 'oshi' && this.playedThisTurn % 3 === 0 && p.mental < p.maxMental) {
      const m = Math.min(2, p.maxMental - p.mental);
      p.mental += m;
      floatText('player', `+${m}💗 推し！`, 'heal');
      this.histLog(`　🔑 推しのキーホルダー：3枚使った！ メンタル+${m} → 💗${p.mental}/${p.maxMental}`);
    }
    this.gossipTick();
    // 有線放送：カード4枚ごとに全員のイライラ-1
    if (p.powers.yusen && this.playedThisTurn % 4 === 0) {
      let n = 0;
      this.waiting().forEach(c => { if ((c.irr || 0) > 0) { c.irr--; n++; popText(`cust-${c.key}`, '📻イライラ-1', 'guard'); } });
      if (!n) popText('player', '📻有線放送', 'guard');
      this.addLog(n ? `📻 有線放送で${n}人のイライラ-1` : '📻 有線放送（いまイライラしている人はいない）');
    }
    this.bossAbilityTick();
    this.checkCutIns();
    // クレーマーは毎回、ほかのお客さんはカード2枚ごとにイライラ+1
    const every = CHARS[this.charId].irrEvery || IRR_EVERY;
    // 好きなプレイリスト：毎ステージ最初の1枚ではイライラがたまらない
    if (!(this.bring === 'playlist' && this.playedThisTurn === 1)) this.tickIrritation(this.playedThisTurn % every !== 0);
    else this.fxNote(null, '🎧イライラ止め', '🎧 好きなプレイリスト：最初の1枚なのでイライラがたまらない', 'guard');
    if (typeof Dev !== 'undefined') Dev.after(this);
    if (p.hp <= 0) {
      this.busy = true;
      render();
      wait(700).then(() => this.endShift(true));
      return;
    }
    render();
    if (this.waiting().length === 0) {
      this.busy = true;
      wait(700).then(() => this.allServed());
    }
  },

  // 体力・メンタルを削られる（ガードで体力ダメージを防ぐ）
  takeHit(left) {
    const p = this.player;
    if (devOn() && Dev.god) { floatText('player', '無敵', 'guard'); this.histLog(`　🛡️ 無敵（開発者モード）：💪-${left.hp || 0} 💗-${left.mental || 0} を無効`); return; }
    if (left.hp) {
      const blocked = Math.min(p.guard, left.hp);
      p.guard -= blocked;
      const dmg = left.hp - blocked;
      const hpBefore = p.hp;
      if (dmg > 0 && p.hp > 0) this.stats.hpLost = (this.stats.hpLost || 0) + Math.min(dmg, p.hp);
      p.hp = Math.max(0, p.hp - dmg);
      // 守護天使の羽：1回だけ全回復で復活
      if (p.hp === 0 && p.powers.angel) {
        p.powers.angel = 0;
        p.hp = p.maxHp; p.mental = p.maxMental;
        this.addLog('🪽 守護天使の羽：体力・メンタル全回復で復活！');
        FX.banner('🪽 守護天使の羽', '全回復で復活！');
      }
      // 不死鳥のエプロン（LR）：持っていれば自動で1回だけ復活
      if (p.hp === 0 && this.items.includes('fushicho')) {
        this.items.splice(this.items.indexOf('fushicho'), 1);
        if (this.bagItem === 'fushicho' && !this.bagUsed) { this.bagUsed = true; Bag.take('fushicho'); Save.store(); }
        p.hp = Math.ceil(p.maxHp / 2);
        this.waiting().forEach(c => { c.irr = 0; });
        this.addLog('🔥 不死鳥のエプロン：炎の中からよみがえった！（体力半分・全員のイライラ0）');
        FX.banner('🔥 不死鳥のエプロン', 'よみがえった！');
      }
      // お守り：1回だけ体力1で踏みとどまる
      if (p.hp === 0 && this.bring === 'omamori' && !this.bringUsed) {
        this.bringUsed = true;
        p.hp = 1;
        this.stats.omamori = true;
        this.fxNote(null, '🧿お守り 体力1で踏みとどまった！', `🧿 お守り発動！体力0になるところを1で踏みとどまった（ダメージ${dmg}）`, 'heal', true);
        FX.banner('🧿 お守り', 'ギリギリ踏みとどまった！');
        toast('🧿 お守りが守ってくれた！（体力1で踏みとどまった）');
      }
      // 推しの写真：体力が3以下になったら1回だけメンタル全回復
      if (this.bring === 'oshiphoto' && !this.oshiUsed && p.hp > 0 && p.hp <= 3 && hpBefore > 3) {
        this.oshiUsed = true;
        p.mental = p.maxMental;
        floatText('player', '🖼️ 推しパワー！', 'heal');
        this.addLog('🖼️ 推しの写真を見て元気が出た！ メンタル全回復');
      }
      floatText('player', dmg > 0 ? `-${dmg}💪` : 'ガード！', dmg > 0 ? 'dmg' : 'guard');
      this.histLog(dmg > 0 ? `　💥 体力-${dmg}${blocked ? `（ガードで${blocked}ふせいだ）` : ''} → 💪${p.hp}/${p.maxHp}` : `　🛡️ ガードで体力ダメージ${blocked}をふせいだ`);
      if (dmg > 0) { shake('player'); FX.hit(); Sound.play('hurt'); } else Sound.play('guard');
    }
    if (left.mental) {
      p.mental = Math.max(0, p.mental - left.mental);
      floatText('player', `-${left.mental}💗`, 'dmg');
      this.histLog(`　💔 メンタル-${left.mental} → 💗${p.mental}/${p.maxMental}`);
      Sound.play('mental');
    }
  },

  // ---------- イライラゲージ ----------
  // カードを1枚使うたびに、並んでいる全員のイライラが1たまる。満タンになった人はその場で文句を言う
  // 笛：1シフト1回、並んでいる全員のイライラを0に
  useFue() {
    if (this.busy || this.bring !== 'fue' || this.bringUsed) return;
    this.bringUsed = true;
    this.waiting().forEach(c => { c.irr = 0; });
    this.addLog('📯 ピーッ！ 列のみんなが落ち着いた');
    FX.banner('📯 ピーッ！', 'イライラが全部リセット');
    Sound.play('guard');
    render();
  },
  // ----- カーナくん：日本語勉強中 -----
  kindGroup(c) { const k = CUSTOMERS[c.id].kind; return k === 'boss' ? 'claim' : k; },
  // ===== 💬世間話（近川さん） =====
  gossip(c, n, raw = false) {
    if (!c || c.done) c = this.front(1)[0];
    if (!c || n <= 0) return;
    if (CUSTOMERS[c.id].noGossip) { floatText(`cust-${c.key}`, '😶……', 'guard'); return; }   // 無言の客：世間話が付かない
    const add = raw ? n : n + (this.player.powers.gossipPlus || 0) + (this.charm() === 'kairanban' ? 1 : 0);
    const before = c.gossip || 0;
    c.gossip = Math.max(0, Math.min(this.gossipMax(), before + add));
    if (this.gossipHold) c.gossipNew = (c.gossipNew || 0) + (c.gossip - before);   // 必殺で付けた分（その必殺では発動しない）
    floatText(`cust-${c.key}`, c.gossip > before ? `💬+${c.gossip - before}` : `💬上限${this.gossipMax()}`, 'guard');
  },
  // 世間話の上限（口コミの女王で+2）
  gossipMax() { return GOSSIP_MAX + ((this.player && this.player.powers.gossipCap) || 0); },
  // カードを使うたびに、世間話の数だけ手間が減り、世間話は1減る（上限5・まろ決定）
  gossipTick() {
    for (const c of this.waiting()) {
      if (!(c.gossip > 0) || c.done) { if (c.gossip < 0) c.gossip = 0; continue; }   // 世間話は0未満にしない
      const old = c.gossip - (c.gossipNew || 0);   // 必殺で今付けた分は次のカードから
      if (old <= 0) continue;
      const take = Math.max(0, Math.min(c.rest, old));
      c.rest -= take;
      c.gossipTaken = (c.gossipTaken || 0) + take;   // 世間話で減った手間（この分は余りとして次へ流さない）
      c.gossip = Math.max(0, c.gossip - 1);
      if (take > 0) floatText(`cust-${c.key}`, `💬-${take}`, 'serve');
      if (c.rest <= 0) {
        this.finish(c);
        if (this.charm() === 'senbei') this.gainMental(1);
      }
    }
  },
  learnMax() {
    const ch = CHARS[this.charId];
    if (!ch.learner) return 0;
    return ch.learner.max + ((this.ff && this.ff.learnMax) || 0) + (this.charm() === 'denshijisho' ? 2 : 0);
  },
  learnTotal() { return this.learned ? Object.values(this.learned).reduce((a, b) => a + b, 0) : 0; },
  learnKind(k, n) {
    if (!this.learned || !CHARS[this.charId].learner) return;
    const before = this.learned[k];
    this.learned[k] = Math.min(this.learnMax(), before + n);
    if (this.learned[k] > before) {
      const label = { good: 'いいお客さん', normal: '普通のお客さん', claim: 'クレーマー' }[k];
      floatText('player', `📗${label}+${this.learned[k]}`, 'heal');
      this.addLog(`カーナくん「${pick(['勉強になります。メモしておきます', 'なるほど…次はもっとうまくやります', '今の言い方、覚えました！'])}」（${label}への接客+${this.learned[k]}）`);
    }
  },
  learn(c, n) { if (CUSTOMERS[c.id].noType) return; this.learnKind(this.kindGroup(c), n); },   // 観光客はタイプ別のボーナス対象外
  // あと何枚カードを使うとこのお客さんがキレるか
  cardsUntilSnap(c) {
    const def = CUSTOMERS[c.id];
    const pat = this.patOf(c);
    if (!pat) return null;
    const left = pat - (c.irr || 0);
    if (['claim', 'boss'].includes(def.kind) && !(this.charm() === 'nafuda' && def.kind === 'claim')) return left;
    // ほかのお客さんは2枚に1回たまる
    if (CHARS[this.charId].irrEvery === 1) return left;
    const odd = this.playedThisTurn % IRR_EVERY;   // 次の1枚でたまるなら1
    return IRR_EVERY * left - odd;
  },
  charm() { if (this.tutorial) return null; const c = this.charId && charmDef(this.charId); return c ? c.id : null; },
  arriveEffect(c) {
    const def = CUSTOMERS[c.id];
    if (!def.arrive) return;
    this.addLog(`${def.emoji}${def.name}「${def.arriveSay}」 うるさくてメンタル-${def.arrive.mental}`);
    this.takeHit({ mental: def.arrive.mental });
  },
  // 割り込み客の登場（カードを決まった枚数使ったら、先頭に割り込む）
  checkCutIns() {
    if (!this.pendingCuts || !this.pendingCuts.length) return;
    const now = this.pendingCuts.filter(x => this.playedThisTurn >= x.at);
    if (!now.length) return;
    this.pendingCuts = this.pendingCuts.filter(x => !now.includes(x));
    for (const { c } of now) {
      c.key = Math.max(-1, ...this.queue.map(x => x.key)) + 1;
      const front = this.front(1)[0];
      const i = front ? this.queue.indexOf(front) : this.queue.length;
      this.queue.splice(i, 0, c);
      this.addCame(1);
      const def = CUSTOMERS[c.id];
      this.addLog(`${def.emoji}${def.name}「${def.say}」 いきなり先頭に割り込んできた！`);
      c.justCut = true;
      FX.bubble(`cust-${c.key}`, def.say, 'angry');
      Sound.play('hurt');
    }
  },
  // ボスの能力：カードを1枚使うたびに
  bossAbilityTick() {
    // 子連れママ：子どもがたまにお菓子を追加（1人2回まで）
    for (const c of this.waiting()) {
      const def = CUSTOMERS[c.id];
      if (def.snack && (c.snackN || 0) < 2 && Math.random() < 0.2) {
        c.snackN = (c.snackN || 0) + 1;
        c.need += 2; c.rest += 2;
        this.fxNote(c, '🍬お菓子 手間+2', `${def.snackSay}（お菓子追加：手間+2 → ${c.rest}/${c.need}）`, 'dmg', true);
      }
    }
    for (const c of this.waiting()) {
      if (!c.abil) continue;
      const def = CUSTOMERS[c.id];
      if (c.abil.includes('refund')) {
        c.rc = (c.rc || 0) + 1;
        if (c.rc % 3 === 0 && c.rest < c.need) {
          const add = Math.min(3, c.need - c.rest);
          c.rest += add;
          this.fxNote(c, `↩️返品 手間+${add}`, `「やっぱりこれ返品で！」返品：手間+${add} → ${c.rest}/${c.need}`, 'dmg', true);
        }
      }
      if (c.abil.includes('inspect')) {
        this.stats.ratePenalty = (this.stats.ratePenalty || 0) + 1;
        this.stats.inspect = (this.stats.inspect || 0) + 1;
        this.fxNote(c, '📋評価-1%', `覆面調査：お会計率-1%（累計-${this.stats.inspect}%）`);
      }
    }
  },
  tickIrritation(claimOnly = false) {
    const p = this.player;
    if (p.powers.calmTurn === this.turnIdx + 1) return;   // 臨時休業の札
    const isClaimer = c => ['claim', 'boss'].includes(CUSTOMERS[c.id].kind);
    // 大元さん：腕カバー。クレーマーのイライラが1ステージに1回だけたまらない
    let armSkip = false;
    if (this.charm() === 'udecover' && !this.charmUsed && this.waiting().some(c => ['claim', 'boss'].includes(CUSTOMERS[c.id].kind))) {
      armSkip = true;
      this.charmUsed = true;
      this.fxNote(null, '🧤腕カバー イライラ無効', '🧤 年季の入った腕カバー：このカードではクレーマーのイライラがたまらない', 'guard');
    }
    for (const c of this.waiting()) {
      const def = CUSTOMERS[c.id];
      const max = this.patOf(c);
      if (!max) continue;
      if (armSkip && ['claim', 'boss'].includes(def.kind)) continue;
      // 「+N人」にまとめられて見えていない人はイライラしない（ボスはいつも見えている）
      if (this.folded && this.folded.includes(c.key) && def.kind !== 'boss') continue;
      // 横浜さん：磨かれた名札（クレーマーも2枚ごと）
      if (claimOnly && (!isClaimer(c) || (this.charm() === 'nafuda' && def.kind === 'claim'))) continue;
      c.irr = (c.irr || 0) + 1;
      if (c.irr < max) continue;
      c.irr = c.abil && c.abil.includes('points') ? 1 : 0;   // 仙人はキレても話が終わらない
      if (c.irr) this.fxNote(c, '🎫話が終わらない', 'ポイントカード仙人：キレても話が終わらない（イライラ1から）');
      const snap = this.snapOf(c);
      if (!snap.hp && !snap.mental) continue;
      const say = def.snapSay || (c.mood ? c.mood.say : def.say);
      if (p.shield > 0) {
        p.shield--;
        floatText('player', '✋ちょっと待って！', 'guard');
        FX.bubble(`cust-${c.key}`, 'しょうがないなぁ', 'happy');
        Sound.play('guard');
        this.addLog(`✋ ふせぐで${def.name}の文句を止めた！${p.shield ? `（ふせぐ残り${p.shield}）` : ''}`);
        continue;
      }
      // 割り込み客はキレると先頭に割り込む（ふせいだら割り込まない）
      if (def.cut) {
        const i = this.queue.indexOf(c);
        const firstWaiting = this.queue.indexOf(this.front(1)[0]);
        if (i > firstWaiting) {
          this.queue.splice(i, 1);
          this.queue.splice(firstWaiting, 0, c);
          this.addLog(`${def.name}が列の先頭に割り込んだ！`);
        }
      }

      this.stats.snaps = (this.stats.snaps || 0) + 1;
      // イライラ伝染おじさん：前後の人のイライラも+1
      if (def.spread) {
        const w = this.waiting(), i = w.indexOf(c);
        [w[i - 1], w[i + 1]].filter(Boolean).forEach(x => { x.irr = (x.irr || 0) + 1; floatText(`cust-${x.key}`, '😤+1 伝染', 'dmg'); });
        this.addLog('🌋 イライラが前後の人に伝染した！');
      }
      this.addLog(`${def.name}がキレた！「${say}」`);
      FX.bubble(`cust-${c.key}`, say, 'angry');
      c.justSnapped = true;
      // 岩田舎くん：イヤホンでメンタルへの文句は聞き流す
      if (this.charm() === 'earphone' && snap.mental) {
        floatText(`cust-${c.key}`, '🎧 聞いてない', 'guard');
        this.addLog('🎧 イヤホンで文句を聞き流した（メンタルは減らない）');
        Hint.show('earphone');
        this.takeHit({ hp: snap.hp });
      } else this.takeHit(snap);
      if (p.hp <= 0) break;
    }
  },

  // --- カード効果用 ---
  // 手間が余ったら次のお客さんへ回る（overflow=false で回さない）
  serve(c, amount, overflow = true) {
    if (!c || c.done) c = this.front(1)[0];
    if (!c) return;
    // 影レジの水晶：接客カードの効果が2人目にも同じだけ入る
    if (this.inServeCard && this.player.powers.shadow > 0 && !this._shadowing && c === this.front(1)[0]) {
      const second = this.front(2)[1];
      if (second) { this._shadowing = true; floatText(`cust-${second.key}`, '🔮', 'guard'); this.serve(second, amount, false); this._shadowing = false; }
    }
    let total = amount + (this.cardBonus || 0);
    total *= this.turnMult();   // 神対応マニュアル：このステージ接客×3
    // 接客上手（プラスの時だけ）：1枚のカードで最初の接客にだけ乗る（多段・全体カードで何回も乗らない）
    if (this.inServeCard && !this._shadowing) {
      const sp = (CHARS[this.charId] && CHARS[this.charId].servePlus) || 0;
      if (sp > 0) { if (this._spUsed) total -= sp * this.turnMult(); else this._spUsed = true; }
    }
    // ミントガム：次の接客カード1回だけ2倍（必殺・パッシブ接客には乗らない）
    if (this.inServeCard && !this._shadowing && this.gumNext > 0) {
      this.gumNext--;
      total *= 2;
      floatText('player', '🍃ガム！ 接客2倍', 'heal');
      this.addLog('🍃 ミントガム：接客が2倍になった！');
    }
    // スマホに夢中な客：最初の接客カードは効果半分（注意するでスマホをしまうまで）
    if (this.inServeCard && CUSTOMERS[c.id].phone && !c.phoneOff && !c.halfUsed) {
      c.halfUsed = true;
      total = Math.ceil(total / 2);
      floatText(`cust-${c.key}`, '🤳聞いてない…半分', 'guard');
      this.addLog(`${CUSTOMERS[c.id].emoji}スマホを見ていて、接客が半分しか届かなかった（${total}）`);
    }
    while (c && total > 0) {
      const take = Math.min(c.rest, total);
      c.rest -= take;
      total -= take;
      floatText(`cust-${c.key}`, `-${take}`, 'serve');
      Sound.play('serve');
      // スマホ決済の若者：たまに残高不足（1人1回）
      if (c.rest <= 0 && CUSTOMERS[c.id].shortPay && !c.charged && Math.random() < 0.35) {
        c.charged = true;
        c.rest = 3; c.need += 3;
        this.fxNote(c, '💳残高不足 手間+3', '「あれ、残高不足…ちょっとチャージします」（手間+3）', 'dmg', true);
        if (!overflow) break;
        continue;
      }
      if (c.rest <= 0) {
        // 近川さん：世間話で減っていた手間のぶんは、余りとして次の人へ流さない（まろ決定）
        if (c.gossipTaken && total > 0) { const cut = Math.min(total, c.gossipTaken); total -= cut; c.gossipTaken -= cut; if (cut) floatText(`cust-${c.key}`, '💬打ち止め', 'guard'); }
        // 横浜さん：手間をぴったり0にしてお会計するとメンタル+1
        if (total === 0 && CHARS[this.charId] && CHARS[this.charId].smart) { const m = this.charm() === 'pen' ? 3 : 1; this.gainMental(m); floatText('player', `ぴったり！+${m}💗`, 'heal'); }
        // まとめ買いの大家族：さばいた時の余りが2倍
        if (CUSTOMERS[c.id].bigOverflow && total > 0 && overflow) { total *= 2; floatText(`cust-${c.key}`, '余り×2！', 'heal'); this.addLog(`👨‍👩‍👧‍👦 大家族「助かったわ〜！」 余りが2倍（${total}）になって次の人へ`); }
        this.finish(c);
        if (overflow && total > 0 && this.front(1)[0]) Hint.show('overflow');
      }
      if (!overflow) break;
      c = this.front(1)[0];
      // 物忘れおじさん：前の人の余りは受け取らない（ここで止まる）
      if (c && total > 0 && CUSTOMERS[c.id].noOverflowIn) { floatText(`cust-${c.key}`, '🤔あれ？', 'guard'); this.addLog(`🤔 物忘れおじさんで余り（${total}）が止まった`); break; }
    }
  },
  // いいお客さんからのメンタル回復量（扇子の効果もここで）
  goodMental(c) {
    const def = CUSTOMERS[c.id];
    // 岩田舎くんは愛想がないので回復が半分
    // 田外さんは好かれるので回復が2倍
    const ch = CHARS[this.charId];
    const m = (ch.iiHalf ? Math.ceil(def.done.mental / 2) : ch.iiDouble ? def.done.mental * 2 : def.done.mental) + (this.charm() === 'lip' ? 2 : 0);
    if (def.kind === 'good' && this.charm() === 'sensu') { this.waiting().forEach(x => { x.irr = Math.max(0, (x.irr || 0) - 1); }); this.addLog('🪭 扇子でひとあおぎ。みんな少し落ち着いた（イライラ-1）'); }
    return m;
  },
  // 大元さん・横浜さん：顔なじみのいいお客さんは、先頭に来た時点でメンタル回復
  checkGreet() {
    if (!CHARS[this.charId] || !CHARS[this.charId].veteran || this.screen !== 'turn') return false;
    const c = this.front(1)[0];
    if (!c || c.greeted || c.done) return false;
    const def = CUSTOMERS[c.id];
    if (def.kind !== 'good' || !def.done || !def.done.mental || def.done.money) return false;
    c.greeted = true;
    const m = this.goodMental(c);
    this.gainMental(m);
    floatText(`cust-${c.key}`, '顔なじみ！', 'heal');
    this.addLog(`👋 顔なじみの${def.name}「あら、いつもの！」 メンタル+${m}`);
    return true;
  },
  finish(c) {
    if (!c || c.done) return;   // もうお会計・退場した人は数えない（二重カウント防止）
    // Death：最後のボスは二段階目がある（手間が一部戻って、キレるのがさらに早くなる）
    if (this.diff().phase2 && this.isFinalBoss(c) && !c.phase2) {
      c.phase2 = true;
      c.rest = Math.ceil(c.need * 0.4);
      c.irr = 0;
      c.pat = Math.max(1, this.patOf(c) - 1);
      FX.banner('👹 第二形態！', 'まだ終わってなかった…！ 手間が戻ってキレやすくなった');
      popText(`cust-${c.key}`, `👹第二形態 手間+${c.rest}`, 'dmg');
      this.addLog(`${CUSTOMERS[c.id].name}「まだまだぁ！」 第二形態（手間${c.rest}・キレるまで${c.pat}）`);
      return;
    }
    if (this.player.powers.shadow > 0) { this.player.powers.shadow--; if (!this.player.powers.shadow) this.addLog('🔮 影の店員が消えた'); }
    c.done = true;
    c.justPaid = true;
    Sound.play('paid');
    Sound.play('piron');
    FX.burst(`cust-${c.key}`);
    FX.guts();
    this.stats.served++;
    this.stageStat().served++;
    const def = CUSTOMERS[c.id];
    c.gossip = 0;   // 世間話はそのお客さんと一緒に消える（引きつぎなし）
    if (!this.stats.byCust) this.stats.byCust = {};
    this.stats.byCust[c.id] = (this.stats.byCust[c.id] || 0) + 1;
    if (def.kind === 'claim' || def.kind === 'boss') this.stats.claimServed = (this.stats.claimServed || 0) + 1;
    // お弁当だけのOL：「温めますか？」で次のカードのコスト+1
    if (def.warm) { this.nextCostUp = 1; this.fxNote(null, '🍱次のカード コスト+1', `${def.emoji}「温めてください」 次のカードのコスト+1`, 'dmg', true); }
    // 部活帰りの中学生集団：全員さばくとメンタル+2
    if (def.group && !this.queue.some(x => x !== c && x.id === c.id && x.grp === c.grp && !x.done)) {
      this.gainMental(2);
      this.addLog(`${def.emoji}「ありがとうございましたー！」 中学生集団を全員さばいた（メンタル+2）`);
    }
    // 酔っぱらい：1回目のお会計のあと、手間半分で列の最後に並び直す
    if (def.again && !c.again) {
      const need = Math.max(1, Math.ceil(c.need / 2));
      const again = { key: this.nextKey(), id: c.id, need, rest: need, done: false, again: true, pat: this.patFor(c.id), no: c.no };
      this.queue.push(again);
      this.addCame(1);
      this.addLog(`${def.emoji}${def.name}「${def.againSay}」 列の最後に並び直した（手間${need}・来店+1人）`);
      popText(`cust-${c.key}`, '🍺もう1回並ぶ', 'dmg');
      FX.bubble(`cust-${c.key}`, def.againSay, '');
    }
    // 横山：お会計するたびに全員のイライラ-1
    if (CHARS[this.charId] && CHARS[this.charId].legend) this.waiting().forEach(x => { x.irr = Math.max(0, (x.irr || 0) - 1); });
    // 稲荷さん：お会計3人ごとに、となりのレジから応援
    const chief = CHARS[this.charId] && CHARS[this.charId].chief;
    if (chief) {
      this.chiefCount = (this.chiefCount || 0) + 1;
      const every = this.player.powers.chiefEvery || chief.every;
      if (this.chiefCount % every === 0) {
        const queue = this.waiting().filter(x => x !== c);
        const t = queue[1] || queue[0];   // 2人目がいなければ先頭へ（ボス戦・終盤の空振り防止）
        if (t) {
          const keep = this.cardBonus;
          this.cardBonus = 0;
          this.addLog(`となりのレジ「稲荷さん、手伝いまーす！」 ${queue[1] ? '2人目' : '先頭'}に接客${chief.amount + (this.charm() === 'wanshou' ? 2 : 0)}`);
          this.serve(t, chief.amount + (this.charm() === 'wanshou' ? 2 : 0), false);
          this.cardBonus = keep;
        }
      }
    }
    if (def.kind === 'claim') this.stats.claimers++;
    if (CHARS[this.charId] && CHARS[this.charId].learner) this.learn(c, 1);
    if (['claim', 'boss'].includes(def.kind) && this.charm() === 'ame') { this.gainMental(3); this.addLog('🍬 飴ちゃんあげたら機嫌なおった（メンタル+3）'); }
    if (def.kind === 'boss') {
      if (def.mid) this.stats.bossMid = true;
      else if (!this.queue.some(x => isBoss(x) && !x.done && !CUSTOMERS[x.id].mid)) this.stats.boss = true;   // 軍団は全員さばいたら
    }
    // ポイントカード仙人：ほかの人が会計するたびにイライラ
    this.waiting().forEach(x => {
      if (x === c || !x.abil || !x.abil.includes('points')) return;
      const max = this.patOf(x) || 99;
      x.irr = Math.min(max - 1, (x.irr || 0) + 1);
      this.fxNote(x, '🎫イライラ+1', 'ポイントカード仙人：ほかの人のお会計でイライラ+1');
    });
    if (def.done && def.done.money) {
      this.stats.bonus += def.done.money;
      this.addLog(`${def.name}「${def.doneSay}」 給料+${def.done.money}円`);
      FX.bubble(`cust-${c.key}`, def.doneSay, 'happy');
    } else if (def.done && def.done.mental) {
      // 大元さん・横浜さん（顔なじみ）は先頭に来た時点でもらっているので、会計ではもらわない
      const m = c.greeted ? 0 : this.goodMental(c);
      if (m) this.gainMental(m);
      if (def.done.next) this.player.nextBonus += def.done.next;
      this.addLog(`${def.name}「${def.doneSay}」${m ? ` メンタル+${m}` : ''}${def.done.next ? `・次の接客+${def.done.next}` : ''}`);
      FX.bubble(`cust-${c.key}`, def.doneSay, 'happy');
    }
    else if (def.done && def.done.next) {
      this.player.nextBonus += def.done.next;
      this.addLog(`${def.name}「${def.doneSay}」 次の接客+${def.done.next}`);
      FX.bubble(`cust-${c.key}`, def.doneSay, 'happy');
    } else {
      FX.bubble(`cust-${c.key}`, pick(['ありがとう！', 'どうも〜', 'また来るね']), 'happy');
      this.addLog(`${def.name}のお会計完了！`);
    }
  },
  addShield(n) { this.player.shield += n; floatText('player', `+${n}✋`, 'guard'); Sound.play('guard'); Hint.show('shield'); },
  gainGuard(n) { this.player.guard += n; floatText('player', `+${n}🛡️`, 'guard'); Sound.play('guard'); },
  gainMental(n) {
    const p = this.player;
    p.mental = Math.min(p.maxMental, p.mental + n);
    floatText('player', `+${n}💗`, 'mental');
    Sound.play('heal');
  },
  healHp(n) {
    const p = this.player;
    p.hp = Math.min(p.maxHp, p.hp + n);
    floatText('player', `+${n}💪`, 'heal');
    Sound.play('heal');
  },
  addLog(t) { this.log.unshift(t); this.log = this.log.slice(0, 3); this.histLog(t); },
  // 見えにくい効果の発動：対象の近くにポップ＋詳細ログ（log=true なら画面のログにも）
  fxNote(c, pop, text, cls = 'dmg', log = false) {
    popText(c ? `cust-${c.key}` : 'player', pop, cls);
    const who = c ? `${custLabel(c)}：` : '';
    if (log) this.addLog(`${who}${text}`); else this.histLog(`　${who}${text}`);
  },
  // 見返せるログ（シフトごと・最大300行）。画面の3行とは別に、体力・メンタルの増減も残す
  histLog(t) {
    if (!this.fullLog) this.fullLog = [];
    const turn = curShift()[this.turnIdx] ? (curShift()[this.turnIdx].rest ? '休憩' : `ステージ${this.turnIdx + 1}`) : '';
    this.fullLog.push(`${turn ? `[${turn}] ` : ''}${t}`);
    if (this.fullLog.length > 300) this.fullLog.shift();
  },

  // 全員さばけた
  allServed() {
    if (this.tutorial) { Tut.clear(); return; }
    this.addLog('レジが空いた！');
    this.endTurn(true);
  },

  // ステージ終了：残ったお客さんの行動
  // 「もう1枚」を使わない（お勉強のときはメンタル+1）
  skipPick() {
    if (!this.extraPick) return;
    this.extraPick = false;
    this.pickLeft = 0;
    if (this.studyPick) { this.studyPick = false; this.gainMental(1); this.addLog('📗 カーナくん「ここは見て学びます」 メンタル+1'); }
    this.discard.push(...this.hand);
    this.hand = [];
    if (this.screen === 'turn' && !this.busy) this.dealOffer();
    render();
  },
  async endTurn(skipConfirm = false) {
    if (this.busy && !skipConfirm) return;
    // 同じステージの終了が2回走らない（ダブルスキャンなどで「レジが空いた」が2回来ても1回だけ）
    if (this.stageOver) return;
    this.stageOver = true;
    if (this.extraPick && this.studyPick) { this.studyPick = false; this.extraPick = false; this.gainMental(1); }
    this.extraPick = false;
    this.busy = true;
    this.discard.push(...this.hand, ...(this.benched || []));
    this.hand = [];
    this.benched = [];
    this.target = null;
    render();
    const p = this.player;
    if (this.challenge) {
      if (this.waiting().length === 0) {
        this.stats.bonus += this.challenge.money;
        this.addLog(`${this.challenge.ok || '店長「いい接客だね！」'} 給料+${this.challenge.money}円`);
        Sound.play('rank');
      } else {
        this.addLog(this.challenge.ng || '店長「うーん、まだまだだね」');
        if (this.challenge.fail) this.loseMental(this.challenge.fail);
      }
      this.challenge = null;
      render();
      await wait(600);
    }
    if (typeof Dev !== 'undefined') Dev.before(this, '⏹️ ステージ終了（残ったお客さんの文句）');
    for (const c of this.waiting()) {
      await wait(500);
      const def = CUSTOMERS[c.id];
      const left = (c.mood ? c.mood.left : def.left) || {};
      const say = c.mood ? c.mood.say : def.say;
      this.addLog(`${def.name}「${say}」`);
      if (p.shield > 0 && (left.hp || left.mental)) {
        p.shield--;
        floatText('player', 'ちょっと待って！', 'guard');
        FX.bubble(`cust-${c.key}`, 'しょうがないなぁ', 'happy');
        Sound.play('guard');
        this.addLog(`${def.name}は待ってくれた`);
        c.done = true; c.left = true; c.justLeft = true;
        this.stageStat().left++;
        render();
        continue;
      }
      FX.bubble(`cust-${c.key}`, say, left.hp || left.mental ? 'angry' : '');
      this.takeHit(left);
      // 買い忘れおっちゃん：取りに行っているあいだレジが止まる
      if (def.stall) { this.stall = Math.max(this.stall || 0, def.stall); this.addLog(`${def.emoji}レジが止まった…次の${def.stall}ステージ、最初の接客カードが空振りになる`); }
      c.done = true;
      c.left = true;
      c.justLeft = true;
      this.stageStat().left++;
      render();
      if (p.hp <= 0) {
        if (typeof Dev !== 'undefined') Dev.after(this);
        await wait(600);
        this.endShift(true);
        return;
      }
    }
    if (typeof Dev !== 'undefined') Dev.after(this);
    this.stageSummary();
    // ステージ終了時にメンタル回復
    const regen = MENTAL_REGEN + ((this.ff && this.ff.regen) || 0) + (this.charm() === 'enedori' ? 2 : 0) + (CHARS[this.charId].regenPlus || 0) + (p.powers.regen || 0) + (curLevel() >= 20 ? 1 : 0) + (curLevel() >= 35 ? 1 : 0);   // Lv20・35で+1ずつ
    p.mental = Math.min(p.maxMental, p.mental + regen);
    floatText('player', `+${regen}💗`, 'mental');
    render();
    await wait(500);
    if (this.turnIdx >= curShift().length - 1) { this.endShift(false); return; }
    this.makeReward();
  },

  // ---------- 本日の評価 ----------
  endShift(fainted) {
    if (this.tutorial) { Tut.faint(); return; }
    if (this.shiftEnded) return;   // 倒れた判定が2か所から来ても結果は1回だけ
    this.shiftEnded = true;
    this.returnBagItem();
    const st = this.stats;
    // 詳細ログ：最後のステージの集計と、結果画面に出す数字（ステージ合計と一致するか）
    if (fainted && this.screen === 'turn') {
      const w = this.waiting().length;
      this.stageSummary(`（ここで倒れた${w ? `・まだ並んでいた${w}人` : ''}）`);
    }
    if (typeof Dev !== 'undefined') {
      const stg = Object.entries(st.stg || {}).sort((a, b) => a[0] - b[0]);
      const ss = stg.reduce((a, [, v]) => a + v.served, 0), sc = stg.reduce((a, [, v]) => a + v.came, 0);
      Dev.note(this, `🏁 結果画面：お会計 ${st.served} / ${st.came} 人 ｜ ステージ合計 ${ss} / ${sc} 人（${stg.map(([i, v]) => `S${+i + 1}:${v.served}/${v.came}`).join(' ')}）${ss === st.served && sc === st.came ? ' ✅一致' : ' ⚠️ズレあり'}`);
    }
    const rate = Math.max(0, (st.came ? Math.round((st.served / st.came) * 100) : 0) - (st.ratePenalty || 0));
    let rank = 'D';
    let bossReward = null;
    let rankHint = '';
    if (!fainted) {
      for (const r of RANKS) {
        if (rate >= r.rate) { rank = r.rank; break; }
      }
      const i = BASE_RANKS.indexOf(rank);
      // 伝説のクレーマーをさばくたびに1段階アップ、店長に任せるたびに1段階ダウン
      const steps = (st.boss ? 1 : 0) + (st.bossMid ? 1 : 0) - (st.bossSkips || 0);
      rank = BASE_RANKS[Math.max(0, Math.min(BASE_RANKS.length - 1, i - steps))];
      // SS・SSS：Sのうえで条件を満たすと上がる（バイトレベルで解禁）
      if (rank === 'S') {
        const p = this.player;
        const ok = (u) => curLevel() >= u.lv && rate >= u.rate && p.hp >= Math.ceil(p.maxHp * u.hpRate) && (!u.boss || st.boss)
          && (!u.noSkip || !st.bossSkips) && (!u.noDmg || !st.hpLost) && (!u.noSnap || !st.snaps);
        let nx = null;
        for (const u of RANK_UP) {
          if (ok(u)) { rank = u.rank; continue; }
          nx = u; break;
        }
        // 次のランクまでのヒント
        if (nx) rankHint = curLevel() >= nx.lv ? `${nx.rank}の条件：Sで、${nx.desc}` : `バイトLv${nx.lv}で評価「${nx.rank}」が解禁`;
      }
    }
    // 伝説のクレーマーをさばいたらレアカード
    if (st.boss || st.bossMid) {
      // バイトレベルに関係なく、このキャラが使えるレアカードから1枚
      const rares = Object.keys(CARDS).filter(k => CARDS[k].rarity === 'rare' && (!CARDS[k].char || CARDS[k].char === this.charId) && !this.deck.some(c => c.id === k));
      if (rares.length) {
        bossReward = pick(rares); this.deck.push(makeCard(bossReward));
        if (MODES[this.mode].days === 1) Save.data.bossStock = bossReward;   // 次の単発シフトに持ち込み（1枚まで・上書き）
      }
    }
    const lines = [
      ['基本給', fainted ? Math.floor(WAGE.base / 2) : WAGE.base],
      [`お会計 ${st.served}人`, st.served * WAGE.perServe],
      [`クレーマー対応 ${st.claimers}人`, st.claimers * WAGE.perClaimer],
    ];
    const bn = this.finalBossDef().name;
    if (st.bossMid) lines.push([`${bn}（下見）撃退`, WAGE.bossMid]);
    if (st.boss) lines.push([`${bn}撃退`, WAGE.boss]);
    if (st.bonus) lines.push(['イベントボーナス', st.bonus]);
    if (WAGE.rankBonus[rank]) lines.push([`ランク${rank}ボーナス`, WAGE.rankBonus[rank]]);
    if (this.charm() === 'kakeibo') {
      const sub = lines.reduce((s, [, v]) => s + v, 0);
      lines.push(['📔 家計簿でやりくり', Math.round(sub * 0.15)]);
    }
    if (this.charm() === 'koutsuuhi') {
      const sub = lines.reduce((s, [, v]) => s + v, 0);
      lines.push(['🧾 交通費の精算', Math.round(sub * 0.15)]);
    }
    if (this.stats.wageUp) {
      const sub = lines.reduce((s, [, v]) => s + v, 0);
      lines.push(['😊 店長ごきげん手当', Math.round(sub * this.stats.wageUp)]);
    }
    if (this.night && !fainted) {
      const sub = lines.reduce((s, [, v]) => s + v, 0);
      lines.push(['🌙 深夜手当', Math.round(sub * NIGHT.wage)]);
    }
    // 📅 今日のお題
    let dailyRes = null;
    const dr = this.dailyRule();
    if (dr) {
      const ok = !fainted && RANK_ORDER.indexOf(rank) <= RANK_ORDER.indexOf(dr.minRank || 'B') && (!dr.mustBoss || st.boss);
      const first = ok && Save.data.dailyDone !== this.daily.date;
      dailyRes = { ok, first, rule: dr };
      if (first) lines.push([`📅 今日のお題クリア（${dr.name}）`, DAILY.reward]);
    }
    const dfNow = this.diff();
    if (dfNow.pay > 1) {
      const sub = lines.reduce((s, [, v]) => s + v, 0);
      lines.push([`🎚️ ${dfNow.name}手当（×${dfNow.pay}）`, Math.round(sub * (dfNow.pay - 1))]);
    }
    const wage = lines.reduce((s, [, v]) => s + v, 0);
    this.money += wage;
    Save.data.coins = (Save.data.coins || 0) + wage;   // 所持金はずっと貯まる
    // 経験値
    const beforeLv = curLevel();
    const xp = Math.round((st.served + RANK_XP[rank]) * (this.night && !fainted ? NIGHT.xp : 1) * this.diff().pay);
    Save.data.xp += xp;
    Save.fix();
    const charBefore = charLv(this.charId);
    Save.data.charXp[this.charId] = charXp(this.charId) + Math.round(xp * CHAR_XP_RATE);
    const charAfter = charLv(this.charId);
    Save.data.plays++;
    // 成績の記録
    const rec = Save.data.rec;
    const cr = rec.chars[this.charId] = rec.chars[this.charId] || { shifts: 0, served: 0, faints: 0, boss: {}, best: null, ranks: {} };
    rec.shifts++; cr.shifts++;
    rec.served += st.served; cr.served += st.served;
    rec.claims += st.claimServed || 0;
    if (fainted) { rec.faints++; cr.faints++; }
    else {
      cr.ranks[rank] = (cr.ranks[rank] || 0) + 1;
      if (!cr.best || RANK_ORDER.indexOf(rank) < RANK_ORDER.indexOf(cr.best)) cr.best = rank;
      if (!rec.bestRank || RANK_ORDER.indexOf(rank) < RANK_ORDER.indexOf(rec.bestRank)) rec.bestRank = rank;
      if (this.night) rec.nights++;
    }
    for (const [k, n] of Object.entries(st.byCust || {})) rec.cust[k] = (rec.cust[k] || 0) + n;
    if (st.boss) {
      const bk = this.finalBossDef().ids[0];
      rec.boss[bk] = (rec.boss[bk] || 0) + 1;
      cr.boss[bk] = (cr.boss[bk] || 0) + 1;
    }
    const days0 = MODES[this.mode].days;
    if (days0 > 1 && !fainted && this.day >= days0 - 1) rec.weeks++;
    if (dailyRes && dailyRes.first) { rec.dailyClears++; Save.data.dailyDone = this.daily.date; }
    const achNew = checkAchievements({ fainted, hpLost: st.hpLost || 0 }, wage);
    if (!Save.data.best || RANK_ORDER.indexOf(rank) < RANK_ORDER.indexOf(Save.data.best)) Save.data.best = rank;
    Save.store();
    const afterLv = curLevel();
    Object.values(CHARS).filter(c => c.unlockLv && c.unlockLv > beforeLv && c.unlockLv <= afterLv)
      .forEach(c => wait(900).then(() => FX.banner(`🎉 ${c.name}が加入！`, '部屋が増えたよ')));
    const unlocked = Object.keys(CARDS).filter(k => {
      const d = CARDS[k];
      return (d.lv || 1) > beforeLv && (d.lv || 1) <= afterLv && (!d.char || d.char === this.charId);
    });
    this.history.push({ day: this.day, rank, wage });
    const days = MODES[this.mode].days;
    // Death クリア：LRを3択から1個（何回でも・上限なし）
    const lrChoice = this.diff().death && !fainted ? shuffle(GACHA.pool.LR.slice()).slice(0, 3) : null;
    this.result = { fainted, rate, rank, lines, wage, xp, beforeLv, afterLv, unlocked, bossReward, charBefore, charAfter, lrChoice, lrPicked: null, diffName: this.diff().name,
      bossNote: [st.bossMid ? '下見のボスを撃退！評価1段階アップ' : '', st.boss ? `${this.finalBossDef().name}を撃退！評価1段階アップ` : '',
        st.inspect ? `覆面調査員のチェックでお会計率-${st.inspect}%` : '',
        st.bossSkips ? `店長に${st.bossSkips}回任せたので評価${st.bossSkips}段階ダウン` : ''].filter(Boolean).join('・'),
      achNew, daily: dailyRes, rankHint,
      weekOver: fainted || this.day >= days - 1, comment: fainted ? '体力の限界…早退しました' : RANKS.find(r => r.rank === rank).comment };
    this.screen = 'result';
    render();
    // クリア（D以外）は店員がぴょんぴょん喜ぶ、Dや早退はしょんぼり。演出が「なし」のときは今までどおりの音
    Sound.play(moodAnimated(this.result) ? (moodClear(this.result) ? 'yay' : 'sad') : rank === 'D' ? 'fail' : 'rank');
  },
  pickLR(id) {
    const r = this.result;
    if (!r || !r.lrChoice || r.lrPicked || !r.lrChoice.includes(id)) return;
    Bag.add(id);
    r.lrPicked = id;
    Save.store();
    Sound.play('rank');
    if (!this.fast) FX.superFlash();
    render();
  },
  afterResult() {
    if (this.result && this.result.lrChoice && !this.result.lrPicked) { toast('LRアイテムを1つ選んでね'); return; }
    if (this.result.weekOver) {
      if (MODES[this.mode].days > 1) { this.screen = 'weekend'; render(); return; }
      this.toTitle();
      return;
    }
    this.openShop();
  },

  // ---------- ショップ（1週間モード） ----------
  openShop() {
    const items = [];
    let guard = 0;
    while (items.length < SHOP.count && guard++ < 200) {
      const rarity = Math.random() < 0.3 ? 'rare' : 'common';
      const pool = this.cardPool(rarity);
      if (!pool.length) continue;
      const id = pick(pool);
      if (!items.some(x => x.id === id)) items.push({ id, price: SHOP.price[rarity], sold: false });
    }
    this.shop = { items, goods: this.rollGoods(), removed: false, removing: false, rerolls: 0 };
    this.screen = 'shop';
    render();
  },
  buy(i) {
    const it = this.shop.items[i];
    if (it.sold) return;
    if (this.money < it.price) { toast('お金が足りない…'); return; }
    this.money -= it.price;
    it.sold = true;
    Sound.play('buy');
    this.deck.push(makeCard(it.id));
    render();
  },
  // アイテムの品ぞろえ（SHOP.goods 個、1つは日替わりセールで半額）
  rollGoods() {
    const goods = shuffle(itemPool(curLevel())).slice(0, SHOP.goods).map(id => ({ id, price: ITEMS[id].price, sold: false }));
    if (goods.length) { const g = pick(goods); g.sale = true; g.price = Math.floor(g.price / 2 / 10) * 10; }
    return goods;
  },
  rerollGoods() {
    const cost = SHOP.goodsReroll;
    if (this.money < cost) { toast('お金が足りない…'); return; }
    this.money -= cost;
    this.shop.goods = this.rollGoods();
    this.shop.rerolls++;
    Sound.play('buy');
    render();
  },
  buyItem(i) {
    const it = this.shop.goods[i];
    if (it.sold) return;
    if (this.items.length >= itemSlots(curLevel())) { toast(`アイテムは${itemSlots(curLevel())}個までしか持てない`); return; }
    if (this.money < it.price) { toast('お金が足りない…'); return; }
    this.money -= it.price;
    it.sold = true;
    this.giveItem(it.id);
    Sound.play('buy');
    render();
  },
  startRemove() {
    if (this.shop.removed) return;
    if (this.money < SHOP.removePrice) { toast('お金が足りない…'); return; }
    this.shop.removing = !this.shop.removing;
    render();
  },
  shopRemove(cardUid) {
    if (!this.shop.removing) return;
    const c = this.deck.find(x => x.uid === cardUid);
    if (!c) return;
    askConfirm('カードを外しますか？', `「${CARDS[c.id].name}」をデッキから外します（${SHOP.removePrice.toLocaleString()}円）。取り消しはできません。`, '外す', () => {
      this.money -= SHOP.removePrice;
      this.deck = this.deck.filter(x => x.uid !== cardUid);
      this.shop.removing = false;
      this.shop.removed = true;
      render();
    });
  },
  nextDay() {
    this.day++;
    this.startShift();
  },

  // ---------- 報酬 ----------
  makeReward(title = null) {
    const commons = this.cardPool('common');
    const rares = this.cardPool('rare');
    const rareChance = 0.04 + this.turnIdx * 0.01;   // 1枠ごとのレア率（4%→最大11%）
    const choices = [];
    let guard = 0;
    while (choices.length < 3 && guard++ < 100) {
      const pool = Math.random() < rareChance && rares.length ? rares : commons;
      const c = pick(pool);
      if (!choices.includes(c)) choices.push(c);
    }
    let item = null;
    // 次が最後のボス戦なら、ひと息ついてアイテムを1つ必ずもらえる
    const bossGift = !title && curShift()[this.turnIdx + 1] && curShift()[this.turnIdx + 1].boss;
    if (!title && !bossGift && Math.random() < ITEM_DROP_CHANCE) {
      item = pick(itemPool(curLevel()));
      if (!this.giveItem(item)) { this.pendingItem = item; item = null; }   // いっぱい → 入れかえを選ぶ
    }
    // ボス前のひと息：アイテム1個か、体力・メンタル回復を選ぶ
    const gift = bossGift ? { item: pick(itemPool(curLevel())), chosen: null } : null;
    this.reward = { choices, title, item, gift };
    this.screen = 'reward';
    render();
  },
  takeBossGift(kind) {
    const gf = this.reward && this.reward.gift;
    if (!gf || gf.chosen) return;
    gf.chosen = kind;
    Sound.play('buy');
    if (kind === 'item') {
      if (this.giveItem(gf.item)) this.addLog(`☕ ボス前のひと息：${ITEMS[gf.item].icon}${ITEMS[gf.item].name}をもらった`);
      else this.pendingItem = gf.item;   // いっぱい → 入れかえを選ぶ（やめてもOK）
    } else {
      const p = this.player;
      p.hp = Math.min(p.maxHp, p.hp + BOSS_BREAK.hp);
      p.mental = Math.min(p.maxMental, p.mental + BOSS_BREAK.mental);
      this.addLog(`☕ ボス前のひと息：体力+${BOSS_BREAK.hp}・メンタル+${BOSS_BREAK.mental}`);
    }
    render();
  },
  takeReward(id) {
    if (this.reward && this.reward.gift && !this.reward.gift.chosen) { toast('先に「ボス前のひと息」を選んでね'); return; }
    if (id) {
      Sound.play('buy');
      const card = makeCard(id);
      this.deck.push(card);
      this.discard.push({ ...card });
    }
    this.nextTurn();
  },
  nextTurn() {
    this.turnIdx++;
    this.startTurn();
  },

  // ---------- 休憩 ----------
  // 基本：体力回復＋デッキ整理（任意で1枚外せる）。そのあと行動を1つ選ぶ
  enterRest() {
    const p = this.player;
    const before = p.hp;
    p.hp = this.bring === 'hahaonigiri' ? p.maxHp : Math.min(p.maxHp, p.hp + REST.baseHp + (this.bring === 'suitou' ? BRING_SUITOU_HP : 0) + ((this.ff && this.ff.restHp) || 0) + (curLevel() >= 20 ? 2 : 0));
    this.restInfo = { healed: p.hp - before, removed: null, item: null, plan: null };
    // 休憩の差し入れ：アイテムを1つ必ずもらえる（いっぱいなら入れかえを選ぶ）
    const gift = pick(itemPool(curLevel()));
    this.restInfo.item = gift;
    if (!this.giveItem(gift)) this.pendingItem = gift;
    this.screen = 'rest';
    render();
  },
  // 休憩の作戦：後半に向けた準備を1つ選ぶ（休憩ごとに1回）
  restPlan(kind) {
    if (!this.restInfo || this.restInfo.plan) return;
    this.restInfo.plan = kind;
    if (kind === 'claim') this.planClaim = true;
    if (kind === 'stamina') this.planStamina = true;
    if (kind === 'focus') this.planFocus = true;
    render();
  },
  restRemove(cardUid) {
    if (this.restInfo.removed) return;
    const c = this.deck.find(x => x.uid === cardUid);
    if (!c) return;
    askConfirm('カードを外しますか？', `「${CARDS[c.id].name}」をデッキから外します。取り消しはできません。`, '外す', () => {
      this.deck = this.deck.filter(x => x.uid !== cardUid);
      for (const pile of ['drawPile', 'discard', 'hand']) this[pile] = this[pile].filter(x => x.uid !== cardUid);
      this.restInfo.removed = c.id;
      render();
    });
  },
  restAction(kind) {
    const p = this.player;
    const a = REST.actions[kind];
    if (this.restInfo.acted && this.restInfo.acted.includes(kind)) return;
    if (a.hp) p.hp = Math.min(p.maxHp, p.hp + a.hp);
    if (a.mental) p.mental = Math.min(p.maxMental, p.mental + a.mental);
    // シフト表：休憩の行動をもう1つ選べる（雑談を選ぶと休憩おわり）
    if (this.restBonus && !a.card) {
      this.restBonus = 0;
      this.restInfo.acted = [kind];
      this.addLog(`📋 シフト表のおかげで、もう1つ行動できる！`);
      render();
      return;
    }
    this.restBonus = 0;
    // 休憩明けは山札を引き直す
    this.drawPile = shuffle([...this.drawPile, ...this.discard, ...this.hand]);
    this.discard = []; this.hand = [];
    if (a.card) { this.makeReward('雑談で仲良くなった！カードを1枚もらおう'); return; }
    this.nextTurn();
  },
};

// ===== 演出 =====
// お客さんの表示名（同じタイプが複数いるときは ①② を付ける）
function custLabel(c, list = (typeof G !== 'undefined' && G.queue) || []) {
  const d = CUSTOMERS[c.id];
  const dup = c.no > 1 || list.filter(x => x.id === c.id).length > 1;
  return `${d.emoji}${d.name}${c.no && dup ? custNo(c.no) : ''}`;
}
function custNo(n) { return n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : `(${n})`; }

// 確認ダイアログ（ブラウザの confirm はアプリ内で出ないことがあるので自前）
function askConfirm(title, text, yes, onYes) {
  const old = document.getElementById('askconfirm');
  if (old) old.remove();
  const w = document.createElement('div');
  w.id = 'askconfirm';
  w.className = 'modal';
  w.innerHTML = `<div class="modal-in askbox"><h3>⚠️ ${esc(title)}</h3><p>${esc(text)}</p><div class="rowbtns"><button class="btn ghost" data-a="no">やめる</button><button class="btn danger" data-a="yes">${esc(yes)}</button></div></div>`;
  w.addEventListener('click', e => {
    const a = e.target.closest('[data-a]');
    if (!a && e.target !== w) return;
    w.remove();
    if (a && a.dataset.a === 'yes') onYes();
  });
  document.body.appendChild(w);
}
// 効果のポップ：画面の描き直しで消えないように、body の上に重ねて出す（同じ場所で重なったら少しずらす）
const PopLayer = { live: {} };
function popText(targetId, text, cls = 'dmg') {
  requestAnimationFrame(() => {
    if (G.screen !== 'turn') return;
    const el = document.getElementById(targetId);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const n = PopLayer.live[targetId] = (PopLayer.live[targetId] || 0) + 1;
    const f = document.createElement('div');
    f.className = `fxpop ${cls}`;
    f.textContent = text;
    f.style.left = `${r.left + r.width / 2}px`;
    f.style.top = `${Math.max(4, r.top + 4 + (n - 1) * 22)}px`;
    document.body.appendChild(f);
    setTimeout(() => { f.remove(); PopLayer.live[targetId] = Math.max(0, (PopLayer.live[targetId] || 1) - 1); }, 1700);
  });
}
function floatText(targetId, text, cls) {
  requestAnimationFrame(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const f = document.createElement('div');
    f.className = `float ${cls}`;
    f.textContent = text;
    el.appendChild(f);
    setTimeout(() => f.remove(), 900);
  });
}
function shake(targetId) {
  requestAnimationFrame(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
  });
}
// 初めての時だけ出る一言ヒント（タップで閉じる・1つずつ順番に）
const HINTS = {
  skill: '必殺を使ってもステージは終わらないよ。そのままカードを続けて使える（必殺は1ステージ1回）',
  refill: 'カードを1枚使うと、残りの手札は捨て札へ。山札から新しい3枚が自動で配られるよ（「手札に残る」カードは残る）',
  cut: '🏃このステージは割り込み客がいる！最初は並んでいないけど、カードを何枚か使うと急に先頭に割り込んでくるよ',
  shield: '✋ふせぐ＝お客さんの文句（体力・メンタルが減る）を1回なかったことにする。キレた時、またはステージ終了で残ったお客さんが文句を言って帰る時に1回ずつ使われる。今使ったカードでキレても、ちゃんとふせげるよ（次のステージには消える）',
  more: '🃏「手札+1枚」は、次に配られる選択肢が1枚増えるってこと（3枚→4枚）。重ねればもっと増えるよ',
  earphone: '🎧「聞いてない」は岩田舎くんのイヤホン片耳の効果。キレられても文句を聞き流して、メンタルが減らない（体力のダメージは受ける）',
  hppay: '💪 メンタルが足りない分は、体力で払ったよ（無理して働く）。カードに「💪-1」と出ているのが体力で払う分。体力が0になる使い方はできないよ',
  pinch: '✨ 光っている持ち物は「今使うと効く」合図。1回きりだから、ピンチのときは遠慮なく使おう',
  overflow: '💡 接客であまった分は、次のお客さんに流れるよ（オーバーフロー）。手間3の人に接客5なら、残り2は2人目へ',
};
const Hint = {
  queue: [],
  el: null,
  show(key) {
    if (G.tutorial) { G.tutorial.flags[key] = 1; return; }   // 研修では説明パネルが代わり（ステップの判定に使う）
    if (G.fast || !HINTS[key] || Save.data.hints[key]) return;
    Save.data.hints[key] = 1;
    Save.store();
    this.queue.push(HINTS[key]);
    if (!this.el) this.next();
  },
  next() {
    const msg = this.queue.shift();
    if (!msg) { this.el = null; return; }
    const el = document.createElement('div');
    el.className = 'hintpop';
    el.innerHTML = `<b>💡はじめてメモ</b>${esc(msg)}<small>タップで閉じる</small>`;
    const close = () => { if (this.el !== el) return; el.remove(); clearTimeout(t); this.next(); };
    el.addEventListener('click', close);
    const t = setTimeout(close, 6500);
    document.body.appendChild(el);
    this.el = el;
  },
};

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1200);
}

// ===== 描画 =====
const DEST_LABEL = { stay: '↩ 使っても残る', deck: '🔁 山札に戻る', gone: '✖ 使うと消える', stage: '⏸ ステージ中は除外' };
const TYPE_NAME = { serve: '接客', guard: '守り', support: 'サポート', power: '心得', skill: 'スキルカード' };

function cardHTML(id, attrs = '', extraCls = '', hpPay = 0, costOverride = null, note = '') {
  const d = CARDS[id] || SKILL_CARDS[id];
  const cost = costOverride !== null ? costOverride : d.cost;
  return `<div class="card ${d.type} ${d.rarity} ${d.awake ? 'awake' : ''} ${extraCls}" data-lp="card:${id}" ${attrs}>
    <div class="cost ${cost < d.cost ? 'down' : ''}">${cost}</div>
    ${hpPay ? `<div class="hptag">💪-${hpPay}</div>` : ''}
    <div class="cname">${esc(d.name)}</div>
    <div class="ctype">${d.awake ? '🌟覚醒' : TYPE_NAME[d.type]}</div>
    <div class="ctext">${esc(d.text).replace(/\n/g, '<br>')}</div>
    ${DEST_LABEL[d.dest] ? `<div class="dest dest-${d.dest}">${DEST_LABEL[d.dest]}</div>` : ''}
    ${note}
  </div>`;
}
// 接客の内訳（例：接客 3+2+1=6）。手札のカードの下に出す
function serveNote(d) {
  if (!G.player || !(d.type === 'serve' || d.type === 'skill')) return '';
  const parts = G.bonusParts(d);
  const mx = G.turnMult(), dbl = mx > 1;
  if (!parts.length && !dbl) return '';
  const nums = [...String(d.text).matchAll(/接客(\d+)/g)].map(m => +m[1]);
  const sum = parts.reduce((a, x) => a + x.n, 0);
  const why = parts.map(x => `${x.label}${x.n > 0 ? '+' : ''}${x.n}`).join('・') + (dbl ? `・×${mx}` : '');
  const sgn = (n) => (n >= 0 ? '+' : '') + n;
  const body = nums.length === 1
    ? (dbl ? `(${nums[0]}${parts.map(x => sgn(x.n)).join('')})×${mx}=${(nums[0] + sum) * mx}` : `${nums[0]}${parts.map(x => sgn(x.n)).join('')}=${nums[0] + sum}`)
    : `${sum ? `各${sgn(sum)}` : ''}${dbl ? `×${mx}` : ''}`;
  return `<div class="snote" title="${esc(why)}">接客 ${body}</div>`;
}

function effectText(def, c) {
  const parts = [];
  if (c && c.mood) parts.push(`<span class="mood">今日は「${esc(c.mood.label)}」</span>`);
  const left = c && c.mood ? c.mood.left : def.left;
  if (left) {
    const l = [];
    if (left.hp) l.push(`💪-${left.hp}`);
    if (left.mental) l.push(`💗-${left.mental}`);
    if (l.length) parts.push(`<span class="bad">残すと ${l.join(' ')}</span>`);
  }
  if (def.cut) parts.push('<span class="bad">列に割り込む</span>');
  if (def.bigOverflow) parts.push('<span class="good">さばくと余りが2倍で次へ</span>');
  if (def.phone) parts.push(`<span class="bad">${c && c.phoneOff ? 'スマホをしまった' : c && c.halfUsed ? 'スマホに夢中（注意できる）' : '最初の接客は半分・注意でスマホをしまう'}</span>`);
  if (def.spread) parts.push('<span class="bad">キレると前後の人もイライラ+1</span>');
  if (def.noOverflowIn) parts.push('<span class="bad">前の人の余りを受け取らない</span>');
  if (def.noGossip) parts.push('<span class="bad">世間話が付かない</span>');
  if (def.noType) parts.push('<span class="bad">タイプ別のボーナスが効かない</span>');
  if (def.snack) parts.push('<span class="bad">たまにお菓子追加（手間+2）</span>');
  if (def.shortPay) parts.push('<span class="bad">たまに残高不足（手間+3）</span>');
  if (def.warm) parts.push('<span class="bad">会計で次のカードのコスト+1</span>');
  if (def.group) parts.push(`<span class="good">${def.group}人組・全員さばくと💗+2</span>`);
  if (def.stall) parts.push(`<span class="bad">残すと次の${def.stall}ステージ最初の接客が空振り</span>`);
  if (def.arrive) parts.push(`<span class="bad">来ただけで💗-${def.arrive.mental}</span>`);
  if (def.again) parts.push(`<span class="bad">${c && c.again ? '2回目（今度こそ帰る）' : '会計しても並び直す'}</span>`);
  if (c && c.abil) c.abil.forEach(a => parts.push(`<span class="bad">${esc(BOSS_ABIL[a])}</span>`));
  if (def.done) {
    const d = [];
    if (def.done.mental) { const ch = CHARS[G.charId] || {}; d.push(`💗+${ch.iiHalf ? Math.ceil(def.done.mental / 2) : ch.iiDouble ? def.done.mental * 2 : def.done.mental}`); }
    if (def.done.next) d.push(`次の接客+${def.done.next}`);
    if (def.done.money) d.push(`給料+${def.done.money}円`);
    const vet = def.kind === 'good' && def.done.mental && !def.done.money && (CHARS[G.charId] || {}).veteran;
    parts.push(`<span class="good">${vet ? (c && c.greeted ? '顔なじみ（もらった）' : '先頭に来たら') : '会計で'} ${d.join(' ')}</span>`);
  }
  return parts.join('');
}

// イライラゲージ（たまると、その場で文句を言われる）
// 手札のすぐ上に出す「いまの先頭のお客さん」の帯
function frontBand(c) {
  if (!c) return '<div class="frontband empty">列にお客さんはいない</div>';
  if (G.blackout) return `<div class="frontband"><span class="fbemo">👤</span><span class="fbname">先頭：？？？（停電中）</span><span class="fbst">🧾残り${c.rest}/${c.need}</span></div>`;
  const def = CUSTOMERS[c.id];
  const left = c.mood ? c.mood.left : def.left;
  const l = [];
  if (left && left.hp) l.push(`💪-${left.hp}`);
  if (left && left.mental) l.push(`💗-${left.mental}`);
  const max = G.patOf(c);
  const irr = c.irr || 0;
  return `<div class="frontband ${def.kind}">
    <span class="fbemo">${def.emoji}</span>
    <span class="fbname">先頭：${esc(def.name)}</span>
    <span class="fbst">🧾残り${c.rest}/${c.need}</span>
    ${max ? (() => { const u = G.cardsUntilSnap(c); return `<span class="fbst ${u <= 1 ? 'danger' : ''}">😤あと${u}枚でキレる</span>`; })() : ''}
    ${l.length ? `<span class="fbst bad">残すと${l.join('')}</span>` : ''}
    ${CHARS[G.charId].learner && G.learned[G.kindGroup(c)] ? `<span class="fbst learnt">📗接客+${G.learned[G.kindGroup(c)]}</span>` : ''}
  </div>`;
}

// 2枚に1回たまるお客さんか
function total0(c) { const def = CUSTOMERS[c.id]; return !(['claim', 'boss'].includes(def.kind) && !(G.charm() === 'nafuda' && def.kind === 'claim')) && CHARS[G.charId].irrEvery !== 1; }
function irrGauge(c, mini = false) {
  const def = CUSTOMERS[c.id];
  const max = G.patOf(c);
  if (!max) return '';
  const n = c.irr || 0;
  const until = G.cardsUntilSnap(c);
  if (mini) return `<div class="irrmini ${until <= 1 ? 'danger' : ''}" title="あと${until}枚でキレる">あと${until}</div>`;
  // ゲージは「キレるまでのカード枚数」で表す（小さい表示・先頭の帯と同じ数字）
  const total = total0(c) ? max * IRR_EVERY : max;
  const pct = Math.max(0, Math.min(100, Math.round((1 - until / Math.max(1, total)) * 100)));
  return `<div class="irr ${until <= 1 ? 'danger' : ''}" title="イライラ ${n}/${max}"><span>😤</span><b class="irrbar"><i style="width:${pct}%"></i></b><em>あと${until}枚でキレる</em></div>`;
}

// 後ろのお客さんの残り手間（小さく）
function restMini(c) {
  const low = c.rest < c.need;
  return `<div class="restmini ${low ? 'hit' : ''}">🧾${c.rest}/${c.need}</div>`;
}
function bar(cur, max, cls) {
  const pct = Math.max(0, Math.min(100, (cur / max) * 100));
  return `<div class="bar ${cls}"><div class="fill" style="width:${pct}%"></div><span>${cur}/${max}</span></div>`;
}

function topbar() {
  const p = G.player;
  const t = Math.min(G.turnIdx + 1, curShift().length);
  return `<div class="topbar">
    <span>💪 ${p.hp}/${p.maxHp}</span>
    <span>💗 ${p.mental}/${p.maxMental}</span>
    <span>${G.tutorial ? '🔰研修' : G.dayLabel()} ${t}/${curShift().length}</span>
    ${MODES[G.mode].days > 1 ? `<span>💴${G.money}</span>` : ''}
    <button class="btn small" onclick="showDeck()">🃏${G.deck.length}</button>
    ${muteBtn()}
    <button class="btn small pausebtn" onclick="G.paused = true; G.pauseQuit = false; render()" ${G.busy && !G.event ? 'disabled' : ''} title="一時停止">⏸</button>
  </div>`;
}
// 結果画面の店員ドット絵アニメ（40×40の4コマ横並び）
//   クリア（D以外・早退なし）：img/dot/yay/キャラキー.png（ぴょんぴょんバンザイ）
//   Dや早退：img/dot/sad/キャラキー.png（しょんぼり）
function moodOn(r) { return !!r && !!(CHARS[G.charId] || {}).icon; }
function moodClear(r) { return !r.fainted && r.rank !== 'D'; }
function moodAnimated(r) { return moodOn(r) && FX.k() > 0; }
function moodHTML(r) {
  const kind = moodClear(r) ? 'yay' : 'sad';
  const label = kind === 'yay' ? 'よろこんでいる' : 'しょんぼりしている';
  return `<div class="${kind} ${moodAnimated(r) ? '' : 'still'}" style="background-image:url('img/dot/${kind}/${G.charId}.png')" role="img" aria-label="${esc(CHARS[G.charId].name)}が${label}"></div>`;
}

// キャラのアイコン（絵があれば絵、なければ絵文字）
function charIcon(ch, cls) {
  return ch.icon ? `<img class="${cls} icon" src="${ch.icon}" alt="${esc(ch.name)}">` : `<span class="${cls}">${ch.emoji}</span>`;
}

// 接客イベントの画面
function eventModal() {
  const ev = EVENTS[G.event];
  return `<div class="modal event"><div class="modal-in evbox">
    <div class="evtag">接客イベント</div>
    <div class="evemoji">${G.event === 'bossChoice' ? G.finalBossDef().emoji : ev.emoji}</div>
    <h2>${esc(G.event === 'bossChoice' ? `${G.finalBossDef().name}来店！` : ev.name)}</h2>
    <p>${esc(G.event === 'bossChoice' ? `${G.finalBossDef().name}がレジに並んだ…！どうする？` : ev.text)}</p>
    <div class="evchoices">${ev.choices.map((c, i) => `
      <button class="evbtn" onclick="G.chooseEvent(${i})"><b>${esc(c.label)}</b><small>${esc(c.desc)}</small>${c.givesItem && G.items.length >= itemSlots(curLevel()) ? '<small class="fullwarn">⚠️ 持ち物がいっぱい（もらうときに入れかえるか選べる）</small>' : ''}</button>`).join('')}</div>
  </div></div>`;
}

// 持ち物がいっぱいのときの入れかえ画面
// キャラLvの表示（結果画面）
function charLvBox(r) {
  if (!r.charAfter) return '';
  const ch = CHARS[G.charId];
  const lv = r.charAfter;
  const xp = charXp(G.charId);
  const cur = CHAR_LV_XP[lv - 1], nxt = CHAR_LV_XP[lv];
  const up = lv > r.charBefore;
  const capped = lv >= charLvCap(curLevel()) && lv < CHAR_LV_XP.length;
  const unlock = charLvNextUnlock(curLevel());
  const gains = [];
  for (let l = r.charBefore + 1; l <= lv; l++) {
    if (l <= 4) gains.push('💗メンタル+1');
    if (l === 5) gains.push('💪体力+1');
    if (l >= 6 && l <= 9) gains.push('✨スキルカード強化');
    if (l === 10) gains.push('💪体力+3・💗メンタル+3', `🌟必殺が覚醒！「${SKILL_CARDS[skillIdOf(G.charId)].name}」`);
  }
  return `<div class="charlv ${up ? 'up' : ''}">${charIcon(ch, 'jicon')}<div>
    <b>${up ? '🎉 ' : ''}${esc(ch.name)} キャラLv${lv}${up ? ' にアップ！' : ''}</b>
    ${capped ? `<small>🔒 いまのバイトLvではキャラLv${lv}まで。${unlock ? `バイトLv${unlock.lv}でキャラLv${unlock.cap}まで解放（経験値はたまってるよ）` : ''}</small>` : nxt ? bar(xp - cur, nxt - cur, 'xp') : '<small>キャラLv最大！</small>'}
    ${up ? `<small>${gains.map(esc).join('・')}</small><small class="newline">💬「${esc(CHAR_LINES[G.charId][lv - 1])}」</small>` : ''}
  </div></div>${up && lv === 10 && r.charBefore < 10 && SKILL_AWAKE[G.charId] ? `<div class="awakebox"><b>🌟 必殺が覚醒した！</b><div class="choices">${cardHTML(SKILL_AWAKE[G.charId], '', 'mini')}</div></div>` : ''}`;
}
// 横山：指サックで入れるレアを選ぶ画面
function rareModal() {
  return `<div class="modal"><div class="modal-in evbox">
    <h2>👆 デッキに入れるレアカード</h2>
    <p class="hint">好きなレアを1枚えらべる</p>
    <div class="choices">${G.rareChoice.map(id => cardHTML(id, `onclick="G.pickRare('${id}')"`, 'mini')).join('')}</div>
    <button class="btn ghost" onclick="G.pickRare(null)">入れない</button>
  </div></div>`;
}
// 横浜さんのスキル：先頭にするお客さんを選ぶ画面
// ===== 長押し（カード・持ち物・お客さん）で詳しい説明 =====
// 通常のタップはそのまま。0.45秒押しっぱなしで説明が出て、そのときは指を離しても使わない
const DEST_HELP = {
  discard: '🗑️ 使うと捨て札へ（山札がなくなったら混ぜて戻ってくる）',
  stay: '↩ 使っても手札に残る（次の選択肢にもそのまま残る）',
  deck: '🔁 使うと山札のどこかに戻る（またすぐ配られることも）',
  gone: '✖ 使うとこのシフト中は消える',
  stage: '⏸ 使うとこのステージ中は除外（ステージ終了で捨て札に戻る）',
  power: '✨ 心得：使うとこのシフト中ずっと効く（カードは消える）',
};
const LongPress = {
  t: null, fired: false, moved: false, x: 0, y: 0, el: null,
  init() {
    document.addEventListener('pointerdown', (e) => {
      this.fired = false;
      this.moved = false;
      const el = e.target.closest('[data-lp]');
      if (!el) return;
      this.el = el;
      el.classList.add('pressing'); // 押した瞬間の反応（長押し中も沈んだまま）
      this.x = e.clientX; this.y = e.clientY;
      clearTimeout(this.t);
      this.t = setTimeout(() => {
        this.fired = true;
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) { /* なし */ }
        showInfo(el.dataset.lp);
      }, 450);
    });
    const cancel = () => { clearTimeout(this.t); if (this.el) this.el.classList.remove('pressing'); this.el = null; };
    document.addEventListener('pointerup', cancel);
    document.addEventListener('pointercancel', cancel);
    document.addEventListener('pointermove', (e) => {
      if (this.el && Math.hypot(e.clientX - this.x, e.clientY - this.y) > 10) { this.moved = true; cancel(); }
    });
    // 長押し・指ずらしのあとのクリックは使わない（誤タップ防止）
    document.addEventListener('click', (e) => { if (this.fired || this.moved) { this.fired = false; this.moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
    document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-lp]')) e.preventDefault(); });
  },
};
if (typeof document !== 'undefined') LongPress.init();
function showInfo(key) {
  const [kind, id, hid] = String(key).split(':');
  let html = '';
  if (kind === 'card') {
    const d = CARDS[id] || SKILL_CARDS[id];
    if (!d) return;
    const dest = d.type === 'power' ? 'power' : d.type === 'skill' ? null : (d.dest || 'discard');
    const owner = d.char ? `${CHARS[d.char].name}専用` : d.type === 'skill' ? (d.awake ? '覚醒した必殺' : '必殺（1ステージに1回・いつでも使える）') : '共通カード';
    const note = G.screen === 'turn' && G.player ? serveNote(d) : '';
    // 出勤中は家具・軍手などを反映した実際のコストを出す（必殺は家具のコスト-1など）
    const live = G.player && ['turn', 'reward', 'rest', 'shop'].includes(G.screen);
    const cost = live ? (d.type === 'skill' ? (id === skillIdOf(G.charId) ? G.skillCost() : d.cost) : G.cardCost(d)) : d.cost;
    html = `<div class="choices">${cardHTML(id, '', '', 0, cost)}</div>
      <p><b>${esc(d.name)}</b>（${esc(owner)}${d.rarity === 'rare' ? '・レア' : ''}）</p>
      <p>💗 コスト${cost}${cost !== d.cost ? `（もとは${d.cost}）` : ''}（メンタルが足りない分は体力で払える）・${esc(TYPE_NAME[d.type] || '')}</p>
      ${dest ? `<p>${DEST_HELP[dest]}</p>` : ''}
      ${note ? `<p>いまのボーナス込み：${note.replace(/<[^>]+>/g, '')}${(() => { const ps = G.bonusParts(d); return ps.length ? `（${ps.map(x => `${x.label}${x.n > 0 ? '+' : ''}${x.n}`).join('・')}）` : ''; })()}</p>` : ''}`;
  } else if (kind === 'item') {
    const it = ITEMS[id];
    if (!it) return;
    const r = GACHA.pool.R.includes(id) || GACHA.pool.SR.includes(id) || GACHA.pool.SSR.includes(id) ? RARITY_LABEL[itemRarity(id)] : '';
    html = `<div class="infoicon">${it.icon}</div><p>${r} <b>${esc(it.name)}</b></p><p>${esc(it.text)}</p>
      <p class="hint">${G.screen === 'turn' ? 'タップで使う（1回きり）' : '1回きりのアイテム'}${it.gacha ? '・ガチャ限定' : ''}</p>`;
  } else if (kind === 'cust') {
    const c = (G.queue || []).find(x => String(x.key) === id);
    if (!c) return;
    const def = CUSTOMERS[c.id];
    if (hid === '1') {
      html = `<div class="infoicon">👤</div><p><b>？？？</b>（まだ後ろにいてタイプは見えない）</p><p>🧾 手間 ${c.rest}/${c.need}</p>`;
    } else {
      const u = G.cardsUntilSnap(c);
      const dm = (o) => o ? [o.hp ? `💪-${o.hp}` : '', o.mental ? `💗-${o.mental}` : ''].filter(Boolean).join(' ') : '';
      const snap = dm(G.snapOf(c));
      const left = dm(c.mood ? c.mood.left : def.left);
      html = `<div class="infoicon">${def.emoji}</div><p><b>${esc(def.name)}</b>（${esc(KIND_LABEL[def.kind] || def.kind)}）</p>
        <p>🧾 手間 ${c.rest}/${c.need}${c.gossip > 0 ? `・💬世間話${c.gossip}` : ''}</p>
        ${G.patOf(c) ? `<p>😤 我慢 ${Math.max(0, G.patOf(c) - (c.irr || 0))}/${G.patOf(c)}・あと${u}枚でキレる<br><small>（${total0(c) ? 'カード2枚ごと' : 'カード1枚ごと'}にイライラ+1）</small></p>` : ''}
        ${snap ? `<p>💢 キレると ${snap}</p>` : ''}
        ${left ? `<p>🚪 ステージ終了で残すと ${left}</p>` : ''}
        <div class="eff">${effectText(def, c)}</div>
        ${def.say ? `<p class="hint">「${esc(def.say)}」</p>` : ''}`;
    }
  } else return;
  let box = document.getElementById('lpinfo');
  if (!box) { box = document.createElement('div'); box.id = 'lpinfo'; document.body.appendChild(box); box.addEventListener('click', () => { box.classList.remove('on'); }); }
  box.innerHTML = `<div class="lpin">${html}<p class="hint">タップで閉じる</p></div>`;
  box.classList.add('on');
}
// 見返せるログ
function logModal() {
  const lines = (G.fullLog || []).slice().reverse();
  return `<div class="modal" onclick="if (event.target === this) { G.logOpen = false; render(); }"><div class="modal-in evbox logbox">
    <h2>📜 このシフトのログ</h2>
    <p class="hint">新しい順。💥💔 が体力・メンタルの減った記録</p>
    <div class="loglist">${lines.length ? lines.map(t => `<div class="ll ${/💥|💔|体力で払った/.test(t) ? 'bad' : ''}">${esc(t)}</div>`).join('') : '<p class="hint">まだ何もない</p>'}</div>
    <button class="btn" onclick="G.logOpen = false; render()">とじる</button>
  </div></div>`;
}
function reorderModal() {
  const next = G.front(1)[0];
  const rc = G.pickMode === 'receipt';
  return `<div class="modal"><div class="modal-in evbox">
    <h2>${rc ? '🧾 どのお客さんをすぐお会計する？' : '👓 どなたを先にご案内する？'}</h2>
    <p class="hint">${rc ? '手間に関係なくすぐお会計（最後のボスには使えない）' : '選んだお客さんが先頭になって接客5'}</p>
    <div class="evchoices">${G.waiting().filter(c => !(rc && G.isFinalBoss(c))).map((c, i) => {
      const def = CUSTOMERS[c.id];
      const shown = c === next || (i === 1 && (G.bring === 'memo2' || G.bring === 'watch' || G.charm() === 'rougankyo')) || (i === 2 && G.bring === 'watch') || G.charm() === 'incom';
      return `<button class="evbtn" onclick="G.pickFront(${c.key})"><b>${i + 1}番目：${shown ? `${def.emoji} ${esc(def.name)}` : '👤 ？？？'}</b><small>🧾残り${c.rest}/${c.need}${G.patOf(c) ? `・😤あと${G.cardsUntilSnap(c)}枚` : ''}</small></button>`;
    }).join('')}</div>
  </div></div>`;
}
// 持ち込みアイテムを2つから選ぶ画面（Lv25〜）
const RARITY_LABEL = { LR: '<span class="rar rar-LR">LR</span>', SSR: '<span class="rar rar-SSR">SSR</span>', SR: '<span class="rar rar-SR">SR</span>', R: '<span class="rar rar-R">R</span>' };
function bagPickModal() {
  const rows = RARITIES.map(r => GACHA.pool[r].filter(id => Bag.count(id) || devOn()).map(id => `<button class="evbtn" onclick="G.pickBag('${id}')"><b>${RARITY_LABEL[r]} ${ITEMS[id].icon} ${esc(ITEMS[id].name)} <small>×${devOn() ? '∞（開発）' : Bag.count(id)}</small></b><small>${esc(ITEMS[id].text)}${G.isBagCommit(id) ? ' ※持ち込んだら使わなくても消費（最初のカードの前なら取消OK）' : ''}</small></button>`).join('')).join('');
  return `<div class="modal"><div class="modal-in evbox bagpick">
    <h2>🎒 カバンから1個持っていく？</h2>
    <p class="hint">持ち込みは1個まで。カバンから選ぶと今日のランダム持ち込み${G.bringChoice ? '（2択）' : G.bring ? `（${BRING[G.bring].icon}${esc(BRING[G.bring].name)}）` : ''}はなしになるよ。使ったら在庫-1、使わなかったらカバンに戻る（ただしSSR/LRは、持ち込んで最初のカードを使った時点で消費が確定する）</p>
    <div class="evchoices">${rows}<button class="evbtn ghostbtn" onclick="G.pickBag(null)"><b>カバンからは持っていかない</b><small>${G.bringChoice ? 'いつもどおり持ち込みを2つから選ぶ' : G.bring ? `いつもどおり ${BRING[G.bring].icon}${esc(BRING[G.bring].name)} を持っていく` : ''}</small></button></div>
  </div></div>`;
}
function bagConfirmModal() {
  const id = G.bagConfirm, it = ITEMS[id];
  return `<div class="modal"><div class="modal-in evbox">
    <h2>🎒 ${it.icon} ${esc(it.name)} を持ち込む？</h2>
    <p class="hint">${esc(it.text)}</p>
    <p class="hint">このアイテムはレア度が高いので、<b>持ち込んで最初のカードを使った時点で消費が確定</b>します（使わなくてもカバンに戻りません）。最初のカードを使う前なら、取り消してカバンに戻せます。</p>
    <div class="evchoices"><button class="evbtn" onclick="G.pickBag('${id}')"><b>持ち込む</b><small>消費の確定は最初のカードを使う時</small></button><button class="evbtn ghostbtn" onclick="G.bagConfirm=null; render()"><b>やめる</b><small>ほかのアイテムを選ぶ</small></button></div>
  </div></div>`;
}
// 山札・捨て札の中身と、発動中の心得（パワー）の一覧
function pileGroupHTML(cards) {
  const m = new Map();
  cards.forEach(c => m.set(c.id, (m.get(c.id) || 0) + 1));
  const rows = [...m.entries()].sort((a, b) => (CARDS[a[0]].cost - CARDS[b[0]].cost) || CARDS[a[0]].name.localeCompare(CARDS[b[0]].name))
    .map(([id, n]) => `<div class="evbtn"><b>${esc(CARDS[id].name)}${n > 1 ? ` ×${n}` : ''}</b><small>コスト${CARDS[id].cost}・${esc((CARDS[id].text || '').split('\n')[0])}</small></div>`).join('');
  return rows || '<p class="hint">（なし）</p>';
}
function activePowerList() {
  const p = G.player.powers, out = [];
  if (p.plus) out.push(`✨ 接客カード+${p.plus}`);
  if (p.regen) out.push(`💗 ステージ終了時のメンタル回復+${p.regen}`);
  if (p.offer) out.push(`🃏 毎ステージ最初の選択肢+${p.offer}枚`);
  if (p.guardTurn) out.push(`🛡️ 毎ステージ開始時ガード+${p.guardTurn}`);
  if (p.firstPlus) out.push(`🚀 毎ステージ最初の接客+${p.firstPlus}`);
  if (p.drawServe) out.push(`⚡ カードを使うたび先頭に接客${p.drawServe}`);
  if (p.luck) out.push(`🍀 大成功の確率+${Math.round(p.luck * 100)}%`);
  if (p.gossipCap) out.push(`💬 世間話の上限+${p.gossipCap}`);
  if (p.gossipPlus) out.push(`💬 世間話+${p.gossipPlus}`);
  if (p.chiefEvery) out.push(`📣 お会計${p.chiefEvery}人ごとに応援が来る`);
  if (p.shadow) out.push(`🔮 接客が先頭2人に入る（あと${p.shadow}人ぶん）`);
  if (p.gunte) out.push('🧤 毎ステージ最初のカードのコスト-1');
  if (p.yusen) out.push('📻 カード4枚ごとに全員のイライラ-1');
  if (p.angel) out.push('🪽 体力0で1回だけ全回復して復活');
  if (p.honey) out.push('🍋 次の「注意する」がタダ');
  if (p.calmTurn === G.turnIdx + 1) out.push('🪧 このステージはイライラがたまらない');
  if (p.noDojiTurn === G.turnIdx + 1) out.push('🎀 このステージはドジらない');
  if (G.turnMult() > 1) out.push(`✨ このステージ接客×${G.turnMult()}`);
  if (G.planClaim) out.push('🎯 クレーマー警戒：クレーマーの我慢+1（作戦）');
  if (G.planStamina) out.push('💪 気合チャージ：ステージ開始時にメンタル+3（作戦）');
  if (G.planFocus) out.push('🚀 段取りばっちり：次のステージ接客+2・選択肢+1枚（作戦）');
  return out;
}
function pileModal() {
  const powers = activePowerList();
  return `<div class="modal"><div class="modal-in evbox">
    <h2>📚 山札・捨て札・心得</h2>
    <h3>🃏 山札（${G.drawPile.length}枚・順番はランダム）</h3>
    <div class="evchoices">${pileGroupHTML(G.drawPile)}</div>
    <h3>🗑️ 捨て札（${G.discard.length}枚）</h3>
    <div class="evchoices">${pileGroupHTML(G.discard)}</div>
    ${G.benched && G.benched.length ? `<h3>⏸ ステージ除外（${G.benched.length}枚）</h3><div class="evchoices">${pileGroupHTML(G.benched)}</div>` : ''}
    <h3>🎒 デッキ全体（${G.deck.length}枚）</h3>
    <div class="evchoices">${pileGroupHTML(G.deck)}</div>
    <h3>✨ 発動中の心得（${powers.length}）</h3>
    <div class="evchoices">${powers.length ? powers.map(t => `<div class="evbtn"><b>${t}</b></div>`).join('') : '<p class="hint">（なし）</p>'}</div>
    <div class="evchoices"><button class="evbtn ghostbtn" onclick="G.pileView=false; render()"><b>閉じる</b></button></div>
  </div></div>`;
}
function bringModal() {
  return `<div class="modal"><div class="modal-in evbox">
    <h2>🎁 今日の持ち込みアイテム</h2>
    <p class="hint">どっちを持っていく？</p>
    <div class="evchoices">${G.bringChoice.map(id => `<button class="evbtn" onclick="G.pickBring('${id}')"><b>${BRING[id].icon} ${esc(BRING[id].name)}</b><small>${esc(BRING[id].desc)}</small></button>`).join('')}</div>
  </div></div>`;
}
function swapModal() {
  const nw = ITEMS[G.pendingItem];
  return `<div class="modal"><div class="modal-in evbox">
    <h2>🎒 持ち物がいっぱい！</h2>
    <p>${nw.icon} <b>${esc(nw.name)}</b>：${esc(nw.text)}</p>
    <p class="hint">どれと入れかえる？</p>
    <div class="evchoices">${G.items.map((id, i) => `<button class="evbtn" onclick="G.swapItem(${i})"><b>${ITEMS[id].icon} ${esc(ITEMS[id].name)}を手放す</b><small>${esc(ITEMS[id].text)}</small></button>`).join('')}
    <button class="evbtn ghostbtn" onclick="G.skipItem()"><b>受け取らない</b></button></div>
  </div></div>`;
}

// ピンチのとき「今これ使えるよ」と光らせる
function itemHot(id) {
  const it = ITEMS[id], g = G, p = g.player;
  if (!it.hot || !p || g.screen !== 'turn' || g.busy) return false;
  const w = g.waiting();
  const hpLow = p.hp <= Math.max(3, Math.ceil(p.maxHp * 0.3)) && p.hp < p.maxHp;
  const minCost = Math.min(99, ...g.hand.map(c => g.cardCost(CARDS[c.id])));
  const mLow = p.mental < Math.max(3, minCost) && p.mental < p.maxMental;
  const snap = w.some(c => { const u = g.cardsUntilSnap(c); return u !== null && u <= 1; });
  const front = w[0], fk = front && CUSTOMERS[front.id].kind;
  const boss = fk === 'boss';
  switch (it.hot) {
    case 'hp': return hpLow;
    case 'mental': return mLow;
    case 'hpmental': return hpLow || mLow;
    case 'snap': return snap;
    case 'irr': return snap || w.filter(c => (c.irr || 0) > 0).length >= 3;
    case 'serve': return boss || (fk === 'claim' && front.rest >= 8);
    case 'crowd': return boss || w.length >= 5;
    case 'stuck': return g.hand.length > 0 && !g.hand.some(c => g.canPay(g.cardCost(CARDS[c.id])));
    case 'early': return g.turnIdx <= 1;
    case 'prerest': { const nx = curShift()[g.turnIdx + 1]; return !g.restBonus && !!(nx && nx.rest); }
  }
  return false;
}
// 持っているアイテム
function itemBar(usable, label) {
  const slots = label ? [`<div class="itag">🎒持ち物<br>${G.items.length}/${itemSlots(curLevel())}</div>`] : [];
  for (let i = 0; i < itemSlots(curLevel()); i++) {
    const id = G.items[i];
    if (!id) { slots.push('<div class="islot empty"></div>'); continue; }
    const it = ITEMS[id];
    const hot = usable && itemHot(id);
    if (hot) setTimeout(() => Hint.show('pinch'), 300);
    slots.push(`<button class="islot ${hot ? 'hot' : ''} ${it.lr ? 'lr' : ''}" data-lp="item:${id}" ${usable ? `onclick="G.useItem(${i})"` : 'disabled'} title="${esc(it.name)}：${esc(it.text)}">
      <span class="iicon">${it.icon}</span><span class="iname">${esc(it.name)}</span><span class="itext">${esc(it.text)}</span></button>`);
  }
  return `<div class="itembar">${slots.join('')}</div>`;
}
function muteBtn() {
  return `<button class="btn small mute" onclick="Sound.toggle()" aria-label="音のオンオフ">${Sound.muted ? '🔇' : '🔊'}</button>`;
}

// 今のシフトのステージの並び（Death は10ステージ）
function curShift() { return (typeof G !== 'undefined' && G.layout) || SHIFT; }
function shiftTrack() {
  return `<div class="track">${curShift().map((s, i) => {
    const st = i < G.turnIdx ? 'done' : i === G.turnIdx ? 'now' : '';
    const icon = s.rest ? '☕' : s.boss ? G.finalBossDef().emoji : G.midStages().includes(i) ? '😤' : (i + 1);
    return `<span class="tk ${st}">${icon}</span>`;
  }).join('')}</div>`;
}

// ===== シフト途中の自動保存（閉じても「続きから」で再開） =====
const RUN_KEY = 'sekkyaku-run-v1';
const Run = {
  SKIP: new Set(['paused', 'pauseQuit', 'howtoBack', 'busy', 'justDrawn', 'eventHidden', 'enterAnim', 'fast', 'charDetail', 'saveModal', 'roomChar']),
  SCREENS: ['turn', 'reward', 'rest', 'shop', 'result'],
  autosave() {
    if (devOn() || G.tutorial) return;
    if (!this.SCREENS.includes(G.screen)) return;
    if (G.screen === 'result' && G.result && G.result.weekOver) { this.clear(); return; }   // シフト（週）が終わったら消す
    if (G.screen === 'turn' && G.busy && !G.event) return;   // ステージ中の演出の途中は保存しない
    const g = {};
    for (const k of Object.keys(G)) {
      const v = G[k];
      if (typeof v === 'function' || this.SKIP.has(k)) continue;
      g[k] = v;
    }
    const json = JSON.stringify({ v: 1, at: Date.now(), uid, g });
    try { localStorage.setItem(RUN_KEY, json); } catch (e) { /* 保存できない環境 */ }
    if (typeof CloudSave !== 'undefined') CloudSave.queue('run', json);
  },
  peek() {
    try {
      const r = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
      if (!r || r.v !== 1 || !r.g || !CHARS[r.g.charId] || !this.SCREENS.includes(r.g.screen)) return null;
      return r;
    } catch (e) { return null; }
  },
  label() {
    const r = this.peek();
    if (!r) return '';
    const g = r.g;
    const where = g.screen === 'shop' ? 'ショップ' : g.screen === 'result' ? 'シフト結果' : `${(g.turnIdx || 0) + 1}ステージ目`;
    const day = MODES[g.mode] && MODES[g.mode].days > 1 ? `${DAY_NAMES[g.day]}曜日・` : '';
    return `${CHARS[g.charId].name}・${day}${where}`;
  },
  resume() {
    const r = this.peek();
    if (!r) { toast('続きのデータがない…'); render(); return; }
    Object.assign(G, r.g);
    uid = Math.max(uid, r.uid || 0);
    G.busy = !!G.event;
    G.justDrawn = new Set();
    G.eventHidden = false;
    G.enterAnim = false;
    render();
  },
  clear() {
    if (devOn() || G.tutorial) return;   // 開発者モード・研修では本編の続きデータを消さない
    try { localStorage.removeItem(RUN_KEY); } catch (e) { /* */ }
    if (typeof CloudSave !== 'undefined') CloudSave.queue('run', null);
  },
};

// ===== 🏆 実績 =====
// 新しく達成した実績を返す（お金はここで所持金に足す）
function checkAchievements(shiftInfo) {
  const d = Save.fix();
  const lvMax = Math.max(0, ...Object.keys(CHARS).map(k => charLv(k)));
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (d.ach[a.id]) continue;
    let ok = false;
    try { ok = a.check(d.rec, shiftInfo, lvMax, d.zukan, d.coins || 0); } catch (e) { ok = false; }
    if (!ok) continue;
    d.ach[a.id] = todayStr();
    d.coins = (d.coins || 0) + a.coin;
    got.push(a.id);
  }
  return got;
}
const achTitle = () => { const a = ACHIEVEMENTS.find(x => x.id === Save.data.title); return a && Save.data.ach[a.id] ? a : null; };

// ===== 📅 今日のお題 =====
function todayStr() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}
// 日付から毎日1つ決まる（キャラは今使える店員から）
function dailySpec() {
  const date = todayStr();
  let h = 2166136261;
  for (const ch of date) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9) >>> 0; return h / 4294967296; };
  const chars = Object.keys(CHARS).filter(k => !charLocked(CHARS[k]));
  const char = chars[Math.floor(rnd() * chars.length)];
  const rule = DAILY.rules[Math.floor(rnd() * DAILY.rules.length)].id;
  return { date, char, rule };
}

// ===== 図鑑（出会ったお客さん・手に入れたカードやアイテムを記録） =====
const Zukan = {
  dirty: false,
  note(kind, id) {
    const z = Save.data.zukan;
    if (!z || !z[kind] || z[kind][id]) return;
    z[kind][id] = 1;
    this.dirty = true;
  },
  // シフト中の画面を描くたびに、見えているものを記録
  scan() {
    if (G.fast || !['turn', 'reward', 'rest', 'shop', 'result'].includes(G.screen)) return;
    const front = G.screen === 'turn' && !G.blackout ? G.front(1)[0] : null;
    (G.queue || []).forEach(c => { if ((c.done && !c.handed) || c === front) this.note('cust', c.id); });   // 顔を見たお客さんだけ
    (G.deck || []).forEach(c => this.note('card', c.id));
    if (G.charId && CHARS[G.charId]) this.note('card', skillIdOf(G.charId));
    (G.items || []).forEach(id => this.note('item', id));
    if (G.bring) this.note('item', 'b_' + G.bring);
    if (this.dirty) { this.dirty = false; Save.store(); }
  },
};
const KIND_LABEL = { good: 'いいお客さん', normal: 'ふつう', claim: 'クレーマー', boss: 'ボス', special: 'イベント' };

// ===== 差分描画 =====
// 画面HTMLを毎回 innerHTML で作り直すと、バーやカードの transition/animation が
// 再生し直しになって「画面が切り替わる」感じになる。そこで新しいHTMLと今のDOMを
// 突き合わせて、変わった所だけ書き換える。要素そのものは使い回す。
// data-key（無ければ id）が同じ要素は、並びが変わっても同一要素として追う。
const MORPH_KEEP_CLASS = ['shake', 'dupback']; // 描画の外で付けたクラスは消さない
function morphKey(el) {
  return el.nodeType === 1 ? (el.getAttribute('data-key') || (el.id ? '#' + el.id : null)) : null;
}
function morphKeep(el) {
  // 描画HTMLに無い、後付けの演出・固定ボタンは残す
  return el.nodeType === 1 && (el.classList.contains('float') || el.classList.contains('backfix') || el.classList.contains('pausemodal'));
}
function morphAttrs(oldEl, newEl) {
  const keepCls = MORPH_KEEP_CLASS.filter(cls => oldEl.classList.contains(cls) && !newEl.classList.contains(cls));
  for (const a of [...oldEl.attributes]) {
    if (!newEl.hasAttribute(a.name)) oldEl.removeAttribute(a.name);
  }
  for (const a of [...newEl.attributes]) {
    if (oldEl.getAttribute(a.name) !== a.value) oldEl.setAttribute(a.name, a.value);
  }
  for (const cls of keepCls) oldEl.classList.add(cls);
  // 入力中・開いている所は触らない
  if ((oldEl.tagName === 'TEXTAREA' || oldEl.tagName === 'INPUT') && document.activeElement === oldEl) return;
  if (oldEl.tagName === 'DETAILS' && oldEl.open) oldEl.open = true;
}
function morphNode(oldNode, newNode) {
  if (oldNode.nodeType !== newNode.nodeType || oldNode.nodeName !== newNode.nodeName) {
    oldNode.replaceWith(newNode);
    return newNode;
  }
  if (oldNode.nodeType === 3) {
    if (oldNode.textContent !== newNode.textContent) oldNode.textContent = newNode.textContent;
    return oldNode;
  }
  if (oldNode.nodeType !== 1) return oldNode;
  morphAttrs(oldNode, newNode);
  if (oldNode.tagName === 'TEXTAREA' && document.activeElement === oldNode) return oldNode;
  morphChildren(oldNode, newNode);
  return oldNode;
}
function morphChildren(parent, newParent) {
  const oldKids = [...parent.childNodes];
  const keyed = new Map();
  const unkeyed = [];
  for (const k of oldKids) {
    if (morphKeep(k)) continue;
    const key = morphKey(k);
    if (key && !keyed.has(key)) keyed.set(key, k);
    else unkeyed.push(k);
  }
  const used = new Set();
  let anchor = null;
  for (const newKid of [...newParent.childNodes]) {
    const key = morphKey(newKid);
    let old = key ? keyed.get(key) : null;
    if (old && used.has(old)) old = null;
    if (!old) {
      const i = unkeyed.findIndex(k => !used.has(k) && k.nodeType === newKid.nodeType && k.nodeName === newKid.nodeName);
      if (i >= 0) old = unkeyed[i];
    }
    let node;
    if (old) {
      used.add(old);
      node = morphNode(old, newKid);
    } else {
      node = newKid;
    }
    const ref = anchor ? anchor.nextSibling : parent.firstChild;
    if (ref !== node) {
      // 後付け演出（.float 等）は飛び越えて、その手前に入れる
      let r = ref;
      while (r && morphKeep(r) && r !== node) r = r.nextSibling;
      if (r !== node) parent.insertBefore(node, r);
    }
    anchor = node;
  }
  for (const k of oldKids) {
    if (!used.has(k) && !morphKeep(k) && k.parentNode === parent) k.remove();
  }
}
function setScreenHTML(root, html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  morphChildren(root, tpl.content);
}

function render() {
  Zukan.scan();
  document.body.classList.toggle('night', !!G.night && ['turn', 'reward', 'rest', 'result'].includes(G.screen));
  renderScreen();
  if (G.screen !== 'turn') document.querySelectorAll('.fxpop').forEach(e => e.remove());   // ステージを出たら効果ポップは片づける
  if (G.screen === 'turn' && G.checkGreet()) renderScreen();
  if (G.paused) {
    if (PAUSE_SCREENS.includes(G.screen)) {
      const app = document.getElementById('app');
      const html = pauseModal();
      const cur = app.querySelector('.pausemodal');
      if (cur && cur.classList.contains('closing')) { // 閉じ途中で開き直したらそのまま戻す
        cur.classList.remove('closing');
        clearTimeout(cur._closeT);
        cur.dataset.html = html;
      } else if (!cur || cur.dataset.html !== html) {
        const dragging = cur && cur.contains(document.activeElement) && document.activeElement.type === 'range';
        if (!dragging) { // 音量スライダーを触っている間は作り直さない
          if (cur) cur.remove();
          app.insertAdjacentHTML('beforeend', html);
          app.querySelector('.pausemodal').dataset.html = html;
        }
      }
    } else { G.paused = false; const cur = document.querySelector('.pausemodal'); if (cur) cur.remove(); }
  } else {
    const cur = document.querySelector('.pausemodal');
    if (cur && !cur.classList.contains('closing')) { // 開くときと同じ経路で閉じる（入力は止めない）
      cur.classList.add('closing');
      cur._closeT = setTimeout(() => cur.remove(), 170);
    }
  }
  fixBackButton();
  Run.autosave();
  if (typeof Dev !== 'undefined') Dev.overlay();
  if (typeof BGM !== 'undefined') BGM.update();
}

// ===== ⏸ 一時停止メニュー（出勤中） =====
const PAUSE_SCREENS = ['turn', 'reward', 'rest'];
function pauseModal() {
  const quitNote = G.tutorial ? '研修をやめてタイトルにもどるよ（ごほうびは修了したときだけ。研修はタイトルからいつでもやり直せる）'
    : devOn() ? '開発者モード中は途中保存されないので、タイトルにもどると今のシフトは続きから再開できないよ'
    : '今のところまで自動で保存されてるから、タイトルの「▶ 続きから」でここから再開できるよ';
  return `<div class="modal pausemodal" onclick="if (event.target === this) { G.paused = false; render(); }"><div class="modal-in pausebox">
    <h3>⏸ 一時停止</h3>
    <button class="btn big" onclick="G.paused = false; render()">▶ つづける</button>
    <button class="btn" onclick="G.paused = false; G.howtoBack = G.screen; G.screen = 'howto'; render(); window.scrollTo(0, 0)">❓ あそびかた</button>
    <button class="btn" onclick="FX.toggleMode()">🎬 演出：${FX.MODES[FX.mode()].label}</button>
    <div class="volbox">
      <label class="volrow"><span>🎵 BGM</span><input type="range" min="0" max="100" step="1" value="${Math.round(Vol.bgm * 100)}" oninput="setVolFromSlider('bgm', this)"><b id="volBgmVal">${Math.round(Vol.bgm * 100)}%</b></label>
      <label class="volrow"><span>🔔 SE</span><input type="range" min="0" max="100" step="1" value="${Math.round(Vol.se * 100)}" oninput="setVolFromSlider('se', this)"><b id="volSeVal">${Math.round(Vol.se * 100)}%</b></label>
    </div>
    ${G.pauseQuit ? `<p class="hint">${quitNote}</p>
      <button class="btn danger" onclick="pauseToTitle()">タイトルにもどる</button><button class="btn ghost" onclick="G.pauseQuit = false; render()">やめる</button>`
      : '<button class="btn ghost" onclick="G.pauseQuit = true; render()">🏠 タイトルにもどる…</button>'}
  </div></div>`;
}
function pauseToTitle() {
  G.paused = false; G.pauseQuit = false;
  if (G.tutorial) { Tut.quit(); return; }
  Run.autosave();   // 念のため今の状態を保存してから
  G.screen = 'title';
  render();
}

// メニュー画面では「← もどる」を左上に固定（スクロールしてもいつでも押せる）。下のもどるは隠す
const BACK_SCREENS = ['modes', 'daily', 'records', 'bag', 'gacha', 'zukan', 'howto', 'room', 'store', 'char'];
function fixBackButton() {
  const root = document.getElementById('app');
  const on = BACK_SCREENS.includes(G.screen);
  document.body.classList.toggle('hasback', on);
  if (!on) { const fb = root.querySelector('.backfix'); if (fb) fb.remove(); return; }
  const btns = [...root.querySelectorAll('button')].filter(b => b.textContent.trim() === 'もどる' && !b.closest('.modal'));
  const src = btns[btns.length - 1];
  if (!src) { document.body.classList.remove('hasback'); return; }
  btns.forEach(b => b.classList.add('dupback'));
  let fb = root.querySelector('.backfix');
  if (!fb) {
    fb = document.createElement('button');
    fb.className = 'backfix';
    fb.textContent = '← もどる';
    root.prepend(fb);
  }
  fb.setAttribute('onclick', src.getAttribute('onclick'));
}
function renderScreen() {
  const s = G.screen;
  const root = document.getElementById('app');

  if (s === 'title') {
    setScreenHTML(root, `
      <div class="screen title">
        <div class="titlehead">${muteBtn()}<span class="tcoins">💴 ${(Save.data.coins || 0).toLocaleString()}円</span><span class="tlv">⭐ バイトLv${curLevel()}</span></div>
        <div class="logo">🛒</div>
        ${curLevel() >= PERK_LV.legend ? '<div class="legend">👑 伝説のレジ係</div>' : ''}
        <h1 class="${curLevel() >= PERK_LV.legend ? 'gold' : ''}">接客無双</h1>
        ${achTitle() ? `<div class="mytitle">${achTitle().icon} 称号「${esc(achTitle().title)}」</div>` : ''}
        <p class="sub">スーパーのレジ店員ローグライク・カードゲーム<br><small>build 2026-12-17a（手触り・音量）</small></p>
        <div class="titlebtns">
          ${Run.peek() ? `<button class="modebtn resume" onclick="Run.resume()"><b>▶ 続きから</b><small>${esc(Run.label())}</small></button>` : ''}
          ${!Save.data.tutorialDone ? `<button class="modebtn tutbtn ${Save.data.plays ? '' : 'recommend'}" onclick="Tut.start()"><b>🔰 研修</b><small>${Save.data.plays ? '' : 'はじめての人におすすめ！'}3ステージで基本を練習・修了で${TUTORIAL.reward.coins.toLocaleString()}円</small></button>` : ''}
          <button class="modebtn go" onclick="G.screen='modes'; render()"><b>🏃 出勤する</b></button>
          <button class="modebtn room" onclick="G.roomChar = G.roomChar || 'hinata'; G.screen='room'; render()"><b>🏠 部屋</b></button>
          <button class="modebtn store" onclick="G.screen='store'; render()"><b>🏪 お店</b></button>
          <div class="titlepair"><button class="modebtn bag" onclick="G.sellAllConfirm = false; G.screen='bag'; render()"><b>🎒 カバン</b><small>${Bag.total()}個</small></button>
          <button class="modebtn gacha" onclick="G.gachaLast = null; G.gachaMulti = null; G.screen='gacha'; render()"><b>🎰 ガチャ</b><small>1回 ${GACHA.price.toLocaleString()}円</small></button></div>
          <button class="modebtn daily" onclick="G.screen='daily'; render()"><b>📅 今日のお題</b><small>${Save.data.dailyDone === todayStr() ? '✅ 今日はクリア済み' : `クリアで +${DAILY.reward.toLocaleString()}円`}</small></button>
        </div>
        <div class="titlesub"><button class="btn ghost small howtobtn" onclick="G.screen='howto'; render()">❓ あそびかた</button><button class="btn ghost small howtobtn" onclick="G.saveModal = true; render()">💾 セーブコード</button><button class="btn ghost small howtobtn" onclick="G.screen='zukan'; render()">📖 図鑑</button>${Save.data.tutorialDone ? '<button class="btn ghost small howtobtn" onclick="Tut.start()">🔰 研修</button>' : ''}<button class="btn ghost small howtobtn" onclick="G.screen='records'; render()">🏆 実績・成績</button><button class="btn ghost small howtobtn" onclick="FX.toggleMode()">🎬 演出：${FX.MODES[FX.mode()].label}</button></div>
      </div>${SaveCode.modal()}`);
    return;
  }

  if (s === 'modes') {
    setScreenHTML(root, `
      <div class="screen title">
        <h2>🏃 出勤する</h2>
        ${levelBox()}
        <h3>🎚️ 難易度</h3>
        <div class="diffs">${DIFFS.map(d => { const lock = curLevel() < d.lv; return `<button class="diff ${selDiff().id === d.id ? 'on' : ''} ${lock ? 'locked' : ''}" ${lock ? 'disabled' : `onclick="Save.data.diff='${d.id}'; Save.store(); render()"`}><b>${lock ? '🔒 ' : ''}${d.name}</b><small>${lock ? `バイトLv${d.lv}で解放` : `給料・経験値×${d.pay}`}</small></button>`; }).join('')}</div>
        <p class="hint">${(() => { const d = selDiff(); return `${d.name}：手間×${d.need}・${d.total[0] === d.total[1] ? d.total[0] : `${d.total[0]}〜${d.total[1]}`}人・最後のボスの手間${d.bossNeed}${d.mid.length ? `・下見ボス${d.mid.length}回` : ''}${d.death ? '・10ステージ（休憩は4・7ステージ目）・ボスは二段階' : ''}`; })()}</p>
        <div class="modes">${Object.entries(MODES).map(([k, m]) => `
          <button class="modebtn" onclick="G.chooseMode('${k}')"><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}
        </div>
        <button class="btn ghost" onclick="G.screen='title'; render()">もどる</button>
      </div>`);
    return;
  }

  if (s === 'daily') {
    const d = dailySpec();
    const c = CHARS[d.char];
    const r = DAILY.rules.find(x => x.id === d.rule);
    const done = Save.data.dailyDone === d.date;
    setScreenHTML(root, `
      <div class="screen title">
        <h2>📅 今日のお題</h2>
        <p class="hint">${d.date.replace(/-/g, '/')} のお題（毎日0時に変わるよ）</p>
        <div class="dailycard">
          <div class="dchar">${charIcon(c, 'jicon')}<div><small>今日の担当</small><b>${esc(c.name)}</b></div></div>
          <div class="drule"><span class="dicon">${r.icon}</span><div><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></div></div>
          <div class="dreward">${done ? '✅ 今日はクリア済み！（もう一度あそべるけどボーナスはなし）' : `🎁 クリアボーナス +${DAILY.reward.toLocaleString()}円`}</div>
        </div>
        <p class="hint">単発シフト1回で挑戦。今日のクリア回数 合計${Save.data.rec.dailyClears}回</p>
        <div class="rowbtns"><button class="btn big" onclick="G.startDaily()">挑戦する</button></div>
        <div class="rowbtns"><button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'records') {
    const d = Save.fix();
    const rec = d.rec;
    const tab = G.recTab || 'ach';
    const nAch = ACHIEVEMENTS.filter(a => d.ach[a.id]).length;
    const tabs = `<div class="rtabs"><button class="rtab ${tab === 'ach' ? 'on' : ''}" onclick="G.recTab='ach'; render()">🏆 実績 ${nAch}/${ACHIEVEMENTS.length}</button><button class="rtab ${tab === 'stat' ? 'on' : ''}" onclick="G.recTab='stat'; render()">📊 成績</button></div>`;
    let body = '';
    if (tab === 'ach') {
      body = `<p class="hint">称号つきの実績をタップするとタイトル画面に飾れるよ</p><div class="zlist">${ACHIEVEMENTS.map(a => {
        const got = d.ach[a.id];
        const sel = d.title === a.id;
        const click = got && a.title ? `onclick="Save.data.title = Save.data.title === '${a.id}' ? null : '${a.id}'; Save.store(); render()"` : '';
        return `<div class="ztile ach ${got ? '' : 'unknown'} ${sel ? 'sel' : ''} ${click ? 'tap' : ''}" ${click}><span class="zicon">${got ? a.icon : '🔒'}</span><div><b>${esc(a.name)}</b><small>${esc(a.desc)}</small><small class="zsub">💴 ${a.coin.toLocaleString()}円${a.title ? `・称号「${esc(a.title)}」` : ''}${got ? `・${got.replace(/-/g, '/')} 達成` : ''}${sel ? '・👑 飾り中' : ''}</small></div></div>`;
      }).join('')}</div>`;
    } else {
      const cid = G.recChar && CHARS[G.recChar] ? G.recChar : null;
      const charTabs = `<div class="rtabs"><button class="rtab ${!cid ? 'on' : ''}" onclick="G.recChar=null; render()" style="padding:3px 10px">ぜんぶ</button>${charsInOrder().filter(([, c]) => !charLocked(c)).map(([k, c]) => `<button class="rtab ${cid === k ? 'on' : ''}" onclick="G.recChar='${k}'; render()">${charIcon(c, 'rticon')}</button>`).join('')}</div>`;
      const row = (k, v) => `<div class="wl"><span>${k}</span><span>${v}</span></div>`;
      const bossRows = (b) => FINAL_BOSSES.map(fb => row(`${fb.emoji} ${esc(fb.name)}`, b[fb.ids[0]] ? `${b[fb.ids[0]]}回撃退` : (fb.lv > curLevel() ? `🔒 Lv${fb.lv}〜` : '—'))).join('');
      if (!cid) {
        const top = Object.entries(rec.cust).filter(([k]) => CUSTOMERS[k]).sort((a, b) => b[1] - a[1]).slice(0, 5);
        body = `${charTabs}<div class="wage">
          ${row('出勤回数', `${rec.shifts}回`)}${row('お会計した人数', `${rec.served.toLocaleString()}人`)}${row('クレーマー系をさばいた', `${rec.claims}人`)}
          ${row('最高ランク', rec.bestRank || '—')}${row('深夜シフト完走', `${rec.nights}回`)}${row('1週間シフト完走', `${rec.weeks}回`)}
          ${row('早退（体力切れ）', `${rec.faints}回`)}${row('今日のお題クリア', `${rec.dailyClears}回`)}${row('実績', `${nAch} / ${ACHIEVEMENTS.length}`)}</div>
          <h3>👹 ボス撃退</h3><div class="wage">${bossRows(rec.boss)}</div>
          <h3>🧑 よくさばいたお客さん</h3><div class="wage">${top.length ? top.map(([k, n]) => row(`${CUSTOMERS[k].emoji} ${esc(CUSTOMERS[k].name)}`, `${n}人`)).join('') : row('まだ記録なし', '')}</div>`;
      } else {
        const c = CHARS[cid];
        const cr = rec.chars[cid] || { shifts: 0, served: 0, faints: 0, boss: {}, best: null, ranks: {} };
        body = `${charTabs}<div class="dchar">${charIcon(c, 'jicon')}<div><b>${esc(c.name)}</b><small>キャラLv${charLv(cid)}${charLv(cid) < charLevelOf(charXp(cid)) ? '（🔒上限）' : ''}</small></div></div><div class="wage">
          ${row('出勤回数', `${cr.shifts}回`)}${row('お会計した人数', `${cr.served.toLocaleString()}人`)}${row('最高ランク', cr.best || '—')}
          ${row('ランクの内訳', RANK_ORDER.map(r => `${r}:${cr.ranks[r] || 0}`).join(' '))}${row('早退（体力切れ）', `${cr.faints}回`)}</div>
          <h3>👹 ボス撃退</h3><div class="wage">${bossRows(cr.boss)}</div>`;
      }
    }
    setScreenHTML(root, `
      <div class="screen title zukanscreen">
        <h2>🏆 実績・成績</h2>
        ${tabs}${body}
        <div class="rowbtns"><button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'bag') {
    const coins = Save.data.coins || 0;
    const sec = RARITIES.map(r => {
      const own = GACHA.pool[r].filter(id => Bag.count(id));
      const list = own.map(id => `<div class="fitem owned ${r === 'LR' ? 'lritem' : ''}" data-lp="item:${id}"><span class="ficon">${ITEMS[id].icon}</span><div><b>${esc(ITEMS[id].name)} <span class="bagn">×${Bag.count(id)}</span></b><small>${esc(ITEMS[id].text)}</small></div>
        ${r === 'LR' ? '<span class="fstate">売れない</span>' : `<button class="btn small buybtn" onclick="Bag.sell('${id}')">1個売る<br>+${GACHA.sell[r].toLocaleString()}円</button>`}</div>`).join('');
      const n = Bag.rarityCount(r);
      const allBtn = r === 'R' && n ? `<button class="btn small ${G.sellAllConfirm ? 'danger' : ''}" onclick="Bag.sellAllR()">${G.sellAllConfirm ? `本当に${n}個売る？（+${(n * GACHA.sell.R).toLocaleString()}円）` : 'Rをまとめて売る'}</button>` : '';
      if (r === 'LR' && !n) return '';
      return `<h3>${RARITY_LABEL[r]} ${n}${r === 'LR' ? '個（上限なし）' : `/${GACHA.cap[r]}個`} <small class="hint">（${own.length}/${GACHA.pool[r].length}種）</small></h3>${allBtn}
        ${list ? `<div class="flist">${list}</div>` : '<p class="hint">まだ持ってない</p>'}`;
    }).join('');
    setScreenHTML(root, `
      <div class="screen title storescreen">
        <div class="titlehead">${muteBtn()}<span class="tcoins">💴 ${coins.toLocaleString()}円</span></div>
        <h2>🎒 カバン</h2>
        <p class="hint">全員共通のアイテム在庫。シフトの最初に1個だけ持っていける（使ったら1個へる）。売値はレア度で決まっているよ</p>
        ${sec}
        <div class="rowbtns"><button class="btn" onclick="G.gachaLast = null; G.screen='gacha'; render()">🎰 ガチャへ</button>
        <button class="btn ghost" onclick="G.sellAllConfirm = false; G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'gacha') {
    const coins = Save.data.coins || 0;
    const last = G.gachaLast;
    const multi = G.gachaMulti;
    const lastBox = multi ? `<div class="gmulti">${multi.map(x => `<div class="gm gres-${x.r}" data-lp="item:${x.id}">${RARITY_LABEL[x.r]}<span>${ITEMS[x.id].icon}</span><small>${esc(ITEMS[x.id].name)}</small></div>`).join('')}</div>${multi.stopped ? `<p class="hint">${esc(multi.stopped)}</p>` : ''}` : last ? `<div class="gres gres-${last.r}">${RARITY_LABEL[last.r]}<span class="gicon">${ITEMS[last.id].icon}</span><b>${esc(ITEMS[last.id].name)}</b><small>${esc(ITEMS[last.id].text)}</small>${G.gachaOver ? '' : `<small class="hint">カバンに入れた（${RARITY_LABEL[last.r]} ${Bag.rarityCount(last.r)}/${GACHA.cap[last.r]}）</small>`}</div>` : '<div class="gres empty">🎰</div>';
    const over = G.gachaOver ? (() => {
      const r = itemRarity(G.gachaOver);
      const own = GACHA.pool[r].filter(id => Bag.count(id));
      return `<div class="modal"><div class="modal-in evbox">
        <h2>🎒 カバンの${RARITY_LABEL[r]}がいっぱい！</h2>
        <p>${ITEMS[G.gachaOver].icon} <b>${esc(ITEMS[G.gachaOver].name)}</b>：${esc(ITEMS[G.gachaOver].text)}</p>
        <div class="evchoices"><button class="evbtn" onclick="Gacha.sellNew()"><b>これをその場で売る（+${GACHA.sell[r].toLocaleString()}円）</b></button>
        ${own.map(id => `<button class="evbtn" onclick="Gacha.swap('${id}')"><b>${ITEMS[id].icon}${esc(ITEMS[id].name)}（×${Bag.count(id)}）を1個売って入れる</b><small>+${GACHA.sell[r].toLocaleString()}円</small></button>`).join('')}</div>
      </div></div>`;
    })() : '';
    const pool = GACHA_RARITIES.map(r => `<p class="gpool">${RARITY_LABEL[r]} ${Math.round(GACHA.rates[r] * 100)}%：${GACHA.pool[r].map(id => ITEMS[id].icon).join('')}</p>`).join('');
    setScreenHTML(root, `
      <div class="screen title storescreen gachascreen">
        <div class="titlehead">${muteBtn()}<span class="tcoins">💴 ${coins.toLocaleString()}円</span></div>
        <h2>🎰 アイテムガチャ</h2>
        ${lastBox}
        <p class="pity">SSR確定まで あと <b>${Gacha.left()}</b> 回</p>
        <div class="rowbtns"><button class="btn big" ${coins < GACHA.price ? 'disabled' : ''} onclick="Gacha.roll()">1回引く<br><small>${GACHA.price.toLocaleString()}円</small></button>
        <button class="btn big gacha10" ${coins < GACHA.price * 10 ? 'disabled' : ''} onclick="Gacha.roll10()">10連<br><small>${(GACHA.price * 10).toLocaleString()}円</small></button></div>
        <div class="gpools">${pool}</div>
        <p class="hint">出たアイテムはカバンへ（R ${GACHA.cap.R}個・SR ${GACHA.cap.SR}個・SSR ${GACHA.cap.SSR}個まで）。${GACHA.pity}回引くとSSRが1個確定</p>
        <div class="rowbtns"><button class="btn" onclick="G.sellAllConfirm = false; G.screen='bag'; render()">🎒 カバンへ</button>
        <button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
        ${over}
      </div>`);
    return;
  }

  if (s === 'zukan') {
    const z = Save.data.zukan;
    const tab = G.zukanTab || 'cust';
    const custIds = Object.keys(CUSTOMERS).filter(k => CUSTOMERS[k].kind !== 'boss');
    const bossIds = Object.keys(CUSTOMERS).filter(k => CUSTOMERS[k].kind === 'boss');
    const cardIds = [...Object.keys(CARDS), ...Object.keys(SKILL_CARDS)];
    const itemIds = [...Object.keys(ITEMS), ...Object.keys(BRING).map(k => 'b_' + k)];
    const tile = (found, icon, name, sub, desc) => found
      ? `<div class="ztile"><span class="zicon">${icon}</span><div><b>${esc(name)}</b>${sub ? `<small class="zsub">${esc(sub)}</small>` : ''}<small>${esc(desc)}</small></div></div>`
      : '<div class="ztile unknown"><span class="zicon">❔</span><div><b>？？？</b><small>まだ出会っていない</small></div></div>';
    const custTile = k => { const d = CUSTOMERS[k]; const tr = effectText(d, null).replace(/<\/span>/g, '／').replace(/<[^>]+>/g, '').replace(/／$/, ''); return tile(z.cust[k], d.emoji, d.name, `${KIND_LABEL[d.kind] || ''}・手間${d.need}`, (d.say ? `「${d.say}」` : (d.moods ? `「${d.moods[0].say}」` : '')) + (tr ? ` ${tr}` : '')); };
    const lists = {
      cust: { label: '🧑 お客さん', ids: custIds, html: custIds.map(custTile) },
      boss: { label: '👹 ボス', ids: bossIds, html: bossIds.map(custTile) },
      card: { label: '🃏 カード', ids: cardIds, html: cardIds.map(k => { const d = CARDS[k] || SKILL_CARDS[k]; const owner = d.char ? CHARS[d.char].name + '専用' : d.rarity === 'skill' ? (d.awake ? '覚醒必殺' : '必殺') : '共通'; return tile(z.card[k], d.rarity === 'rare' ? '🌟' : d.rarity === 'skill' ? '💥' : '🃏', d.name, `${owner}・コスト${d.cost}${d.rarity === 'rare' ? '・レア' : ''}`, d.text.replace(/\n/g, ' ')); }) },
      item: { label: '🎒 アイテム', ids: itemIds, html: itemIds.map(k => { if (k.startsWith('b_')) { const b = BRING[k.slice(2)]; return tile(z.item[k], b.icon, b.name, '持ち込み', b.desc); } const it = ITEMS[k]; return tile(z.item[k], it.icon, it.name, '使い切り', it.text); }) },
    };
    const zk = { cust: 'cust', boss: 'cust', card: 'card', item: 'item' };
    const count = t => lists[t].ids.filter(k => z[zk[t]][k]).length;
    const tabs = Object.entries(lists).map(([k, l]) => `<button class="rtab ${k === tab ? 'on' : ''}" onclick="G.zukanTab='${k}'; render()">${l.label} ${count(k)}/${l.ids.length}</button>`).join('');
    setScreenHTML(root, `
      <div class="screen title zukanscreen">
        <h2>📖 図鑑</h2>
        <p class="hint">出会ったお客さん、手に入れたカードやアイテムが記録されるよ</p>
        <div class="rtabs">${tabs}</div>
        <div class="zlist">${lists[tab].html.join('')}</div>
        <div class="rowbtns"><button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'howto') {
    setScreenHTML(root, `
      <div class="screen title">
        <h2>❓ あそびかた</h2>
        <div class="rules">
          <p>レジに次々並ぶお客さんを、カードで<b>接客</b>してお会計しよう！</p>
          <p>📖 <b>ことば</b>：<b>シフト</b>＝出勤1回ぶん全体。<b>ステージ</b>＝お客さんの列1回ぶん（1シフトは8ステージ、Deathは10ステージで休憩は4・7ステージ目）。<b>ターン</b>＝お客さん1人ぶん（その人をさばき終わるまで）</p>
          <p>🎚️ <b>難易度</b>：出勤するときに選ぶ。バイトレベルで上の難易度が解放される（Easy／Normal Lv5／Hard Lv10／Very Hard Lv20／Super Hard Lv30／Dangerous Lv40／Death Lv50）。ルールは同じで、手間・人数・クレーマー・ボスが強くなるかわりに給料と経験値が増える。Deathをクリアすると🌈LRアイテムを3つから1つもらえる</p>
          <p>🃏 毎回<b>3枚の選択肢</b>から1枚選んで使う。使うと次の3枚が出てくる<br>
             💗 カード<b>左上のピンクの数字</b>は、使うのに必要な<b>メンタル</b>（ステージ終了時に回復）。<b>メンタルが足りない分は体力💪で払える</b>（カードに「💪-1」と出る。体力が0になる使い方はできない）<br>
             🔄 <b>引き直し</b>：お客さん1人につき1回、無料で3枚を入れかえられる<br>
             🧾 お客さんの<b>手間</b>を0にするとお会計完了<br>
             ➡️ <b>あまった接客は次のお客さんに流れる</b>（オーバーフロー）。手間3の人に接客5なら、残りの2は2人目へ。カードに「◯人に接客」とあるものは1人ずつで流れない<br>
             😣 ステージ終了時に残ったお客さんは、<b>体力💪</b>や<b>メンタル💗</b>を削ってくる<br>
             😤 カードを使うと並んでいる人の<b>イライラ</b>がたまる（クレーマーは毎回、ほかの人は2枚ごと）。満タンになるとその場で文句を言われる<br>
             😌 列が長くて「+N人」にまとめられている人は、見えていない間は<b>イライラしない</b>（ボスはいつも見えていて、イライラもたまる）<br>
             🗣️ <b>注意する</b>：先頭の非常識なお客さんを帰らせる（体力-${CAUTION.hp}・メンタル-${CAUTION.mental}、成功${Math.round(CAUTION.success * 100)}%、1ステージ1回。大元さんはコスト半分、岩田舎くんは必ず成功）。成功すると並んでいる全員のイライラ-1、たまに次の人がお礼でメンタル+3<br>
             🛡️ <b>ガード</b>で体力ダメージを防げる<br>
             ✋ <b>ふせぐ</b>：お客さんの文句（キレた時・ステージ終了で残った時）を1回まるごとなかったことにする。そのカードでキレても防げる。次のステージには消える<br>
             🎬 演出が長いときはタップで飛ばせる。タイトルの「🎬 演出」で短め・なしにもできる<br>
             🎒 使い切りの<b>アイテムは最大${itemSlots(curLevel())}つ</b>まで（バイトレベルで増える）。いっぱいのときにもらうと、入れかえるか受け取らないかを選べる<br>
             🎒 <b>カバン</b>：全員共通のアイテム在庫。シフトの最初に1個だけ持っていける（使ったら在庫-1、使わなければ戻る）。🎰<b>ガチャ</b>（1回${GACHA.price.toLocaleString()}円・R/SR/SSR、${GACHA.pity}回でSSR確定）で増やせて、いらないものは売れる<br>
             🏅 <b>キャラLv</b>（最大10）：その店員で出勤するほど上がる。Lv2〜4でメンタル+1ずつ、Lv5で体力+1、Lv6〜9でスキルカードが強化、Lv10で体力・メンタル+3。上がるたびにセリフも増える。<b>バイトLvで上限が開く</b>：Lv1〜は3まで、Lv10〜6、Lv20〜7、Lv30〜8、Lv40〜9、Lv45〜10（経験値はためておける）<br>
             🧴 <b>持ち込みアイテム</b>（水筒・ハンドクリーム・メモ帳など）は、シフトごとにランダムで1つ自動で持っていく。買わなくてもOK</p>
          <p>1シフトは8ステージ。4ステージ目は休憩（店長の差し入れでアイテムが1つもらえる）。ステージを乗り切るたびにカードが1枚増える。体力が0になる前に、最後の大物クレーマーを乗り切ろう！</p>
          <p>💴 給料は<b>所持金</b>として貯まる。🏪お店で家具や店員アイテムを買って、🏠部屋に置くと店員が強くなるよ。</p>
        </div>
        <button class="btn ghost" onclick="G.screen = G.howtoBack || 'title'; G.howtoBack = null; render()">もどる</button>
      </div>`);
    return;
  }

  if (s === 'room') {
    const cid = G.roomChar && !charLocked(CHARS[G.roomChar]) ? G.roomChar : 'hinata';
    const room = FURNITURE[cid];
    const ch = CHARS[cid];
    const ids = Object.keys(room.items);
    const owned = ids.filter(k => Save.data.furn.includes(k));
    const complete = owned.length === ids.length;
    const tabs = charsInOrder().map(([k, c]) => charLocked(c)
      ? `<button class="rtab lockedtab" disabled>🔒 Lv${c.unlockLv}</button>`
      : `<button class="rtab ${k === cid ? 'on' : ''}" onclick="G.roomChar='${k}'; render()">${charIcon(c, 'rticon')}${esc(c.name)}</button>`).join('');
    const pieces = ids.map(k => {
      const f = room.items[k];
      const has = Save.data.furn.includes(k);
      return `<div class="fpiece ${has ? '' : 'ghost'}" style="left:${f.pos[0]}%;top:${f.pos[1]}%">${has ? f.icon : '？'}</div>`;
    }).join('');
    const list = ids.map(k => {
      const f = room.items[k];
      const has = Save.data.furn.includes(k);
      return `<div class="fitem ${has ? 'owned' : ''}"><span class="ficon">${f.icon}</span><div><b>${esc(f.name)}</b><small>${esc(f.desc)}</small></div>
        <span class="fstate">${has ? '✅ 設置済み' : '🏪 お店で買える'}</span></div>`;
    }).join('');
    const charms = [ch.charm, ...(CHARM_ALT[cid] || []).filter(c => Save.data.charms.includes(c.id))];
    const sel = charmDef(cid).id;
    const charmList = charms.map(c => `<button class="charmpick ${c.id === sel ? 'on' : ''}" onclick="equipCharm('${cid}', '${c.id}')">
      <span class="ficon">${c.icon}</span><div><b>${esc(c.name)}</b><small>${esc(c.desc)}</small></div>${c.id === sel ? '<span class="fstate">装備中</span>' : ''}</button>`).join('');
    setScreenHTML(root, `
      <div class="screen title roomscreen">
        <div class="titlehead">${muteBtn()}<span class="tcoins">💴 ${(Save.data.coins || 0).toLocaleString()}円</span></div>
        <h2>🏠 店員の部屋</h2>
        <div class="rtabs">${tabs}${futureSlots('tab')}</div>
        <div class="roombox ${complete ? 'complete' : ''}" style="--wall:${room.wall};--floor:${room.floor}">
          ${pieces}
          <div class="rchar">${charIcon(ch, 'rcicon')}</div>
          ${complete ? '<div class="rdone">🎉 部屋完成！</div>' : `<div class="rcount">家具 ${owned.length}/${ids.length}</div>`}
        </div>
        <h3>家具</h3>
        <div class="flist">${list}</div>
        ${(() => { const sh = Object.entries(SHARED_FURN).filter(([k]) => Save.data.furn.includes(k)); return `<h3>みんなの小物（全員に効く）</h3>${sh.length ? `<div class="flist">${sh.map(([, f]) => `<div class="fitem owned"><span class="ficon">${f.icon}</span><div><b>${esc(f.name)}</b><small>${esc(f.desc)}</small></div><span class="fstate">✅</span></div>`).join('')}</div>` : '<p class="hint">お店で安く買えるよ</p>'}`; })()}
        <h3>店員アイテム（タップで付け替え）</h3>
        <div class="flist">${charmList}</div>
        ${charms.length === 1 ? '<p class="hint">ほかの店員アイテムはお店で買えるよ</p>' : ''}
        <div class="rowbtns"><button class="btn" onclick="G.screen='store'; render()">🏪 お店へ</button>
        <button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'store') {
    const lv = curLevel();
    const coins = Save.data.coins || 0;
    const row = (icon, name, desc, price, owned, needLv, onclick) => {
      const locked = lv < needLv;
      if (G.storeBuyable && (owned || locked || coins < price)) return '';
      const btn = owned ? '<span class="fstate">✅ 購入済み</span>'
        : locked ? `<span class="fstate lock">🔒 Lv${needLv}で解禁</span>`
        : `<button class="btn small buybtn" ${coins < price ? 'disabled' : ''} onclick="${onclick}">${price.toLocaleString()}円</button>`;
      return `<div class="fitem ${owned ? 'owned' : ''} ${locked ? 'locked' : ''}"><span class="ficon">${locked ? '❔' : icon}</span>
        <div><b>${locked ? '？？？' : esc(name)}</b><small>${locked ? 'バイトレベルを上げると買えるようになる' : esc(desc)}</small></div>${btn}</div>`;
    };
    const furn = charsInOrder().map(([cid]) => [cid, FURNITURE[cid]]).filter(([, r]) => r).filter(([cid]) => !charLocked(CHARS[cid])).map(([cid, room]) => { const rows = Object.entries(room.items).map(([k, f]) => row(f.icon, f.name, f.desc, f.price, Save.data.furn.includes(k), FURN_LV[k] || 1, `buyFurn('${k}')`)).join(''); return rows ? `
      <h4>${charIcon(CHARS[cid], 'rticon')} ${esc(CHARS[cid].name)}の部屋</h4>
      ${rows}` : ''; }).join('');
    const charms = Object.entries(CHARM_ALT).filter(([cid]) => !charLocked(CHARS[cid])).map(([cid, list]) => list.map(c =>
      row(c.icon, `${c.name}（${CHARS[cid].name}）`, c.desc, c.price, Save.data.charms.includes(c.id), c.lv, `buyCharm('${c.id}')`)).join('')).join('');
    const brings = Object.keys(BRING_PRICE).map(id => row(BRING[id].icon, BRING[id].name, BRING[id].desc, BRING_PRICE[id], bringUnlocked().includes(id), BRING_LV[id] || 1, `buyBring('${id}')`)).join('');
    setScreenHTML(root, `
      <div class="screen title storescreen">
        <div class="titlehead">${muteBtn()}<span class="tcoins">💴 ${coins.toLocaleString()}円</span><span class="tlv">⭐ バイトLv${lv}</span></div>
        <h2>🏪 お店</h2>
        <p class="hint">シフトの給料で買える。バイトレベルが上がると品ぞろえが増えるよ</p>
        <div class="chips storefilter"><button class="chip ${G.storeBuyable ? '' : 'on'}" onclick="G.storeBuyable = false; render()">ぜんぶ表示</button><button class="chip ${G.storeBuyable ? 'on' : ''}" onclick="G.storeBuyable = true; render()">💴 いま買える物だけ</button></div>
        ${(() => {
          const shared = Object.entries(SHARED_FURN).map(([k, f]) => row(f.icon, f.name, f.desc, f.price, Save.data.furn.includes(k), f.lv || 1, `buyFurn('${k}')`)).join('');
          const sec = (title, body, note = '') => body ? `<h3>${title}</h3>${note}<div class="flist">${body}</div>` : '';
          const all = sec('🧺 みんなの小物（安い・全員に効く）', shared) + sec('🛋️ 家具（部屋に置くとずっと強くなる）', furn) + sec('🎒 店員アイテム（買うとそのキャラに装備）', charms)
            + sec('🎁 持ち込みアイテムの解禁', brings, '<p class="hint">解禁すると、シフト開始時のランダム持ち込みに出るようになる</p>');
          return all || '<p class="hint">いまの所持金で買える物はないよ。シフトでかせごう！</p>';
        })()}
        <div class="rowbtns"><button class="btn" onclick="G.roomChar = G.roomChar || 'hinata'; G.screen='room'; render()">🏠 部屋へ</button>
        <button class="btn ghost" onclick="G.screen='title'; render()">もどる</button></div>
      </div>`);
    return;
  }

  if (s === 'char') {
    const tiles = charsInOrder().map(([id, c]) => charLocked(c)
      ? `<div class="ctile locked"><span class="ctlock">🔒</span><b>？？？</b><small>${esc(c.role)}</small><small class="ctst">Lv${c.unlockLv}で加入</small></div>`
      : `<button class="ctile" onclick="G.charDetail='${id}'; render()">${charIcon(c, 'cticon')}<b>${esc(c.name)}</b><small class="ctlv">キャラLv${charLv(id)}</small><small class="cttype">${esc(c.style || '')}</small><small class="ctst">💪${c.hp} 💗${c.mental}</small>${unequippedCharms(id).length ? '<small class="ctwarn">⚠️アイテム未装備</small>' : ''}</button>`).join('');
    const future = FUTURE_CHARS.map(lv => `<div class="ctile locked"><span class="ctlock">🔒</span><b>？？？</b><small>近日加入予定</small><small class="ctst">Lv${lv}で加入</small></div>`).join('');
    let detail = '';
    const did = G.charDetail;
    if (did && CHARS[did] && !charLocked(CHARS[did])) {
      const c = CHARS[did];
      const sig = [...new Set(c.deck)].filter(k => CARDS[k].char).map(k => cardHTML(k, '', 'mini')).join('');
      const cm = charmDef(did);
      const ff = furnFx(did);
      const bonus = [ff.maxHp ? `💪+${ff.maxHp}` : '', ff.maxMental ? `💗+${ff.maxMental}` : ''].filter(Boolean).join(' ');
      const clv = charLv(did), cbn = charLvBonus(clv);
      const cbText = [cbn.hp ? `💪+${cbn.hp}` : '', cbn.mental ? `💗+${cbn.mental}` : '', cbn.skill ? `スキル強化+${cbn.skill}` : ''].filter(Boolean).join(' ');
      detail = `<div class="modal" onclick="if (event.target === this) { G.charDetail = null; render(); }"><div class="modal-in chardetail">
        <div class="chead">${charIcon(c, 'cemoji')}
          <div><div class="cname2">${esc(c.name)}</div><div class="crole">${esc(c.role)}・${esc(c.style || '')}</div>
          <div class="cstat">${(() => {
            const cs = charmStat(did);
            const hpB = cbn.hp + ff.maxHp + cs.hp, mB = cbn.mental + ff.maxMental + cs.mental;
            const sg = (n) => (n > 0 ? '+' : '') + n;
            const why = (lv, fu, it) => [lv ? `キャラLv${sg(lv)}` : '', fu ? `家具${sg(fu)}` : '', it ? `${cm.name}${sg(it)}` : ''].filter(Boolean).join('・');
            return `💪 体力 ${c.hp}${hpB ? `→<b>${c.hp + hpB}</b><small>（${why(cbn.hp, ff.maxHp, cs.hp)}）</small>` : ''} ・ 💗 メンタル ${c.mental}${mB ? `→<b>${c.mental + mB}</b><small>（${why(cbn.mental, ff.maxMental, cs.mental)}）</small>` : ''}`;
          })()}<br><small class="hint">持ち込みアイテムで増えることもあるよ（🧴ハンドクリームならメンタル+${BRING_CREAM_MENTAL}）</small></div></div></div>
        ${(() => {
          // その場で付け替え・カバンから持っていくものを選ぶ
          const own = (CHARM_ALT[did] || []).filter(x => Save.data.charms.includes(x.id));
          const charmRow = own.length ? `<div class="quickrow"><span class="qlabel">🎒 店員アイテム</span><div class="chips">${[c.charm, ...own].map(x => `<button class="chip ${x.id === cm.id ? 'on' : ''}" onclick="equipCharm('${did}', '${x.id}')">${x.icon}${esc(x.name)}</button>`).join('')}</div></div>` : '';
          const warn = unequippedCharms(did).length ? '<p class="warnline">⚠️ 買った店員アイテムを付けてないよ！下からタップで装備できる</p>' : '';
          const bagIds = RARITIES.flatMap(r => GACHA.pool[r].filter(id => Bag.count(id)));
          const pre = G.bagPre && G.bagPre !== 'none' && !Bag.count(G.bagPre) ? 'ask' : (G.bagPre || 'ask');
          if (bagIds.includes(pre)) bagIds.sort((x, y) => (y === pre) - (x === pre));   // 選んでいるものを先頭に
          const bagRow = bagIds.length ? `<div class="quickrow"><span class="qlabel">🎁 カバンから持っていく</span><div class="chips">
            <button class="chip ${pre === 'ask' ? 'on' : ''}" onclick="G.bagPre='ask'; render()">出勤してから選ぶ</button>
            <button class="chip ${pre === 'none' ? 'on' : ''}" onclick="G.bagPre='none'; render()">持っていかない</button>
            ${bagIds.map(id => `<button class="chip ${pre === id ? 'on' : ''}" onclick="G.bagPre='${id}'; render()">${RARITY_LABEL[itemRarity(id)]}${ITEMS[id].icon}${esc(ITEMS[id].name)}×${Bag.count(id)}</button>`).join('')}</div>
            ${pre !== 'ask' && pre !== 'none' ? `<small class="qnote">${ITEMS[pre].icon}<b>${esc(ITEMS[pre].name)}</b>：${esc(ITEMS[pre].text)}（ランダム持ち込みはなし）</small>` : ''}</div>` : '';
          return warn + charmRow + bagRow;
        })()}
        <p class="passive charlvline">🏅 キャラLv${clv}/10${cbText ? `（${cbText}）` : ''}${clv < charLevelOf(charXp(did)) ? `<br><small>🔒 バイトLvが足りなくて上限（Lv${clv}）。${charLvNextUnlock(curLevel()) ? `バイトLv${charLvNextUnlock(curLevel()).lv}でLv${charLvNextUnlock(curLevel()).cap}まで解放` : ''}（経験値はたまってる）</small>` : clv < 10 && charLvNextUnlock(curLevel()) && clv >= charLvCap(curLevel()) ? `<br><small>🔒 次の解放：バイトLv${charLvNextUnlock(curLevel()).lv}でキャラLv${charLvNextUnlock(curLevel()).cap}まで</small>` : ''}<br><small>💬「${esc(CHAR_LINES[did][clv - 1])}」</small></p>
        <p>${esc(c.desc)}</p>
        ${c.passive ? `<p class="passive">⭐ ${esc(c.passive)}</p>` : ''}
        ${cm ? `<p class="passive charmline">${cm.icon} 店員アイテム「${esc(cm.name)}」：${esc(cm.desc)}</p>` : ''}
        <div class="choices left">${cardHTML(skillIdOf(did), '', 'mini')}${sig}</div>
        ${clv < 10 && SKILL_AWAKE[did] ? `<p class="hint">🌟 キャラLv10（バイトLv45で解放）で必殺が覚醒 →「${esc(SKILL_CARDS[SKILL_AWAKE[did]].name)}」</p>` : ''}
        <div class="rowbtns"><button class="btn big" onclick="G.charDetail = null; G.chooseChar('${did}')">この店員で出勤！</button>
        <button class="btn ghost" onclick="G.charDetail = null; render()">とじる</button></div>
      </div></div>`;
    }
    setScreenHTML(root, `<div class="screen chars">
      <h2>今日シフトに入るのは？</h2>
      <p class="hint">タップでくわしく見る</p>
      ${G.mode === 'single' && Save.data.bossStock && CARDS[Save.data.bossStock] ? `<p class="stockline">🎁 持ち込みレア「${esc(CARDS[Save.data.bossStock].name)}」${CARDS[Save.data.bossStock].char ? `（${esc(CHARS[CARDS[Save.data.bossStock].char].name)}専用）` : ''}が最初からデッキに入るよ</p>` : ''}
      <div class="ctiles">${tiles}${future}</div>
      <button class="btn ghost" onclick="G.screen='modes'; render()">もどる</button>
      ${detail}
    </div>`);
    return;
  }

  if (s === 'tut') { Tut.screen(root); return; }
  if (s === 'turn') {
    const p = G.player;
    const tgt = G.currentTarget();
    const next = G.front(1)[0];
    const next2 = (G.bring === 'memo2' || G.bring === 'watch' || G.charm() === 'rougankyo') ? G.front(2)[1] : null;
    const next3 = G.bring === 'watch' ? G.front(3)[2] : null;
    // 列：会計済みは左にまとめて小さく、後ろの人は先頭と同じデザインのミニ版。多すぎる分は「+N人」
    const backAll = G.waiting().filter(c => c !== next).length;
    // 画面の幅に入るぶんだけ後ろの人を出す（入りきらない分は「+N人」）
    const flashN = G.queue.filter(c => c.done && (c.justPaid || c.justLeft || c.justSnapped)).length;
    const room = Math.max(2, Math.floor((Math.min(window.innerWidth || 390, 520) - 30 - 140 - (G.queue.some(c => c.done) ? 30 : 0) - flashN * 44) / 44));
    const BACK_MAX = backAll > room ? Math.max(1, room - 1) : room;
    // ボスは「+N人」に畳まず、いつも見えるようにする
    const backList = G.waiting().filter(c => c !== next);
    const showSet = new Set(backList.slice(0, BACK_MAX));
    const bossBack = backList.find(c => CUSTOMERS[c.id].kind === 'boss' && !showSet.has(c));
    if (bossBack && showSet.size) { showSet.delete(backList[BACK_MAX - 1]); showSet.add(bossBack); }
    let doneN = 0, backN = 0, overN = 0;
    // 同じタイプが2人以上いるステージは ①② と色で見分ける
    const dupIds = new Set();
    // 伏せている人は数えない（後ろに同じタイプがいることがバレないように）
    const isHidden = c => !c.done && ((c !== next && c !== next2 && c !== next3 && G.charm() !== 'incom') || G.blackout);
    { const cnt = {}; G.queue.filter(c => !isHidden(c)).forEach(c => { cnt[c.id] = (cnt[c.id] || 0) + 1; if (cnt[c.id] > 1) dupIds.add(c.id); }); }
    const noTag = c => (dupIds.has(c.id) && c.no ? `<span class="cno n${((c.no - 1) % 4) + 1}">${custNo(c.no)}</span>` : '');
    const custHTML = c => {
      const def = CUSTOMERS[c.id];
      // 次のお客さんだけタイプが分かる。後ろの人は伏せておく
      const hidden = isHidden(c);
      const cls = [!hidden && dupIds.has(c.id) && c.no ? `dup n${((c.no - 1) % 4) + 1}` : '', c.done ? (c.left ? 'gone' : 'paid') : '', tgt === c ? 'target' : '', hidden ? 'hidden' : '', !hidden && def.kind === 'boss' ? 'boss' : '',
        G.enterAnim ? 'enter' : '', c.justPaid ? 'justpaid' : '', c.justLeft ? 'justleft' : '', c.justSnapped ? 'justleft' : '', c.justCut ? 'cutin' : ''].join(' ');
      c.justPaid = false; c.justLeft = false; c.justSnapped = false; c.justCut = false;
      const isFront = c === next;
      let body;
      if (c.done) {
        body = `<div class="cemo">${c.handed ? '👔' : c.left ? '💨' : '🙆'}</div>${noTag(c)}`;
      } else if (!isFront || hidden) {
        const pct = Math.max(0, Math.min(100, (c.rest / c.need) * 100));
        body = `<div class="cemo">${hidden ? '👤' : def.emoji}</div>${hidden ? '' : noTag(c)}<div class="minibar"><i style="width:${pct}%"></i></div>${restMini(c)}${irrGauge(c, true)}${c.gossip > 0 ? `<div class="gossip mini">💬${c.gossip}</div>` : ''}`;
      } else {
        body = `<div class="cemo">${def.emoji}</div><div class="cinfo"><div class="cn">${esc(def.name)}${dupIds.has(c.id) && c.no ? ` <span class="cno inline n${((c.no - 1) % 4) + 1}">${custNo(c.no)}</span>` : ''}</div>
          ${bar(c.rest, c.need, 'need')}${irrGauge(c)}${c.gossip > 0 ? `<div class="gossip">💬 世間話${c.gossip}<small>（カード1枚ごとに手間-${c.gossip}）</small></div>` : ''}<div class="eff">${effectText(def, c)}</div></div>`;
      }
      return `<div class="cust ${cls} ${c.done ? 'done' : ''} ${isFront ? 'front' : 'small'}" id="cust-${c.key}" style="--i:${c.key}" ${c.done ? '' : `data-lp="cust:${c.key}:${hidden ? 1 : 0}" onclick="showInfo('cust:${c.key}:${hidden ? 1 : 0}')"`}>${isFront ? '<div class="nexttag">先頭</div>' : ''}${body}</div>`;
    };
    const parts = [];
    const folded = new Set();
    G.queue.forEach(c => {
      if (c.done) {
        // さっき帰った人だけ演出のために出す。あとはまとめる
        if (c.justPaid || c.justLeft || c.justSnapped) parts.push(custHTML(c)); else doneN++;
        return;
      }
      if (c !== next && !showSet.has(c)) { if (!overN) parts.push('%%MORE%%'); overN++; folded.add(c.key); return; }
      if (c !== next) backN++;
      parts.push(custHTML(c));
    });
    const queue = (doneN ? `<div class="qchip done" title="会計がすんだお客さん">🙆<b>${doneN}</b></div>` : '')
      + parts.join('').replace('%%MORE%%', overN ? `<div class="qchip more" title="まだ後ろに並んでいる（見えていない間はイライラしない）">+${overN}人<small>😌</small></div>` : '');
    G.folded = [...folded];
    let drawnIdx = 0;
    const hand = G.hand.map((c, i) => {
      const d = CARDS[c.id];
      const drawn = G.justDrawn.has(c.uid);
      const attrs = `data-key="card-${c.uid}" onclick="G.tapCard(${i})"${drawn ? ` style="--d:${drawnIdx++}"` : ''}`;
      const ec = G.cardCost(d);
      const hc = G.hpCost(ec);
      return cardHTML(c.id, attrs, (!G.canPay(ec) ? 'unplayable' : hc ? 'hppay' : '') + (drawn ? ' drawn' : ''), hc && G.canPay(ec) ? hc : 0, ec !== d.cost ? ec : null, serveNote(d));
    }).join('');
    G.justDrawn = new Set();
    G.enterAnim = false;
    const ch = CHARS[G.charId];
    const sk = SKILL_CARDS[skillIdOf(G.charId)];
    const skillCls = G.skillUsed ? 'used' : (!G.canPay(G.skillCost()) || (sk.canUse && !sk.canUse(G))) ? 'unplayable' : '';
    setScreenHTML(root, `${topbar()}<div class="screen turn">
      ${shiftTrack()}
      ${G.tutorial ? Tut.bar() : ''}
      <div class="queue">${queue}</div>
      <div class="log ${G.log.length ? '' : 'blank'}" onclick="G.logOpen = true; render()" title="タップでログを見返す">${G.log.slice(0, 2).map(esc).join('<br>')}<span class="logmore">📜</span></div>
      ${G.logOpen ? logModal() : ''}
      <div class="player" id="player">
        ${charIcon(ch, 'pemoji')}
        <div class="pbars">
          ${bar(p.hp, p.maxHp, 'hp')}
          ${bar(p.mental, p.maxMental, 'mental')}
        </div>
        <div class="pside">
          <div class="pguard">🛡️ ${p.guard}</div>
          <div class="eqbox"><span class="eqtag">装備</span>
          ${G.bring ? `<div class="pw charm" onclick="G.addLog('${BRING[G.bring].icon} ${esc(BRING[G.bring].name)}：${esc(BRING[G.bring].desc)}${G.bringUsed ? '（使用済み）' : ''}'); render()"><small class="eqkind">今日の持込</small>${BRING[G.bring].icon}${esc(BRING[G.bring].name)}${G.bringUsed ? '✓' : ''}</div>` : ''}
          ${(() => { const cm = charmDef(G.charId); return cm ? `<div class="pw charm" title="${esc(cm.desc)}" onclick="G.addLog('${cm.icon} ${esc(cm.name)}：${esc(cm.desc)}'); render()"><small class="eqkind">固有</small>${cm.icon}${esc(cm.name)}</div>` : ''; })()}
          </div>
          ${ch.learner ? `<div class="pw learnbox" title="覚えたボーナス">📗 い+${G.learned.good} 普+${G.learned.normal} ク+${G.learned.claim}</div>` : ''}
          ${p.shield ? `<div class="pw">✋ふせぐ×${p.shield}</div>` : ''}
          ${p.powers.plus ? `<div class="pw">✨接客+${p.powers.plus}</div>` : ''}
          ${p.nextBonus ? `<div class="pw nori">次の接客+${p.nextBonus}</div>` : ''}
          ${G.turnBonus ? `<div class="pw">このステージ接客+${G.turnBonus}</div>` : ''}
          ${G.turnMult() > 1 ? `<div class="pw nori">✨このステージ接客×${G.turnMult()}</div>` : ''}
          ${G.gumNext ? `<div class="pw nori">🍃次の接客カード ×2（${G.gumNext}回分）</div>` : ''}
          ${p.powers.calmTurn === G.turnIdx + 1 ? '<div class="pw">🪧イライラ止め</div>' : ''}
          ${p.powers.gunte ? `<div class="pw">${G.playedThisTurn === 0 ? '🧤次の1枚コスト-1' : '🧤軍手（次のステージ）'}</div>` : ''}
          ${p.powers.yusen ? `<div class="pw">📻あと${4 - (G.playedThisTurn % 4)}枚でイライラ-1</div>` : ''}
          ${p.powers.angel ? '<div class="pw">🪽天使の羽</div>' : ''}
          ${G.challenge ? `<div class="pw nori">${G.challenge.label || '👔店長チェック中'}</div>` : ''}
          ${G.turnCostUp ? `<div class="pw stallpw">🧾このステージコスト+${G.turnCostUp}</div>` : ''}
          ${G.nextCostUp ? `<div class="pw stallpw">🍱次のカードのコスト+${G.nextCostUp}</div>` : ''}
          ${G.blackout ? `<div class="pw stallpw">🔦停電中</div>` : ''}
          ${G.pickLeft || G.pendingPick ? `<div class="pw nori">🛒もう1枚えらべる</div>` : ''}
          ${G.extraPick && G.hand.length ? `<button class="btn small skippick" onclick="G.skipPick()" ${G.busy ? 'disabled' : ''}>もう1枚は使わない${G.studyPick ? '（💗+1）' : ''}</button>` : ''}
          ${G.doubleNext ? `<div class="pw nori">🔁次のカード2回発動</div>` : ''}
          ${G.stallActive ? `<div class="pw stallpw">🧔レジ停止中（次の接客が空振り）</div>` : ''}
        </div>
      </div>
      ${G.items.some(Boolean) ? itemBar(true, true) : ''}
      <div class="piles" style="cursor:pointer" onclick="G.pileView=true; render()">山札${G.drawPile.length}・捨て札${G.discard.length}・このステージ${G.playedThisTurn}枚・<u>📚中身と心得を見る</u>${G.waiting().length && CHARS[G.charId].irrEvery === 1 ? '・<b class="irrwarn">1枚ごとに全員😤+1</b>' : ''}${G.waiting().length && CHARS[G.charId].irrEvery !== 1 ? `・${G.playedThisTurn % IRR_EVERY === IRR_EVERY - 1 ? '<b class="irrwarn">次で全員😤+1</b>' : '次はクレーマーだけ😤+1'}` : ''}</div>
      ${Save.data.plays < 2 && G.turnIdx === 0 ? '<div class="costhint">💡 カード左上の数字＝必要なメンタル💗。「😤あと◯」＝キレるまでのカード枚数</div>' : ''}
      ${frontBand(next)}
      <div class="hand">${hand}</div>
      ${G.event && !G.eventHidden ? eventModal() : ''}
      ${!G.event && G.pendingItem ? swapModal() : ''}
      ${!G.event && G.bagChoice && !G.bagConfirm ? bagPickModal() : ''}
      ${G.bagConfirm ? bagConfirmModal() : ''}
      ${G.pileView ? pileModal() : ''}
      ${!G.event && !G.bagChoice && G.bringChoice ? bringModal() : ''}
      ${G.reorderPick ? reorderModal() : ''}
      ${G.tutorial && G.tutorial.phase === 'clear' ? Tut.resultModal() : ''}
      ${!G.event && !G.bringChoice && !G.bagChoice && G.rareChoice ? rareModal() : ''}
      <div class="skillrow"><div class="skillslot">${cardHTML(skillIdOf(G.charId), 'data-key="skill" onclick="G.tapSkill()"', skillCls, !skillCls ? G.hpCost(G.skillCost()) : 0, G.skillCost())}</div>
      <div class="sidebtns">
        ${G.cautionTarget() && !G.cautionUsed ? (() => { const ci = G.cautionInfo(); return `<button class="btn caution" onclick="G.caution()" ${G.busy ? 'disabled' : ''}>🗣️ 注意する<small>${ci.hp ? `💪-${ci.hp} ` : ''}💗-${ci.mental}${ci.success < 1 ? `・成功${Math.round(ci.success * 100)}%` : ''}</small></button>`; })() : ''}
        ${G.front(1)[0] ? `<button class="btn redraw" onclick="G.redraw()" ${G.canRedraw() ? '' : 'disabled'}>🔄 引き直し<small>${(G.front(1)[0].redrawn || 0) >= G.redrawMax() ? 'このお客さんには使った' : `3枚入れかえ・無料・${G.redrawMax() > 1 ? `のこり${G.redrawMax() - (G.front(1)[0].redrawn || 0)}回` : '1人1回'}`}</small></button>` : ''}
        ${G.bring === 'fue' && !G.bringUsed ? `<button class="btn fue" onclick="G.useFue()" ${G.busy ? 'disabled' : ''}>📯 笛<small>イライラ全員0</small></button>` : ''}
        ${G.bagItem && G.bagCommit && !G.bagCommitDone && G.turnIdx === 0 && G.playedThisTurn === 0 ? `<button class="btn ghost" onclick="G.cancelBag()">🎒 持ち込み取消<small>カバンに戻す</small></button>` : ''}
        ${G.tutorial ? '' : `<button class="btn toilet" onclick="G.goToilet()" ${G.busy || !G.toiletReady() ? 'disabled' : ''}>🚻 トイレ<small>${G.dailyRule() && G.dailyRule().noToilet ? 'お題で禁止' : G.toiletReady() ? `💗+${TOILET.mental}` : `ステージ${G.lastToilet + G.toiletCd() + 1}から`}</small></button>
        <button class="btn endturn" onclick="G.endTurn()" ${G.busy ? 'disabled' : ''}>ステージ終了</button>`}
      </div></div>
    </div>`);
    return;
  }

  if (s === 'reward') {
    const cards = G.reward.choices.map(id => cardHTML(id, `onclick="G.takeReward('${id}')"`)).join('');
    setScreenHTML(root, `${topbar()}<div class="screen reward">
      ${shiftTrack()}
      <h2>${G.reward.title ? '💬 雑談タイム' : `ステージ ${G.turnIdx + 1} 終了！`}</h2>
      ${G.reward.gift ? (() => { const gf = G.reward.gift; const it = ITEMS[gf.item]; return gf.chosen
        ? `<p class="restgift">☕ ボス前のひと息：${gf.chosen === 'item' ? (G.pendingItem === gf.item ? `${it.icon}${esc(it.name)}…持ち物がいっぱい！入れかえる？` : gf.skipped ? `${it.icon}${esc(it.name)}は受け取らなかった` : `${it.icon}${esc(it.name)}をもらった！`) : `体力+${BOSS_BREAK.hp}・メンタル+${BOSS_BREAK.mental} 回復！`}</p>`
        : `<div class="bossbreak"><b>☕ ボス戦の前にひと息…どっちにする？</b><div class="restopts">
          <button class="restbtn" onclick="G.takeBossGift('item')"><span class="ricon">${it.icon}</span><b>${esc(it.name)}をもらう</b><small>${esc(it.text)}</small></button>
          <button class="restbtn" onclick="G.takeBossGift('heal')"><span class="ricon">🍵</span><b>お茶でひと休み</b><small>体力+${BOSS_BREAK.hp}・メンタル+${BOSS_BREAK.mental}</small></button></div></div>`; })() : G.reward.item ? `<p class="gotitem">おまけ：${ITEMS[G.reward.item].icon} ${esc(ITEMS[G.reward.item].name)}をもらった！</p>` : ''}
      <p class="hint">${G.reward.title || '新しいカードを1枚デッキに入れよう'}</p>
      <div class="choices">${cards}</div>
      ${G.pendingItem ? swapModal() : ''}
    </div>`);
    return;
  }

  if (s === 'rest') {
    const ri = G.restInfo;
    const cards = G.deck.map(c => cardHTML(c.id, ri.removed ? '' : `onclick="G.restRemove(${c.uid})"`, 'mini')).join('');
    const acts = Object.entries(REST.actions).map(([k, a]) => `
      <button class="restbtn ${ri.acted && ri.acted.includes(k) ? 'used' : ''}" onclick="G.restAction('${k}')" ${ri.acted && ri.acted.includes(k) ? 'disabled' : ''}>
        <span class="ricon">${a.icon}</span><b>${a.name}</b><small>${a.desc}</small></button>`).join('');
    setScreenHTML(root, `${topbar()}<div class="screen rest">
      ${shiftTrack()}
      <h2>☕ 休憩ステージ</h2>
      <p>ひと息ついて 体力が ${ri.healed} 回復した</p>
      ${ri.item ? `<p class="restgift">🎁 店長の差し入れで <b>${ITEMS[ri.item].icon}${esc(ITEMS[ri.item].name)}</b> をもらった！<small>（${esc(ITEMS[ri.item].text)}）</small></p>` : ''}
      ${G.pendingItem ? swapModal() : ''}
      <h3>🗺️ 後半の作戦（1つ選べる）</h3>
      ${ri.plan ? `<p>作戦は「${{ claim: '🎯 クレーマー警戒', focus: '🚀 段取りばっちり', stamina: '💪 気合チャージ' }[ri.plan]}」に決めた！</p>` : '<div class="restopts">'
        + `<button class="restbtn" onclick="G.restPlan('claim')" ${G.planClaim ? 'disabled' : ''}><span class="ricon">🎯</span><b>クレーマー警戒</b><small>${G.planClaim ? '発動中（前半の休憩で選択済み）' : '後半ずっと、クレーマーの我慢+1'}</small></button>`
        + `<button class="restbtn" onclick="G.restPlan('focus')"><span class="ricon">🚀</span><b>段取りばっちり</b><small>次のステージだけ、接客+2・選択肢+1枚</small></button>`
        + `<button class="restbtn" onclick="G.restPlan('stamina')" ${G.planStamina ? 'disabled' : ''}><span class="ricon">💪</span><b>気合チャージ</b><small>${G.planStamina ? '発動中（前半の休憩で選択済み）' : '後半ずっと、ステージ開始時にメンタル+3'}</small></button></div>`}
      <h3>休憩中になにする？${G.restBonus ? '<small class="hint">（📋シフト表：2つ選べる・雑談を選ぶと休憩おわり）</small>' : ri.acted ? '<small class="hint">（📋もう1つ選ぼう）</small>' : ''}</h3>
      <div class="restopts">${acts}</div>
      <h3>🗂️ デッキ整理（1枚だけ外せる・しなくてもOK）</h3>
      ${ri.removed ? `<p>「${esc(CARDS[ri.removed].name)}」をデッキから外した</p>` : '<p class="hint">いらないカードをタップ</p>'}
      <div class="choices ${ri.removed ? 'dim' : ''}">${cards}</div>
    </div>`);
    return;
  }

  if (s === 'result') {
    const r = G.result;
    const lines = r.lines.map(([k, v]) => `<div class="wl"><span>${esc(k)}</span><span>${v.toLocaleString()}円</span></div>`).join('');
    const joined = Object.values(CHARS).filter(c => c.unlockLv && c.unlockLv > r.beforeLv && c.unlockLv <= r.afterLv);
    const joinHtml = joined.map(c => `<div class="joined">${charIcon(c, 'jicon')}<div><b>🎉 新しい店員「${esc(c.name)}」が加入！</b><small>🏠 ${esc(c.name)}の部屋が増えたよ。お店に家具も並んだ</small></div></div>`).join('');
    const lvUp = r.afterLv > r.beforeLv ? `${joinHtml}<div class="levelup">🎊 バイトレベルが ${r.afterLv} に上がった！
      ${(() => { const ps = []; for (let l = r.beforeLv + 1; l <= r.afterLv; l++) (LV_PERKS[l] || []).forEach(t => ps.push(t)); return ps.length ? `<ul class="perks">${ps.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''; })()}
      ${r.unlocked.length ? `<div class="hint">新しく出るようになったカード</div><div class="choices">${r.unlocked.map(id => cardHTML(id, '', 'mini')).join('')}</div>` : ''}</div>` : '';
    const days = MODES[G.mode].days;
    const nextLabel = r.weekOver ? (days > 1 ? '1週間のまとめへ' : 'タイトルへ') : 'ショップへ';
    setScreenHTML(root, `<div class="screen result">
      <h2>📋 本日の評価 <small>${G.dayLabel()}・${esc(r.diffName || G.diff().name)}</small></h2>
      ${moodOn(r) ? `<div class="rankrow">${moodHTML(r)}<div class="rank rank-${r.rank}">${r.rank}</div></div>` : `<div class="rank rank-${r.rank}">${r.rank}</div>`}
      <p class="comment">${esc(r.comment)}</p>
      ${r.bossNote ? `<p class="bossnote">${esc(r.bossNote)}</p>` : ''}
      ${r.rankHint ? `<p class="hint">🏅 ${esc(r.rankHint)}</p>` : ''}
      ${r.lrChoice ? `<div class="lrbox"><b>🌈 Deathクリア！ 伝説のアイテムを1つ選んでカバンへ</b><div class="lrchoices">${r.lrChoice.map(id => `<button class="lrpick ${r.lrPicked === id ? 'on' : ''}" ${r.lrPicked ? 'disabled' : `onclick="G.pickLR('${id}')"`}><span class="rar rar-LR">LR</span><span class="gicon">${ITEMS[id].icon}</span><b>${esc(ITEMS[id].name)}</b><small>${esc(ITEMS[id].text)}</small></button>`).join('')}</div>${r.lrPicked ? `<small>${ITEMS[r.lrPicked].icon}${esc(ITEMS[r.lrPicked].name)}をカバンに入れた！</small>` : ''}</div>` : ''}
      ${r.bossReward ? `<div class="levelup">🎁 ごほうびのレアカード${G.mode === 'week' ? '（デッキに入った）' : `<br><small>次の単発シフトに最初から持ち込めるよ${CARDS[r.bossReward].char ? `（${esc(CHARS[CARDS[r.bossReward].char].name)}で出勤したとき）` : ''}</small>`}<div class="choices">${cardHTML(r.bossReward, '', 'mini')}</div></div>` : ''}
      <div class="score">お会計：<b>${G.stats.served}</b> / ${G.stats.came} 人（${r.rate}%）</div>
      <div class="wage">${lines}<div class="wl total"><span>本日の給料</span><span>${r.wage.toLocaleString()}円</span></div></div>
      ${r.daily ? `<div class="levelup dailyres">${r.daily.ok ? (r.daily.first ? `📅 今日のお題「${esc(r.daily.rule.name)}」クリア！ +${DAILY.reward.toLocaleString()}円` : `📅 お題「${esc(r.daily.rule.name)}」クリア！（ボーナスは今日はもらい済み）`) : `📅 お題「${esc(r.daily.rule.name)}」は失敗…（${esc(r.daily.rule.desc)}）`}</div>` : ''}
      ${(r.achNew || []).map(id => { const a = ACHIEVEMENTS.find(x => x.id === id); return `<div class="achpop">🏆 実績解除！ <b>${a.icon} ${esc(a.name)}</b><small>${esc(a.desc)}・+${a.coin.toLocaleString()}円${a.title ? `・称号「${esc(a.title)}」` : ''}</small></div>`; }).join('')}
      <p class="coinline">💴 所持金 ${(Save.data.coins || 0).toLocaleString()}円 <small>（タイトルのお店で使える）</small></p>
      <p>バイト経験値 +${r.xp}</p>
      ${levelBox()}
      ${lvUp}
      ${charLvBox(r)}
      <button class="btn big" onclick="G.afterResult()">${nextLabel}</button>
      ${r.weekOver && days === 1 ? (G.daily ? `<button class="btn" onclick="G.startDaily()">もう一度お題</button>` : `<div class="rowbtns"><button class="btn" onclick="G.againSame()">🔁 ${esc(CHARS[G.charId].name)}でもう一回出勤</button><button class="btn ghost" onclick="G.chooseMode('single')">店員を選んで出勤</button></div>`) : ''}
    </div>`);
    return;
  }

  if (s === 'shop') {
    const sh = G.shop;
    const items = sh.items.map((it, i) => `<div class="shopitem ${it.sold ? 'sold' : ''}">
        ${cardHTML(it.id, it.sold ? '' : `onclick="G.buy(${i})"`, it.price > G.money && !it.sold ? 'unplayable' : '')}
        <div class="price">${it.sold ? '売り切れ' : it.price.toLocaleString() + '円'}</div></div>`).join('');
    const deck = sh.removing ? `<p class="hint">外すカードをタップ</p><div class="choices">${G.deck.map(c => cardHTML(c.id, `onclick="G.shopRemove(${c.uid})"`, 'mini')).join('')}</div>` : '';
    setScreenHTML(root, `<div class="topbar"><span>🏪 スタッフ用ショップ</span><span>💴 ${G.money.toLocaleString()}円</span>
      <button class="btn small" onclick="showDeck()">🃏${G.deck.length}</button>${muteBtn()}</div>
      <div class="screen shop">
      <h2>給料でカードを買おう</h2>
      <p class="hint">次は ${DAY_NAMES[G.day + 1]}曜日のシフト。買ったカードはこの1週間ずっと使える</p>
      <div class="choices">${items}</div>
      <h3>🎒 アイテム（${G.items.length}/${itemSlots(curLevel())}）</h3>
      <div class="goods">${sh.goods.map((it, i) => `<button class="shopgood ${it.sold ? 'sold' : ''} ${it.sale ? 'sale' : ''}" onclick="G.buyItem(${i})" ${it.sold || G.items.length >= itemSlots(curLevel()) ? 'disabled' : ''}>${it.sale && !it.sold ? '<span class="saletag">日替わり半額</span>' : ''}
        <span class="gicon">${ITEMS[it.id].icon}</span><b>${esc(ITEMS[it.id].name)}</b><small>${esc(ITEMS[it.id].text)}</small>
        <span class="price">${it.sold ? '売り切れ' : G.items.length >= itemSlots(curLevel()) ? '持ち物いっぱい' : it.price.toLocaleString() + '円'}</span></button>`).join('')}</div>
      <button class="btn small ghost" onclick="G.rerollGoods()" ${G.money < SHOP.goodsReroll ? 'disabled' : ''}>🔄 アイテムの品ぞろえを入れかえ（${SHOP.goodsReroll}円）</button>
      ${itemBar(false)}
      <button class="btn ghost" onclick="G.startRemove()" ${sh.removed ? 'disabled' : ''}>
        ${sh.removed ? 'カードを外した' : sh.removing ? 'やめる' : `カードを1枚外す（${SHOP.removePrice.toLocaleString()}円）`}</button>
      ${deck}
      <div><button class="btn big" onclick="G.nextDay()">${DAY_NAMES[G.day + 1]}曜日のシフトへ</button></div>
    </div>`);
    return;
  }

  if (s === 'weekend') {
    const total = G.history.reduce((a, h) => a + h.wage, 0);
    const rows = G.history.map(h => `<div class="wl"><span>${DAY_NAMES[h.day]}曜日</span><span class="rank-mini rank-${h.rank}">${h.rank}</span><span>${h.wage.toLocaleString()}円</span></div>`).join('');
    const full = G.history.length === MODES.week.days && !G.result.fainted;
    setScreenHTML(root, `<div class="screen result">
      <div class="logo">${full ? '🎉' : '😵'}</div>
      <h2>${full ? '1週間おつかれさま！' : `${DAY_NAMES[G.day]}曜日で早退…`}</h2>
      <div class="wage">${rows}<div class="wl total"><span>今週の給料</span><span>${total.toLocaleString()}円</span></div></div>
      ${levelBox()}
      <button class="btn big" onclick="G.chooseMode('week')">もう一度1週間</button>
      <button class="btn ghost" onclick="G.toTitle()">タイトルへ</button>
    </div>`);
  }
}

function levelBox() {
  const xp = Save.data.xp;
  const lv = levelOf(xp);
  const cur = LEVEL_XP[lv - 1];
  const nxt = LEVEL_XP[lv];
  const barHtml = nxt ? bar(xp - cur, nxt - cur, 'xp') : '<div class="hint">最大レベル！</div>';
  return `<div class="levelbox"><b>バイトレベル ${lv}</b>${Save.data.best ? ` <small>ベスト評価 ${Save.data.best}</small>` : ''}${barHtml}</div>`;
}

function showDeck() {
  const counts = {};
  G.deck.forEach(c => { counts[c.id] = (counts[c.id] || 0) + 1; });
  const cards = Object.entries(counts).map(([id, n]) =>
    `<div class="deckitem">${cardHTML(id, '', 'mini')}<span class="cnt">×${n}</span></div>`).join('');
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-in"><h2>デッキ（${G.deck.length}枚）</h2>
    <div class="choices">${cards}</div>
    <button class="btn">閉じる</button></div>`;
  m.onclick = (ev) => { if (ev.target === m || ev.target.tagName === 'BUTTON') m.remove(); };
  document.body.appendChild(m);
}

render();
