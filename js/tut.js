// ===== 🔰 研修（チュートリアル） =====
// 並び・出てくるカードは固定。各ステップのあとに結果（開発者モードと同じ形式のログ）を見せる。
// 何度でもやり直せる（ペナルティなし）。ごほうびは初回クリアだけ。
const Tut = {
  start() {
    Dev.stack = [];
    G.tutorial = { step: -1, phase: 'intro', flags: {}, notes: [], blocked: 0, cautioned: 0 };
    G.mode = 'single'; G.daily = null; G.diffId = 'normal';
    G.charId = TUTORIAL.char;
    G.deck = CHARS[TUTORIAL.char].deck.map(makeCard);
    G.items = []; G.day = 0; G.money = 0; G.history = []; G.stockUsed = null; G.bagPre = 'none';
    G.logOpen = false;
    G.screen = 'tut';
    render();
  },
  cur() { return G.tutorial ? TUTORIAL.steps[G.tutorial.step] : null; },
  // ステップを最初から（やり直しも同じ）
  load(i) {
    const T = G.tutorial;
    const st = TUTORIAL.steps[i];
    if (!st) { this.finish(); return; }
    T.step = i; T.flags = {}; T.notes = []; T.blocked = 0; T.cautioned = 0; T.result = null;
    if (st.info) { T.phase = 'info'; G.screen = 'tut'; render(); return; }
    if (st.skill && T.phase !== 'skillgo') { T.phase = 'skillask'; G.screen = 'tut'; render(); return; }
    T.phase = 'play';
    T.queue = st.queue;
    // シフトの準備（持ち込み・カバン・家具・固有アイテムは使わない）
    G.layout = TUTORIAL.layout; G.counts = null; G.bossIdx = 0;
    G.bring = null; G.bringUsed = false; G.oshiUsed = false; G.bringChoice = null; G.bagChoice = false; G.bagItem = null; G.bagUsed = false;
    G.rareChoice = null; G.pendingItem = null; G.items = []; G.learned = { good: 0, normal: 0, claim: 0 }; G.chiefCount = 0;
    G.night = false; G.ff = {}; G.event = null; G.eventsSeen = []; G.restBonus = 0; G.lastToilet = -99; G.reward = null;
    G.player = { hp: st.hp, maxHp: 10, mental: st.mental, maxMental: 20, guard: 0, shield: 0, nextBonus: 0, powers: {} };
    G.stats = { served: 0, came: 0, claimers: 0, boss: false, bonus: 0, hpLost: 0, byCust: {}, claimServed: 0 };
    G.turnIdx = st.stage;
    G.fullLog = []; G.log = [];
    G.drawPile = st.draws.slice().reverse().map(makeCard);
    G.hand = []; G.discard = []; G.exhausted = [];
    G.pickLeft = 0; G.pendingPick = 0; G.doubleNext = 0; G.extraPick = false; G.studyPick = false; G.stall = 0;
    G.startTurn();
    G.queue.forEach((c, k) => { c.need = st.need[k]; c.rest = c.need; });
    T.start = { hp: G.player.hp, mental: G.player.mental };
    render();
  },
  note(text) { if (G.tutorial) G.tutorial.notes.push(text); },
  // お客さんを全員さばいた
  clear() {
    const T = G.tutorial;
    const st = this.cur();
    T.blocked = (G.fullLog || []).filter(t => t.includes('✋ ふせぐで')).length;
    T.cautioned = G.stats.cautioned || 0;
    T.result = st.check ? st.check(G, T) : { ok: true, msg: '' };
    T.phase = 'clear';
    G.busy = true;
    render();
  },
  // 体力が0になった（研修なのでノーペナルティでやり直し）
  faint() {
    const T = G.tutorial;
    T.result = { ok: false, msg: '体力が0になっちゃった…研修だからペナルティはなし。↺でやり直そう' };
    T.phase = 'clear';
    G.busy = true;
    render();
  },
  retry() { const T = G.tutorial; if (T.phase === 'skillgo' || this.cur().skill) T.phase = 'skillgo'; this.load(T.step); },
  next() { const T = G.tutorial; T.phase = ''; this.load(T.step + 1); },
  skipSkill() { G.tutorial.skillSkipped = true; this.finish(); },
  goSkill() { G.tutorial.phase = 'skillgo'; this.load(G.tutorial.step); },
  finish() {
    const T = G.tutorial;
    T.phase = 'end';
    T.reward = null;
    if (!Save.data.tutorialDone) {
      Save.data.tutorialDone = todayStr();
      Save.data.coins = (Save.data.coins || 0) + TUTORIAL.reward.coins;
      Bag.add(TUTORIAL.reward.item);
      Save.store();
      T.reward = TUTORIAL.reward;
      Sound.play('rank');
    }
    G.screen = 'tut';
    render();
  },
  quit() { G.tutorial = null; G.busy = false; G.player = null; G.screen = 'title'; render(); },

  // ---------- 画面 ----------
  text(st) { return typeof st.text === 'function' ? st.text() : st.text; },
  // ステージ中、上に出す説明
  bar() {
    const T = G.tutorial, st = this.cur();
    if (!T || !st) return '';
    const n = TUTORIAL.steps.filter(s => !s.skill).length;
    return `<div class="tutbar"><div class="tuthead"><b>🔰 ${st.skill ? 'おまけ' : `${T.step + 1}/${n}`}　${esc(st.title)}</b><span><button class="btn small ghost" onclick="Tut.retry()">↺ やり直し</button><button class="btn small ghost" onclick="Tut.quit()">✕</button></span></div><div class="tuttext">${this.text(st)}</div></div>`;
  },
  // 結果（開発者モードと同じ形式のログ）
  resultModal() {
    const T = G.tutorial, st = this.cur();
    const r = T.result || { ok: true, msg: '' };
    const p = G.player;
    const last = st.skill || !TUTORIAL.steps[T.step + 1];
    return `<div class="modal"><div class="modal-in tutres">
      <h3>${r.ok ? '✅ できた！' : '🤔 もう一歩'}　${esc(st.title)}</h3>
      <p>${esc(r.msg)}</p>
      <div class="tutsum">💪 ${T.start.hp}→${p.hp}　💗 ${T.start.mental}→${p.mental}　使ったカード ${G.playedThisTurn}枚</div>
      <details ${T.notes.length <= 4 ? 'open' : ''}><summary>📜 なにが起きたか（${T.notes.length}件）</summary><pre class="tutlog">${esc(T.notes.join('\n'))}</pre></details>
      <div class="rowbtns"><button class="btn ghost" onclick="Tut.retry()">↺ もう一回</button><button class="btn big" onclick="${last && st.skill ? 'Tut.finish()' : 'Tut.next()'}">${last && st.skill ? '研修おわり' : 'つぎへ'}</button></div>
    </div></div>`;
  },
  // 研修だけの画面（はじめ・装備の説明・必殺の確認・おわり）
  screen(root) {
    const T = G.tutorial;
    if (!T) { G.screen = 'title'; render(); return; }
    const st = this.cur();
    const quit = '<div class="rowbtns"><button class="btn ghost small" onclick="Tut.quit()">研修をやめる</button></div>';
    let body = '';
    if (T.phase === 'intro') {
      body = `<div class="logo">🔰</div><h2>研修</h2>
        <p>海枝といっしょに、レジの基本を3ステージで練習しよう。お客さんの並びと出てくるカードは決まっているよ。ボスは来ない。</p>
        <ol class="tutlist">${TUTORIAL.steps.filter(s => !s.skill).map(s => `<li>${esc(s.title.replace(/^[①-⑥]\s*/, ''))}</li>`).join('')}</ol>
        <p class="hint">失敗しても何度でもやり直せる（ペナルティなし）。${Save.data.tutorialDone ? '修了ずみ（ごほうびは1回だけ）' : `はじめて修了すると 💴${TUTORIAL.reward.coins.toLocaleString()}円＋${ITEMS[TUTORIAL.reward.item].icon}${ITEMS[TUTORIAL.reward.item].name} をもらえる`}</p>
        <div class="rowbtns"><button class="btn big" onclick="Tut.load(0)">はじめる</button></div>${quit}`;
    } else if (T.phase === 'info') {
      const cm = charmDef(G.charId);
      body = `<h2>🔰 ${esc(st.title)}</h2><div class="tutinfo">${this.text(st)}</div>
        <div class="tutsum">いまの海枝の固有アイテム：${cm.icon}${esc(cm.name)}（${esc(cm.desc)}）<br>🎒カバンの中身：${Bag.total()}個</div>
        <div class="rowbtns"><button class="btn big" onclick="Tut.next()">わかった</button></div>${quit}`;
    } else if (T.phase === 'skillask') {
      body = `<h2>🌟 おまけ：必殺の体験</h2><p>最後に、キャラごとの必殺カードを1回ためしてみる？（やらなくても研修は修了あつかい）</p>
        <div class="rowbtns"><button class="btn big" onclick="Tut.goSkill()">やってみる</button><button class="btn" onclick="Tut.skipSkill()">スキップして終わる</button></div>`;
    } else if (T.phase === 'end') {
      body = `<div class="logo">🎉</div><h2>研修おつかれさま！</h2>
        <p>これでレジの基本はばっちり。あとは出勤して、カードを集めながらボスを目指そう。</p>
        ${T.reward ? `<div class="tutsum">🎁 修了のごほうび：💴${T.reward.coins.toLocaleString()}円＋${ITEMS[T.reward.item].icon}${ITEMS[T.reward.item].name}（カバンへ）</div>` : '<p class="hint">ごほうびは初回だけ（受け取りずみ）</p>'}
        ${T.skillSkipped ? '<p class="hint">必殺の体験はスキップした。研修はタイトルからいつでもやり直せるよ</p>' : ''}
        <div class="rowbtns"><button class="btn big" onclick="Tut.quit()">タイトルへ</button></div>`;
    }
    root.innerHTML = `<div class="screen title tutscreen">${body}</div>`;
  },
};
