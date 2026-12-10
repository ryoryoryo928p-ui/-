// ===== 🛠 開発者モード =====
// タイトルの「💾 セーブコード」→「コードを読みこむ」に DEV_CODE を入れると ON/OFF。
// ON の間はセーブに書かない（終了すると ON にした時点のデータに戻る）。
const DEV_CODE = 'SEKKYAKU-DEV-7731';

const Dev = {
  on: false,
  backup: null,
  god: false,
  open: false,
  miniOn: true,
  prob: { night: 'rand', luck: 'rand', gacha: 'rand', caution: 'rand', event: 'rand', stray: 'rand' },
  PROBS: {
    night: { label: '🌙 深夜シフト', opts: [['rand', 'ランダム'], ['on', '必ず深夜'], ['off', '必ず昼']] },
    luck: { label: '🍀 石町ちゃんのドジ・大成功', opts: [['rand', 'ランダム'], ['doji', '必ずドジ'], ['crit', '必ず大成功'], ['super', '必ず超大成功'], ['none', '必ずふつう']] },
    gacha: { label: '🎰 ガチャのレア度', opts: [['rand', 'ランダム'], ['SSR', '必ずSSR'], ['SR', '必ずSR'], ['R', '必ずR']] },
    caution: { label: '🗣️ 注意する', opts: [['rand', 'ランダム'], ['ok', '必ず成功'], ['ng', '必ず失敗']] },
    event: { label: '🎲 接客イベント', opts: [['rand', 'ランダム'], ['on', '毎ステージ（上限まで）'], ['off', '出ない']] },
    stray: { label: '👹 通りすがりボス（Very Hard〜）', opts: [['rand', 'ランダム'], ['on', '毎ステージ'], ['off', '出ない']] },
  },
  probValue(k) {
    const v = this.prob[k];
    if (k === 'night' || k === 'event' || k === 'stray') return v === 'on';
    if (k === 'caution') return v === 'ok';
    if (k === 'luck') return v === 'none' ? null : v;
    return v;
  },
  queue: [],       // 指定した並び（空ならふつうに決まる）
  bring: null,     // 持ち込み（null=ふつう、'none'=なし、id）
  charm: {},       // キャラごとの固有アイテム
  logs: [],
  stack: [],
  n: 0,

  // ---------- ON / OFF ----------
  toggle() {
    if (!this.on) {
      this.backup = JSON.stringify(Save.data);
      this.on = true;
      this.logs = []; this.n = 0;
      toast('🛠 開発者モード ON（セーブには残らないよ）');
    } else {
      this.exit();
      return;
    }
    this.draw();
    render();
  },
  exit() {
    if (!this.on) return;
    this.on = false;
    try { Save.data = JSON.parse(this.backup); } catch (e) { /* */ }
    Save.fix();
    this.backup = null;
    this.open = false;
    G.tutorial = null;
    G.screen = 'title';
    G.busy = false;
    toast('🛠 開発者モードを終了。データを元に戻した');
    this.draw();
    render();
  },

  // ---------- 詳細ログ ----------
  active(g) { return this.on || (g && g.tutorial); },
  snap(g) {
    const p = g.player || {};
    return {
      hp: p.hp, mental: p.mental, guard: p.guard || 0, shield: p.shield || 0,
      cust: (g.queue || []).map(c => ({ key: c.key, id: c.id, no: c.no || 0, rest: c.rest, need: c.need, irr: c.irr || 0, done: !!c.done, left: !!c.left, caut: !!c.cautioned, handed: !!c.handed })),
      logLen: (g.fullLog || []).length,
    };
  },
  before(g, label, d = null) {
    if (!this.active(g)) return;
    const s = this.snap(g);
    // カードはコストを払ってから効果が出るので、払う前の体力・メンタルから記録する
    if (g._devPre) { s.hp = g._devPre.hp; s.mental = g._devPre.mental; s.logLen = g._devPre.logLen; g._devPre = null; }
    s.label = label;
    s.front = g.front(1)[0] ? g.front(1)[0].key : null;
    s.cost = d && d.cost !== undefined && d.type !== 'skill' ? g.cardCost(d) : d && d.type === 'skill' ? g.skillCost() : null;
    s.bonus = d && (d.type === 'serve' || d.type === 'skill') ? g.bonusParts(d) : [];
    s.stage = g.turnIdx;
    this.stack.push(s);
  },
  after(g) {
    if (!this.active(g)) return;
    const s = this.stack.pop();
    if (!s) return;
    const now = this.snap(g);
    const name = (k) => { const c = s.cust.find(x => x.key === k) || now.cust.find(x => x.key === k); return c ? custLabel(c, [...s.cust, ...now.cust.filter(x => !s.cust.find(y => y.key === x.key))]) : '?'; };
    const lines = [];
    const front = s.front !== null ? name(s.front) : 'だれもいない';
    lines.push(`#${++this.n} [ステージ${s.stage + 1}] ${s.label}${s.cost !== null ? `（コスト${s.cost}）` : ''} → 先頭：${front}`);
    if (s.bonus && s.bonus.length) lines.push(`  ボーナス：${s.bonus.map(b => `${b.label || b.name || ''}+${b.n}`).join('・')}`);
    const served = [], irr = [], gone = [];
    for (const b of s.cust) {
      const a = now.cust.find(x => x.key === b.key && x.id === b.id);
      if (!a || b.done) continue;
      // 手間が増えた（返品・お菓子・残高不足など）ときは「+」で出す（マイナスのマイナスにしない）
      if (a.rest < b.rest) served.push(`${name(b.key)} -${b.rest - a.rest}（手間 ${b.rest}→${Math.max(0, a.rest)}/${a.need}）`);
      else if (a.rest > b.rest) served.push(`${name(b.key)} 手間+${a.rest - b.rest}（${b.rest}→${a.rest}/${a.need}）`);
      if (a.done && a.handed) gone.push(`${name(b.key)} 店長に任せた👔`);
      else if (a.done && !a.left) gone.push(`${name(b.key)} お会計🙆`);
      else if (a.done && a.caut) gone.push(`${name(b.key)} 注意で帰った🗣️`);
      else if (a.done && a.left) gone.push(`${name(b.key)} 帰った💨`);
      if (!a.done && a.irr !== b.irr) irr.push(`${name(b.key)} ${b.irr}→${a.irr}`);
    }
    // 途中で列に入った人（割り込み・取り巻き）
    for (const a of now.cust) {
      if (s.cust.find(x => x.key === a.key && x.id === a.id)) continue;
      irr.push(`${name(a.key)} が列に入った`);
      if (a.done && !a.left) gone.push(`${name(a.key)} お会計🙆`);   // 入ってすぐさばかれた人も数える
    }
    if (served.length) lines.push(`  接客：${served.join(' ／ ')}`);
    if (irr.length) lines.push(`  イライラ：${irr.join(' ／ ')}`);
    if (gone.length) lines.push(`  結果：${gone.join(' ／ ')}`);
    const dh = now.hp - s.hp, dm = now.mental - s.mental;
    lines.push(`  💪${s.hp}→${now.hp}${dh ? `（${dh > 0 ? '+' : ''}${dh}）` : ''}　💗${s.mental}→${now.mental}${dm ? `（${dm > 0 ? '+' : ''}${dm}）` : ''}${now.guard !== s.guard ? `　🛡️${s.guard}→${now.guard}` : ''}${now.shield !== s.shield ? `　✋${s.shield}→${now.shield}` : ''}`);
    const why = (g.fullLog || []).slice(s.logLen).map(t => t.replace(/^\[[^\]]*\]\s*/, '').trim()).filter(Boolean);
    if (why.length) lines.push(`  理由：${why.join(' ／ ')}`);
    const text = lines.join('\n');
    this.logs.push(text);
    if (this.logs.length > 400) this.logs.shift();
    if (g.tutorial && typeof Tut !== 'undefined') Tut.note(text);
  },
  // 集計や効果の発動など、1行だけの記録
  note(g, text) {
    if (!this.active(g)) return;
    this.logs.push(text);
    if (this.logs.length > 400) this.logs.shift();
    if (g.tutorial && typeof Tut !== 'undefined') Tut.note(text);
  },
  allText() { return this.logs.join('\n'); },
  async copyLog() {
    const t = this.allText();
    try { await navigator.clipboard.writeText(t); toast('📋 ログをコピーした'); }
    catch (e) { const ta = document.getElementById('dev-log'); if (ta) { ta.focus(); ta.select(); } toast('選択したので長押しでコピーしてね'); }
  },

  // ---------- 編集 ----------
  setLv(v) { const lv = Math.max(1, Math.min(LEVEL_XP.length, parseInt(v, 10) || 1)); Save.data.xp = LEVEL_XP[lv - 1]; toast(`バイトLv${lv}`); render(); this.draw(); },
  setCoins(v) { Save.data.coins = Math.max(0, parseInt(v, 10) || 0); render(); this.draw(); },
  setCharLv(id, v) { const lv = Math.max(1, Math.min(CHAR_LV_XP.length, parseInt(v, 10) || 1)); Save.fix(); Save.data.charXp[id] = CHAR_LV_XP[lv - 1]; toast(`${CHARS[id].name} キャラLv${lv}`); render(); this.draw(); },
  setBag(id, v) { const n = Math.max(0, parseInt(v, 10) || 0); Save.fix(); if (n) Save.data.bag[id] = n; else delete Save.data.bag[id]; render(); this.draw(); },
  addQ(id) { if (CUSTOMERS[id]) this.queue.push(id); this.draw(); },
  delQ(i) { this.queue.splice(i, 1); this.draw(); },
  setProb(k, v) { this.prob[k] = v; this.draw(); },
  setBring(v) { this.bring = v || null; this.draw(); },
  // 出勤中のキャラなら、体力・メンタルの上限の差もその場で反映する
  setCharm(ch, v) {
    const live = G.player && G.charId === ch && ['turn', 'reward', 'rest', 'shop'].includes(G.screen);
    const before = live ? charmStat(ch) : null;
    if (v) this.charm[ch] = v; else delete this.charm[ch];
    if (live) {
      const after = charmStat(ch), p = G.player;
      const dh = after.hp - before.hp, dm = after.mental - before.mental;
      p.maxHp = Math.max(1, p.maxHp + dh); p.hp = Math.max(1, Math.min(p.maxHp, p.hp + dh));
      p.maxMental = Math.max(1, p.maxMental + dm); p.mental = Math.max(0, Math.min(p.maxMental, p.mental + dm));
      const cm = charmDef(ch);
      G.addLog(`🛠 固有アイテムを ${cm.icon}${cm.name} に変更（いまのシフトから反映）`);
      toast(`🛠 ${cm.icon}${cm.name} をいまのシフトに反映`);
    }
    this.draw(); render();
  },

  // ---------- 画面 ----------
  root() {
    let el = document.getElementById('devroot');
    if (!el) { el = document.createElement('div'); el.id = 'devroot'; document.body.appendChild(el); }
    return el;
  },
  draw() {
    const el = this.root();
    if (!this.on) { el.innerHTML = ''; return; }
    const keepScroll = el.querySelector('.devpanel') ? el.querySelector('.devpanel').scrollTop : 0;
    const opt = (list, sel) => list.map(([v, t]) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
    const chars = Object.entries(CHARS).map(([k, c]) => [k, c.name]);
    // 出勤中はそのキャラを最初から選んでおく
    const dch = this.devChar && CHARS[this.devChar] ? this.devChar : (G.charId && G.player && CHARS[G.charId] ? G.charId : 'hinata');
    const charmList = [['', 'ふつう（装備中）'], ...[CHARS[dch].charm, ...(CHARM_ALT[dch] || [])].map(c => [c.id, `${c.icon}${c.name}`])];
    const custList = Object.entries(CUSTOMERS).map(([k, c]) => [k, `${c.emoji}${c.name}（${c.kind}）`]);
    const itemList = Object.keys(ITEMS).map(k => [k, `${ITEMS[k].icon}${ITEMS[k].name}`]);
    const dItem = this.devItem && ITEMS[this.devItem] ? this.devItem : itemList[0][0];
    const panel = !this.open ? '' : `<div class="devwrap" onclick="if (event.target === this) { Dev.open = false; Dev.draw(); }"><div class="devpanel">
      <h3>🛠 開発者モード <small>（セーブには残らない）</small></h3>
      <div class="devrow"><label>バイトLv</label><input type="number" min="1" max="${LEVEL_XP.length}" value="${curLevel()}" onchange="Dev.setLv(this.value)"></div>
      <div class="devrow"><label>所持金</label><input type="number" min="0" step="1000" value="${Save.data.coins || 0}" onchange="Dev.setCoins(this.value)"></div>
      <div class="devrow"><label>キャラLv</label><select onchange="Dev.devChar = this.value; Dev.draw()">${opt(chars, dch)}</select><input type="number" min="1" max="${CHAR_LV_XP.length}" value="${charLv(dch)}" onchange="Dev.setCharLv('${dch}', this.value)"></div>
      <div class="devrow"><label>固有アイテム</label><select onchange="Dev.setCharm('${dch}', this.value)">${opt(charmList, this.charm[dch] || '')}</select></div>
      <p class="devnote">${G.player && G.charId === dch && ['turn', 'reward', 'rest', 'shop'].includes(G.screen) ? '出勤中のキャラ：変えるといまのシフトにすぐ反映（シフト開始時だけの効果＝単語帳・指サックは次のシフトから）' : '出勤中のキャラではないので、次にこのキャラで出勤したときから反映'}</p>
      <div class="devrow"><label>カバン</label><select onchange="Dev.devItem = this.value; Dev.draw()">${opt(itemList, dItem)}</select><input type="number" min="0" value="${Bag.count(dItem)}" onchange="Dev.setBag('${dItem}', this.value)"></div>
      <p class="devnote">出勤時のカバン選択は在庫に関係なく全部えらべる（∞）</p>
      <div class="devrow"><label>持ち込み</label><select onchange="Dev.setBring(this.value)">${opt([['', 'ふつう（ランダム）'], ['none', 'なし'], ...Object.entries(BRING).map(([k, b]) => [k, `${b.icon}${b.name}`])], this.bring || '')}</select></div>
      <h4>🎲 確率の固定</h4>
      ${Object.entries(this.PROBS).map(([k, p]) => `<div class="devrow"><label>${p.label}</label><select onchange="Dev.setProb('${k}', this.value)">${opt(p.opts, this.prob[k])}</select></div>`).join('')}
      <div class="devrow"><label>🛡️ 無敵</label><button class="btn small ${this.god ? 'on' : ''}" onclick="Dev.god = !Dev.god; Dev.draw(); render()">${this.god ? 'ON' : 'OFF'}</button></div>
      <h4>🧑 お客さんの列（毎ステージこの順で並ぶ）</h4>
      <div class="devq">${this.queue.length ? this.queue.map((id, i) => `<button class="chip" onclick="Dev.delQ(${i})">${CUSTOMERS[id].emoji}${esc(CUSTOMERS[id].name)} ✕</button>`).join('') : '<span class="devnote">指定なし（ふつうに決まる）。ボス・下見は別に来る</span>'}</div>
      <div class="devrow"><select id="dev-qsel">${opt(custList, this.qSel || 'kaishain')}</select><button class="btn small" onclick="Dev.qSel = document.getElementById('dev-qsel').value; Dev.addQ(Dev.qSel)">＋追加</button>${this.queue.length ? '<button class="btn small ghost" onclick="Dev.queue = []; Dev.draw()">クリア</button>' : ''}</div>
      <h4>📜 詳細ログ（${this.logs.length}件）</h4>
      <textarea id="dev-log" readonly rows="8">${esc(this.allText())}</textarea>
      <div class="devrow"><button class="btn small" onclick="Dev.copyLog()">📋 コピー</button><button class="btn small ghost" onclick="Dev.logs = []; Dev.n = 0; Dev.draw()">ログを消す</button><button class="btn small ghost" onclick="Dev.miniOn = !Dev.miniOn; Dev.draw()">画面のミニログ：${this.miniOn ? 'ON' : 'OFF'}</button></div>
      <div class="devrow"><button class="btn small danger" onclick="Dev.exit()">開発者モードを終了（データを元に戻す）</button><button class="btn small ghost" onclick="Dev.open = false; Dev.draw()">とじる</button></div>
    </div></div>`;
    const mini = this.miniOn && G.screen === 'turn' && this.logs.length ? `<div class="devmini" onclick="Dev.open = true; Dev.draw()">${esc(this.logs.slice(-2).join('\n'))}</div>` : '';
    el.innerHTML = `<button class="devbtn" onclick="Dev.open = !Dev.open; Dev.draw()">🛠${this.god ? '🛡️' : ''}</button>${mini}${panel}`;
    const pn = el.querySelector('.devpanel');
    if (pn) { pn.scrollTop = keepScroll; const ta = pn.querySelector('#dev-log'); if (ta) ta.scrollTop = ta.scrollHeight; }
  },
  // render() のあとに呼ばれる（ミニログの更新）
  overlay() { if (this.on) this.draw(); },
};
