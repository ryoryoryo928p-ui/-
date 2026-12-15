// =========================================================
//  データ定義（カード・キャラ・お客さん）
//  数値を変えるだけでバランス調整できるようにここにまとめている
// =========================================================

// ----- カード -----
// 毎回 OFFER_SIZE 枚の選択肢から1枚選んで使う。使ったら選択肢は入れ替わる
// dest: 使ったカードの行き先（書いてなければ捨て札）
//   stay = 次の選択肢にも残る / deck = 山札に戻る / gone = このシフト中は消える / stage = このステージ中は除外（ステージ終了で戻る）
// cost: 使うのに必要なメンタル
// type: serve(接客) / guard(守り) / support(サポート) / power(心得：そのシフト中ずっと効く)
// char: そのキャラ専用（無ければ全員共通）
// play(g, target, card) で効果を実行する
const CARDS = {
  // ===== 共通 =====
  fukuro: {
    name: '袋詰めヘルプ', cost: 1, type: 'serve', rarity: 'common', dest: 'deck', lv: 1,
    text: '前から2人に接客2',
    play: (g) => g.front(2).forEach(c => g.serve(c, 2, false)),
  },
  shinkokyu: {
    name: '深呼吸', cost: 1, type: 'support', rarity: 'common', lv: 2, dest: 'gone',
    text: 'メンタル+5',
    play: (g) => g.gainMental(5),
  },
  tenchou: {
    name: '店長を呼ぶ', cost: 2, type: 'serve', rarity: 'common', lv: 2,
    text: '接客8',
    play: (g, t) => g.serve(t, 8),
  },
  makanai: {
    name: 'まかないパン', cost: 1, type: 'support', rarity: 'common', lv: 1, dest: 'gone',
    text: '体力+3',
    play: (g) => g.healHp(3),
  },
  ouen: {
    name: 'レジ応援', cost: 2, type: 'serve', rarity: 'common', lv: 3,
    text: '並んでいる全員に接客2',
    play: (g) => g.waiting().forEach(c => g.serve(c, 2, false)),
  },
  // ----- バイトレベルで増える共通カード（Lv4〜15で1枚ずつ） -----
  pointcard: {
    name: 'ポイントカードはお持ちですか？', cost: 1, type: 'serve', rarity: 'common', lv: 4,
    text: '接客2\n先頭のお客さんの\nイライラ-2',
    play: (g, t) => { const c = g.front(1)[0]; if (c) c.irr = Math.max(0, (c.irr || 0) - 2); g.serve(t, 2); },
  },
  rejibukuro: {
    name: 'レジ袋ご利用ですか？', cost: 1, type: 'serve', rarity: 'common', lv: 5, dest: 'deck',
    text: '接客2\n次の手札+1枚',
    play: (g, t) => { g.serve(t, 2); g.moreOptions(1); },
  },
  gmen: {
    name: '万引きGメンの目線', cost: 1, type: 'guard', rarity: 'common', lv: 6,
    text: 'ガード+2\nお客さんの文句を\n1回ふせぐ',
    play: (g) => { g.gainGuard(2); g.addShield(1); },
  },
  nareta: {
    name: '慣れてきた手つき', cost: 1, type: 'serve', rarity: 'common', lv: 6, dest: 'deck',
    text: '接客2\n使うたびこのシフト中\nこのカードの接客+1\n（最大+5）',
    play: (g, t) => {
      const n = g.stats.nare || 0;
      g.serve(t, 2 + n);
      if (n < 5) { g.stats.nare = n + 1; g.addLog(`手が慣れてきた！ 次の「慣れてきた手つき」は接客${3 + n}`); }
    },
  },
  waribiki: {
    name: '見切り品の割引シール', cost: 2, type: 'serve', rarity: 'common', lv: 7,
    text: '接客5\n並んでいる全員の\nイライラ-1',
    play: (g, t) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); }); g.serve(t, 5); },
  },
  otsuri: {
    name: 'お釣りぴったり', cost: 1, type: 'support', rarity: 'common', lv: 8,
    text: 'メンタル+3\n次の接客+2',
    play: (g) => { g.gainMental(3); g.player.nextBonus += 2; },
  },
  nidaime: {
    name: '「2番レジ開けます！」', cost: 3, type: 'serve', rarity: 'common', lv: 9,
    text: '前から3人に接客3',
    play: (g) => g.front(3).forEach(c => g.serve(c, 3, false)),
  },
  sashiire: {
    name: 'バックヤードの差し入れ', cost: 1, type: 'support', rarity: 'common', lv: 10, dest: 'gone',
    text: '体力+1\nメンタル+3',
    play: (g) => { g.healHp(1); g.gainMental(3); },
  },
  manual: {
    name: 'クレーム対応マニュアル', cost: 2, type: 'serve', rarity: 'common', lv: 11,
    text: 'クレーマーに接客8\n(いなければ\n先頭に接客3)',
    play: (g, t) => { const c = g.waiting().find(x => isClaim(x)); if (c) g.serve(c, 8, false); else g.serve(t, 3); },
  },
  announce: {
    name: '「少々お待ちください」', cost: 1, type: 'support', rarity: 'common', lv: 12,
    text: '並んでいる全員の\nイライラ-2',
    play: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); }); },
  },
  selfreji: {
    name: 'セルフレジのご案内', cost: 2, type: 'serve', rarity: 'common', lv: 13,
    text: '先頭のお客さんの\n手間を半分に\n(大物クレーマーには接客4)',
    play: (g) => { const c = g.front(1)[0]; if (!c) return; g.serve(c, isBoss(c) ? 4 : Math.ceil(c.rest / 2), false); },
  },
  timesale: {
    name: 'タイムセール！', cost: 2, type: 'serve', rarity: 'common', lv: 14,
    text: '並んでいる全員に接客3\nでも全員のイライラ+1',
    play: (g) => { const w = g.waiting(); w.forEach(c => g.serve(c, 3, false)); g.waiting().forEach(c => { c.irr = (c.irr || 0) + 1; }); },
  },
  arigatou: {
    name: '「ありがとうございました〜！」', cost: 1, type: 'serve', rarity: 'common', lv: 15,
    text: '接客3\nお会計できたら\nメンタル+3',
    play: (g, t) => { const c = g.front(1)[0]; g.serve(t, 3, false); if (c && c.done) g.gainMental(3); },
  },
  // ----- Lv16〜50は5レベルごとに1枚 -----
  shinamaki: {
    name: '品出しのついでに', cost: 1, type: 'support', rarity: 'common', lv: 20, dest: 'deck',
    text: 'ガード+2\n次の手札+1枚',
    play: (g) => { g.gainGuard(2); g.moreOptions(1); },
  },
  kokoroire: {
    name: '「またお越しくださいませ」', cost: 2, type: 'serve', rarity: 'common', lv: 25,
    text: '接客6\nお会計できたら\n全員のイライラ-1',
    play: (g, t) => { const c = g.front(1)[0]; g.serve(t, 6, false); if (c && c.done) g.waiting().forEach(x => { x.irr = Math.max(0, (x.irr || 0) - 1); }); },
  },
  futari: {
    name: 'ふたり体制', cost: 2, type: 'serve', rarity: 'common', lv: 30,
    text: '前から2人に接客5',
    play: (g) => g.front(2).forEach(c => g.serve(c, 5, false)),
  },
  shiftlead: {
    name: '時間帯責任者', cost: 2, type: 'guard', rarity: 'common', lv: 35,
    text: 'ガード+5\nお客さんの文句を\n1回ふせぐ',
    play: (g) => { g.gainGuard(5); g.addShield(1); },
  },
  hanbai: {
    name: '試食販売の呼びこみ', cost: 1, type: 'serve', rarity: 'common', lv: 40,
    text: '並んでいる全員に接客1\nメンタル+2',
    play: (g) => { g.waiting().forEach(c => g.serve(c, 1, false)); g.gainMental(2); },
  },
  heiten: {
    name: '閉店前の追いこみ', cost: 2, type: 'serve', rarity: 'common', lv: 45,
    text: '接客(このステージ使った\nカードの枚数×2)',
    play: (g, t) => g.serve(t, g.playedThisTurn * 2),
  },
  jukuren: {
    name: '熟練のレジさばき', cost: 1, type: 'serve', rarity: 'common', lv: 50, dest: 'stay',
    text: '接客4',
    play: (g, t) => g.serve(t, 4),
  },
  // ----- 2回行動 -----
  nidaimochi: {
    name: 'レジ2台持ち', cost: 1, type: 'support', rarity: 'common', lv: 8,
    text: '次の選択肢では\nカードを2枚選べる',
    play: (g) => { g.pendingPick = (g.pendingPick || 0) + 1; },
  },
  // ----- 共通レア（Lv5・10・15・20・30・40・50） -----
  ogori: {
    name: '店長のおごり', cost: 2, type: 'power', rarity: 'rare', lv: 5,
    text: 'このシフト中ずっと\nステージ終了時の\nメンタル回復+2',
    play: (g) => { g.player.powers.regen = (g.player.powers.regen || 0) + 2; },
  },
  nenmatsu: {
    name: '年末商戦モード', cost: 3, type: 'power', rarity: 'rare', lv: 10,
    text: 'このシフト中ずっと\n毎ステージ最初の\n手札+1枚',
    play: (g) => { g.player.powers.offer = (g.player.powers.offer || 0) + 1; },
  },
  kanshabi: {
    name: 'お客様感謝デー', cost: 2, type: 'support', rarity: 'rare', lv: 15, dest: 'gone',
    text: '並んでいる全員の\nイライラ0\n体力+2・メンタル+5',
    play: (g) => { g.waiting().forEach(c => { c.irr = 0; }); g.healHp(2); g.gainMental(5); },
  },
  doublescan: {
    name: 'うっかりダブルスキャン', cost: 2, type: 'support', rarity: 'rare', lv: 10, dest: 'stage',
    text: '次に使うカードの効果が\n2回発動する\n(コストは1回分)',
    play: (g) => { g.doubleNext = (g.doubleNext || 0) + 1; },
  },
  kinmuhyou: {
    name: '完ぺきな勤務表', cost: 2, type: 'power', rarity: 'rare', lv: 20,
    text: 'このシフト中ずっと\n毎ステージ開始時\nガード+3',
    play: (g) => { g.player.powers.guardTurn = (g.player.powers.guardTurn || 0) + 3; },
  },
  fukutenchou: {
    name: '副店長の本気', cost: 3, type: 'serve', rarity: 'rare', lv: 30,
    text: '並んでいる全員に接客6',
    play: (g) => g.waiting().forEach(c => g.serve(c, 6, false)),
  },
  shoukyuu: {
    name: '時給アップの知らせ', cost: 2, type: 'power', rarity: 'rare', lv: 40,
    text: 'このシフト中ずっと\n接客カード+2\n（接客+は合計+3まで）',
    play: (g) => { g.player.powers.plus = Math.min(3, (g.player.powers.plus || 0) + 2); },
  },
  densetsuclerk: {
    name: '伝説のレジ係', cost: 3, type: 'power', rarity: 'rare', lv: 50,
    text: 'このシフト中ずっと\nカードを使うたび\n先頭のお客さんに接客2',
    play: (g) => { g.player.powers.drawServe = (g.player.powers.drawServe || 0) + 2; },
  },
  sumimasen: {
    name: '申し訳ございません', cost: 1, type: 'guard', rarity: 'common', lv: 1,
    text: 'ガード+4',
    play: (g) => g.gainGuard(4),
  },

  // ===== 全員の初期デッキに入る基本カード =====
  egao: {
    name: '笑顔であいさつ', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3',
    play: (g, t) => g.serve(t, 3),
  },
  // ===== 海枝ちゃん（元気な女子大生・アグロ） =====
  speed: { char: 'hinata',
    name: 'スピード袋詰め', cost: 1, type: 'serve', rarity: 'basic', dest: 'stay',
    text: '接客2\n次に使う接客カード+2',
    play: (g, t) => { g.serve(t, 2); g.player.nextBonus += 2; },
  },
  chotto: {
    name: 'ちょっと待ってくださいね', cost: 1, type: 'guard', rarity: 'basic',
    text: 'お客さんの文句を\n1回ふせぐ',
    play: (g) => g.addShield(1),
  },
  genkismile: { char: 'hinata',
    name: '元気いっぱいスマイル', cost: 2, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から3人に接客2',
    play: (g) => g.front(3).forEach(c => g.serve(c, 2, false)),
  },
  genki: { char: 'hinata',
    name: '元気100%', cost: 2, type: 'serve', rarity: 'common', lv: 1,
    text: '接客7',
    play: (g, t) => g.serve(t, 7),
  },
  norinori: { char: 'hinata',
    name: 'ノリノリ接客', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '接客1＋このステージに\n使ったカードの枚数',
    play: (g, t) => g.serve(t, 1 + g.playedThisTurn),
  },
  ikioi: { char: 'hinata',
    name: '勢いあまって', cost: 1, type: 'serve', rarity: 'common', lv: 2,
    text: '接客5',
    play: (g, t) => g.serve(t, 5),
  },
  dash: { char: 'hinata',
    name: 'ダッシュで袋詰め', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '先頭のお客さんから\n接客2を3回',
    play: (g) => { for (let i = 0; i < 3; i++) g.serve(g.front(1)[0], 2); },
  },
  aisou: { char: 'hinata',
    name: '愛想ふりまき', cost: 1, type: 'serve', rarity: 'common', lv: 2,
    text: '並んでいる全員に接客1\nガード+1',
    play: (g) => { g.waiting().forEach(c => g.serve(c, 1, false)); g.gainGuard(1); },
  },
  zenryoku: { char: 'hinata',
    name: '全力スマイル', cost: 1, type: 'power', rarity: 'rare', lv: 3,
    text: 'このシフト中ずっと\nカードの接客+1\n（接客+は合計+3まで）',
    play: (g) => { g.player.powers.plus = Math.min(3, (g.player.powers.plus || 0) + 1); },
  },
  enedori: { char: 'hinata',
    name: 'エナドリ一気', cost: 1, type: 'support', rarity: 'rare', lv: 2, dest: 'gone',
    text: 'メンタル+6\n次の選択肢+2',
    play: (g) => { g.gainMental(6); g.moreOptions(2); },
  },
  tatsujin: { char: 'hinata',
    name: 'レジ打ちの達人', cost: 2, type: 'power', rarity: 'rare', lv: 4,
    text: 'このシフト中ずっと\n毎ステージ最初の接客カード+4',
    play: (g) => { g.player.powers.firstPlus = (g.player.powers.firstPlus || 0) + 4; },
  },
  maxsmile: { char: 'hinata',
    name: 'MAXスマイル', cost: 6, type: 'serve', rarity: 'rare', lv: 4, dest: 'gone',
    text: '接客14',
    play: (g, t) => g.serve(t, 14),
  },
  jouren: { char: 'hinata',
    name: '常連さんの味方', cost: 1, type: 'serve', rarity: 'common', lv: 3,
    text: '接客3\nいいお客さんなら\nさらにメンタル+3',
    play: (g, t) => { const c = t || g.front(1)[0]; const ii = c && isGood(c); g.serve(c, 3); if (ii) g.gainMental(3); },
  },
  kotsu: { char: 'hinata',
    name: 'クレーム対応のコツ', cost: 2, type: 'serve', rarity: 'common', lv: 5,
    text: '接客5\nクレーマーなら接客10',
    play: (g, t) => { const c = t || g.front(1)[0]; g.serve(c, c && (isClaim(c) || isBoss(c)) ? 10 : 5); },
  },

  // ===== 大元さん（ベテランパート・安定型） =====
  ochitsuki: { char: 'oomoto',
    name: '落ち着いて対応', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+3',
    play: (g) => g.gainGuard(3),
  },
  aizuchi: { char: 'oomoto',
    name: '世間話に相づち', cost: 2, type: 'serve', rarity: 'basic',
    text: '接客4\nメンタル+1',
    play: (g, t) => { g.serve(t, 4); g.gainMental(1); },
  },
  bagging: { char: 'oomoto',
    name: '袋詰め名人', cost: 2, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から3人に接客3',
    play: (g) => g.front(3).forEach(c => g.serve(c, 3, false)),
  },
  nagare: { char: 'oomoto',
    name: '流れるような会計', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '接客2を2回\n(先頭のお客さんから)',
    play: (g) => { g.serve(g.front(1)[0], 2); g.serve(g.front(1)[0], 2); },
  },
  ocha: { char: 'oomoto',
    name: '休憩室のお茶', cost: 1, type: 'support', rarity: 'common', lv: 1, dest: 'gone',
    text: 'メンタル+3\nガード+2',
    play: (g) => { g.gainMental(3); g.gainGuard(2); },
  },
  manual2: { char: 'oomoto',
    name: '昔ながらの心配り', cost: 2, type: 'guard', rarity: 'common', lv: 2,
    text: 'ガード+5\nお客さんの文句を1回ふせぐ',
    play: (g) => { g.gainGuard(5); g.addShield(1); },
  },
  kaomishiri: { char: 'oomoto',
    name: '顔なじみ', cost: 1, type: 'serve', rarity: 'common', lv: 2,
    text: '接客3\nいいお客さんならメンタル+4',
    play: (g, t) => { const c = t || g.front(1)[0]; const ii = c && isGood(c); g.serve(c, 3); if (ii) g.gainMental(4); },
  },
  nenkou: { char: 'oomoto',
    name: '年の功', cost: 2, type: 'power', rarity: 'rare', lv: 3,
    text: 'このシフト中ずっと\n毎ステージ開始時ガード+2',
    play: (g) => { g.player.powers.guardTurn = (g.player.powers.guardTurn || 0) + 2; },
  },
  densetsu: { char: 'oomoto',
    name: '伝説のパートさん', cost: 3, type: 'serve', rarity: 'rare', lv: 4,
    text: '前から3人に接客5',
    play: (g) => g.front(3).forEach(c => g.serve(c, 5, false)),
  },

  // ===== 岩田舎くん（ぶっきらぼうな男子高校生・コンボ型） =====
  unazuku: { char: 'iwataya',
    name: '黙ってうなずく', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+2\n次の手札+1枚',
    play: (g) => { g.gainGuard(2); g.moreOptions(1); },
  },
  tebayaku: { char: 'iwataya',
    name: '手早くスキャン', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3\n次の手札+1枚',
    play: (g, t) => { g.serve(t, 3); g.moreOptions(1); },
  },
  mendou: { char: 'iwataya',
    name: 'めんどくさそうに袋詰め', cost: 1, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から2人に接客2',
    play: (g) => g.front(2).forEach(c => g.serve(c, 2, false)),
  },
  katate: { char: 'iwataya',
    name: '片手スキャン', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '先頭のお客さんから\n接客1を5回',
    play: (g) => { for (let i = 0; i < 5; i++) g.serve(g.front(1)[0], 1); },
  },
  arigatou: { char: 'iwataya',
    name: '「…あざっす」', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '接客5',
    play: (g, t) => g.serve(t, 5),
  },
  hojuu: { char: 'iwataya',
    name: '走って補充', cost: 2, type: 'serve', rarity: 'common', lv: 2,
    text: '接客3\n次の選択肢+2',
    play: (g, t) => { g.serve(t, 3); g.moreOptions(2); },
  },
  smartphone: { char: 'iwataya',
    name: 'スマホでシフト確認', cost: 1, type: 'support', rarity: 'common', lv: 2,
    text: '次の選択肢+3',
    play: (g) => g.moreOptions(3),
  },
  zone: { char: 'iwataya',
    name: 'ゾーン突入', cost: 2, type: 'power', rarity: 'rare', lv: 3,
    text: 'このシフト中ずっと\nカードを使うたび\n先頭のお客さんに接客1',
    play: (g) => { g.player.powers.drawServe = (g.player.powers.drawServe || 0) + 1; },
  },
  honki: { char: 'iwataya',
    name: '給料日前の本気', cost: 2, type: 'serve', rarity: 'rare', lv: 4,
    text: '接客(このステージ使った\nカードの枚数×3)',
    play: (g, t) => g.serve(t, g.playedThisTurn * 3),
  },

  // ===== 石町ちゃん（ドジっ子新人・運まかせ） =====
  awawa: { char: 'ishimachi',
    name: 'あわあわ袋詰め', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客5',
    play: (g, t) => g.serve(t, 5),
  },
  ganbarimasu: { char: 'ishimachi',
    name: '「がんばります！」', cost: 2, type: 'serve', rarity: 'basic',
    text: '接客7',
    play: (g, t) => g.serve(t, 7),
  },
  sumimasen: { char: 'ishimachi',
    name: '「すみませんっ！」', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+3',
    play: (g) => g.gainGuard(3),
  },
  korobu: { char: 'ishimachi',
    name: '転んでもただでは起きない', cost: 1, type: 'serve', rarity: 'common', lv: 1,
    text: '接客2\nガード+2',
    play: (g, t) => { g.serve(t, 2); g.gainGuard(2); },
  },
  hisshi: { char: 'ishimachi',
    name: '必死のレジ打ち', cost: 2, type: 'serve', rarity: 'common', lv: 1,
    text: '接客3を2回\n(先頭のお客さんから)',
    play: (g) => { g.serve(g.front(1)[0], 3); g.serve(g.front(1)[0], 3); },
  },
  tamatensai: { char: 'ishimachi',
    name: 'たまに天才', cost: 1, type: 'serve', rarity: 'common', lv: 2,
    text: '接客1\n50%で接客7',
    play: (g, t) => g.serve(t, Math.random() < 0.5 ? 7 : 1),
  },
  senpaimemo: { char: 'ishimachi',
    name: '先輩のメモ', cost: 1, type: 'support', rarity: 'common', lv: 2, dest: 'gone',
    text: '次の接客+3\nメンタル+2',
    play: (g) => { g.player.nextBonus += 3; g.gainMental(2); },
  },
  kiseki: { char: 'ishimachi',
    name: '奇跡のレジさばき', cost: 2, type: 'power', rarity: 'rare', lv: 3,
    text: 'このシフト中ずっと\n大成功の確率+15%',
    play: (g) => { g.player.powers.luck = (g.player.powers.luck || 0) + 0.15; },
  },
  zendash: { char: 'ishimachi',
    name: '全力ダッシュ', cost: 3, type: 'serve', rarity: 'rare', lv: 4,
    text: '前から3人に接客4',
    play: (g) => g.front(3).forEach(c => g.serve(c, 4, false)),
  },

  // ===== 近川さん（話好きのパートさん・世間話タイプ） =====
  // 💬世間話：カードを使うたびに、そのお客さんの手間が世間話の数だけ減り、世間話は1減る
  saikin: { char: 'chikagawa',
    name: '「最近どう？」', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客1\n世間話+2',
    play: (g, t) => { g.gossip(t, 2); g.serve(t, 1); },
  },
  uwasa: { char: 'chikagawa',
    name: 'ご近所のうわさ話', cost: 1, type: 'support', rarity: 'basic', dest: 'deck',
    text: '前から2人に\n世間話+2',
    play: (g) => g.front(2).forEach(c => g.gossip(c, 2)),
  },
  unun: { char: 'chikagawa',
    name: 'うんうん、わかるわ〜', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+2\n先頭に世間話+1',
    play: (g, t) => { g.gainGuard(2); g.gossip(t, 1); },
  },
  tenki: { char: 'chikagawa',
    name: 'お天気の話', cost: 1, type: 'support', rarity: 'common', lv: 7,
    text: '並んでいる全員に\n世間話+1',
    play: (g) => g.waiting().forEach(c => g.gossip(c, 1)),
  },
  nagabanashi: { char: 'chikagawa',
    name: '長話', cost: 2, type: 'support', rarity: 'common', lv: 8,
    text: '先頭に世間話+4\n並んでいるクレーマーの\nイライラ+1',
    play: (g, t) => {
      g.gossip(t, 4);
      // 長話につかまって、後ろのクレーマーがイライラ（ここではキレない）
      g.waiting().filter(c => ['claim', 'boss'].includes(CUSTOMERS[c.id].kind)).forEach(c => { const max = g.patOf(c); if (max) { c.irr = Math.min(max - 1, (c.irr || 0) + 1); floatText(`cust-${c.key}`, '😤+1', 'dmg'); } });
    },
  },
  otokujoho: { char: 'chikagawa',
    name: 'お得情報おしえたげる', cost: 1, type: 'support', rarity: 'common', lv: 9, dest: 'deck',
    text: '世間話がたまっている\n全員に世間話+2',
    play: (g) => g.waiting().filter(c => c.gossip > 0).forEach(c => g.gossip(c, 2)),
  },
  idobata: { char: 'chikagawa',
    name: '井戸端会議', cost: 2, type: 'support', rarity: 'rare', lv: 10, dest: 'gone',
    text: '並んでいる全員に\n世間話+3',
    play: (g) => g.waiting().forEach(c => g.gossip(c, 3)),
  },
  kuchikomi: { char: 'chikagawa',
    name: '口コミの女王', cost: 3, type: 'power', rarity: 'rare', lv: 11,
    text: 'このシフト中ずっと\n世間話の上限が5→7',
    play: (g) => { g.player.powers.gossipCap = (g.player.powers.gossipCap || 0) + 2; },
  },
  hanashiochi: { char: 'chikagawa',
    name: '話のオチ', cost: 1, type: 'serve', rarity: 'common', lv: 9,
    text: '先頭の世間話を全部使って\n並んでいる全員に\nその数だけ接客',
    play: (g, t) => {
      const f = g.front(1)[0];
      const n = f ? (f.gossip || 0) : 0;
      if (!n) { g.addLog('話のオチ…先頭に世間話がなかった'); return; }
      f.gossip = 0;
      g.addLog(`近川さん「…ってわけなのよ〜！」 オチで列じゅうが笑った（接客${n}）`);
      g.waiting().forEach(c => g.serve(c, n, false));
    },
  },

  // ===== カーナくん（まじめな留学生・学習型） =====
  teinei: { char: 'kana',
    name: 'ていねいなお辞儀', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3',
    play: (g, t) => g.serve(t, 3),
  },
  yubisashi: { char: 'kana',
    name: '指さし確認', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+2\n次の接客+1',
    play: (g) => { g.gainGuard(2); g.player.nextBonus += 1; },
  },
  benkyou: { char: 'kana',
    name: '休憩中のお勉強', cost: 1, type: 'support', rarity: 'basic', dest: 'deck',
    text: '先頭のお客さんの\nタイプを1つ覚える\n残りの2枚から\nもう1枚使える\n(使わないなら💗+1)',
    play: (g) => { const c = g.front(1)[0]; if (c) g.learn(c, 1); g.pickLeft = (g.pickLeft || 0) + 1; g.studyPick = true; },
  },
  kokoroe: { char: 'kana',
    name: '「かしこまりました」', cost: 1, type: 'serve', rarity: 'common', lv: 10,
    text: '接客4',
    play: (g, t) => g.serve(t, 4),
  },
  majimebukuro: { char: 'kana',
    name: 'まじめな袋詰め', cost: 2, type: 'serve', rarity: 'common', lv: 10,
    text: '前から2人に接客4',
    play: (g) => g.front(2).forEach(c => g.serve(c, 4, false)),
  },
  fukushu: { char: 'kana',
    name: 'ノートで復習', cost: 2, type: 'support', rarity: 'common', lv: 11, dest: 'gone', unique: true,
    text: 'タイプをランダムで\n1つ覚える',
    play: (g) => { const kinds = ['good', 'normal', 'claim'].filter(k => (g.learned[k] || 0) < g.learnMax()); if (!kinds.length) { g.addLog('📗 もう全部おぼえた！'); return; } g.learnKind(kinds[Math.floor(Math.random() * kinds.length)], 1); },
  },
  zenbuoboeta: { char: 'kana',
    name: '全部おぼえました！', cost: 2, type: 'serve', rarity: 'rare', lv: 12, dyn: 'learn',
    text: '接客(覚えたボーナス\nの合計×2)\n余りは流れない\nコストは合計で増える',
    play: (g, t) => { g.cardBonus = 0; g.serve(t, g.learnTotal() * 2, false); },
  },
  seishain: { char: 'kana',
    name: '正社員登用試験', cost: 3, type: 'power', rarity: 'rare', lv: 12,
    text: 'このシフト中ずっと\n接客カード+1\n（接客+は合計+3まで）',
    play: (g) => { g.player.powers.plus = Math.min(3, (g.player.powers.plus || 0) + 1); },
  },

  // ===== 田外さん（定年後の新人おじいちゃん・耐久型） =====
  y_irasshai: { char: 'yokohama',
    name: '「いらっしゃいませぇ」', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客5',
    play: (g, t) => g.serve(t, 5),
  },
  y_seken: { char: 'yokohama',
    name: '世間話', cost: 1, type: 'support', rarity: 'basic',
    text: '先頭のお客さんの\nイライラ-3\nメンタル+1',
    play: (g) => { const c = g.front(1)[0]; if (c) c.irr = Math.max(0, (c.irr || 0) - 3); g.gainMental(1); },
  },
  y_koshi: { char: 'yokohama',
    name: '腰をさすりながら', cost: 1, type: 'guard', rarity: 'basic',
    text: 'ガード+4',
    play: (g) => g.gainGuard(4),
  },
  y_mago: { char: 'yokohama',
    name: '孫の話', cost: 2, type: 'support', rarity: 'common', lv: 15,
    text: '並んでいる全員の\nイライラ-2\nメンタル+3',
    play: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); }); g.gainMental(3); },
  },
  y_soroban: { char: 'yokohama',
    name: 'そろばん仕込みの暗算', cost: 3, type: 'serve', rarity: 'common', lv: 15,
    text: '接客(いまのメンタル÷4)',
    play: (g, t) => g.serve(t, Math.floor(g.player.mental / 4)),
  },
  y_taisou: { char: 'yokohama',
    name: 'ラジオ体操', cost: 2, type: 'support', rarity: 'common', lv: 15, dest: 'gone',
    text: '体力+1\nメンタル+4',
    play: (g) => { g.healHp(1); g.gainMental(4); },
  },
  y_makenai: { char: 'yokohama',
    name: '若い者には負けん！', cost: 3, type: 'power', rarity: 'rare', lv: 15,
    text: 'このシフト中ずっと\n接客カード+1\n（接客+は合計+3まで）',
    play: (g) => { g.player.powers.plus = Math.min(3, (g.player.powers.plus || 0) + 1); },
  },
  y_ikkatsu: { char: 'yokohama',
    name: '昭和の一喝', cost: 4, type: 'serve', rarity: 'rare', lv: 15,
    text: '並んでいる全員に\n接客5',
    play: (g) => g.waiting().forEach(c => g.serve(c, 5, false)),
  },

  // ===== 田原さん（他店から来たベテランアルバイター・オールラウンダー） =====
  t_help: { char: 'tahara',
    name: '「ヘルプ入ります！」', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3\n次の手札+1枚',
    play: (g, t) => { g.serve(t, 3); g.moreOptions(1); },
  },
  t_yoso: { char: 'tahara',
    name: 'よその店の袋詰め', cost: 1, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から2人に接客2',
    play: (g) => g.front(2).forEach(c => g.serve(c, 2, false)),
  },
  t_kizukai: { char: 'tahara',
    name: '慣れた気づかい', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+3',
    play: (g) => g.gainGuard(3),
  },
  t_dandori: { char: 'tahara',
    name: '他店仕込みの段取り', cost: 2, type: 'serve', rarity: 'common', lv: 20,
    text: '接客6\n次の接客+1',
    play: (g, t) => { g.serve(t, 6); g.player.nextBonus += 1; },
  },
  t_kakemochi: { char: 'tahara',
    name: '掛け持ちのタフさ', cost: 1, type: 'support', rarity: 'common', lv: 20, dest: 'gone',
    text: '体力+2\nメンタル+2',
    play: (g) => { g.healHp(2); g.gainMental(2); },
  },
  t_kuchikomi: { char: 'tahara',
    name: '「この店、いい店ですね」', cost: 1, type: 'support', rarity: 'common', lv: 21,
    text: '並んでいる全員の\nイライラ-1\n次の手札+1枚',
    play: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); }); g.moreOptions(1); },
  },
  t_allround: { char: 'tahara',
    name: 'オールラウンダー', cost: 3, type: 'power', rarity: 'rare', lv: 21,
    text: 'このシフト中ずっと\n接客カード+1\n（接客+は合計+3まで）\n毎ステージ開始時ガード+1',
    play: (g) => { g.player.powers.plus = Math.min(3, (g.player.powers.plus || 0) + 1); g.player.powers.guardTurn = (g.player.powers.guardTurn || 0) + 1; },
  },
  t_kaeru: { char: 'tahara',
    name: '「そろそろ自分の店に戻ります」', cost: 3, type: 'serve', rarity: 'rare', lv: 22, dest: 'gone',
    text: '並んでいる全員に接客5',
    play: (g) => g.waiting().forEach(c => g.serve(c, 5, false)),
  },

  // ===== 横浜さん（スマートなメガネの次長・テクニック型） =====
  s_kotsu: { char: 'shimokuni',
    name: 'スマートな会計', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3\nお会計できたら\n次の接客+1',
    play: (g, t) => { const c = g.front(1)[0]; g.serve(t, 3, false); if (c && c.done) g.player.nextBonus += 1; },
  },
  s_megane: { char: 'shimokuni',
    name: 'メガネくいっ', cost: 1, type: 'support', rarity: 'basic', dest: 'stay',
    text: '次の接客+2',
    play: (g) => { g.player.nextBonus += 2; },
  },
  s_yudou: { char: 'shimokuni',
    name: 'さりげない誘導', cost: 2, type: 'guard', rarity: 'basic',
    text: 'ガード+3\n並んでいる全員の\nイライラ-1',
    play: (g) => { g.gainGuard(3); g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); }); },
  },
  s_pittari: { char: 'shimokuni',
    name: 'ぴったり計算', cost: 2, type: 'serve', rarity: 'common', lv: 30,
    text: '先頭のお客さんの\n残りの手間ちょうど\n接客(最大8)',
    play: (g) => { const c = g.front(1)[0]; if (c) { g.cardBonus = 0; g.serve(c, Math.min(8, c.rest), false); } },
  },
  s_dandori: { char: 'shimokuni',
    name: '段取りの確認', cost: 1, type: 'support', rarity: 'common', lv: 30,
    text: 'メンタル+2\n次の手札+1枚',
    play: (g) => { g.gainMental(2); g.moreOptions(1); },
  },
  s_kaigi: { char: 'shimokuni',
    name: '朝礼のひとこと', cost: 2, type: 'serve', rarity: 'common', lv: 31,
    text: '前から2人に接客4\nガード+1',
    play: (g) => { g.front(2).forEach(c => g.serve(c, 4, false)); g.gainGuard(1); },
  },
  s_kanri: { char: 'shimokuni',
    name: '完ぺきなシフト管理', cost: 3, type: 'power', rarity: 'rare', lv: 31,
    text: 'このシフト中ずっと\n毎ステージ最初の\n接客カード+3',
    play: (g) => { g.player.powers.firstPlus = (g.player.powers.firstPlus || 0) + 3; },
  },
  s_jichou: { char: 'shimokuni',
    name: '次長の本領', cost: 3, type: 'serve', rarity: 'rare', lv: 32,
    text: '並んでいる全員の\n手間を3ずつ減らし\nイライラ0',
    play: (g) => { g.waiting().forEach(c => { c.irr = 0; g.serve(c, 3, false); }); },
  },

  // ===== 稲荷さん（レジチーフのパートさん・指揮型） =====
  i_shiji: { char: 'inari',
    name: '的確な指示', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客2\n次の接客+2',
    play: (g, t) => { g.serve(t, 2); g.player.nextBonus += 2; },
  },
  i_mekubase: { char: 'inari',
    name: 'となりのレジに目くばせ', cost: 1, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から2人に接客2',
    play: (g) => g.front(2).forEach(c => g.serve(c, 2, false)),
  },
  i_miwatasu: { char: 'inari',
    name: 'レジ全体を見わたす', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+2\n並んでいる全員の\nイライラ-1',
    play: (g) => { g.gainGuard(2); g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); }); },
  },
  i_sanban: { char: 'inari',
    name: '「3番レジ、お願い！」', cost: 2, type: 'serve', rarity: 'common', lv: 40,
    text: '前から3人に接客3',
    play: (g) => g.front(3).forEach(c => g.serve(c, 3, false)),
  },
  i_kyuukei: { char: 'inari',
    name: '休憩まわし', cost: 1, type: 'support', rarity: 'common', lv: 40, dest: 'gone',
    text: '体力+1\nメンタル+4',
    play: (g) => { g.healHp(1); g.gainMental(4); },
  },
  i_warifuri: { char: 'inari',
    name: 'レジの割りふり', cost: 2, type: 'support', rarity: 'common', lv: 41,
    text: '並んでいる全員の\nイライラ-2\n次の手札+1枚',
    play: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); }); g.moreOptions(1); },
  },
  i_gourei: { char: 'inari',
    name: 'チーフの号令', cost: 2, type: 'power', rarity: 'rare', lv: 41,
    text: 'このシフト中ずっと\nお会計2人ごとに\n応援が来る',
    play: (g) => { g.player.powers.chiefEvery = 2; },
  },
  i_matome: { char: 'inari',
    name: 'まとめて精算', cost: 3, type: 'serve', rarity: 'rare', lv: 42, dest: 'gone',
    text: '並んでいる全員に接客4\nガード+3',
    play: (g) => { g.waiting().forEach(c => g.serve(c, 4, false)); g.gainGuard(3); },
  },

  // ===== 横山（伝説のレジ打ち・最強） =====
  yk_scan: { char: 'yokoyama',
    name: '神速スキャン', cost: 1, type: 'serve', rarity: 'basic',
    text: '接客3',
    play: (g, t) => g.serve(t, 3),
  },
  yk_zanzou: { char: 'yokoyama',
    name: '残像の袋詰め', cost: 1, type: 'serve', rarity: 'basic', dest: 'deck',
    text: '前から2人に接客2',
    play: (g) => g.front(2).forEach(c => g.serve(c, 2, false)),
  },
  yk_manazashi: { char: 'yokoyama',
    name: '伝説のまなざし', cost: 1, type: 'guard', rarity: 'basic', dest: 'stay',
    text: 'ガード+3',
    play: (g) => g.gainGuard(3),
  },
  yk_renda: { char: 'yokoyama',
    name: 'テンキー連打', cost: 2, type: 'serve', rarity: 'common', lv: 50,
    text: '接客(このステージ使った\nカードの枚数+3)',
    play: (g, t) => g.serve(t, g.playedThisTurn + 3),
  },
  yk_kokyuu: { char: 'yokoyama',
    name: '呼吸を整える', cost: 1, type: 'support', rarity: 'common', lv: 50, dest: 'gone',
    text: 'メンタル+5\n並んでいる全員の\nイライラ-1',
    play: (g) => { g.gainMental(5); g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); }); },
  },
  yk_fan: { char: 'yokoyama',
    name: '「あの横山さんだ…！」', cost: 1, type: 'support', rarity: 'common', lv: 50,
    text: '並んでいる全員の\nイライラ-2',
    play: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); }); },
  },
  yk_ryouiki: { char: 'yokoyama',
    name: '神の領域', cost: 3, type: 'power', rarity: 'rare', lv: 50,
    text: 'このシフト中ずっと\n神速レジの接客+1',
    play: (g) => { g.player.powers.drawServe = (g.player.powers.drawServe || 0) + 1; },
  },
  yk_futatabi: { char: 'yokoyama',
    name: '伝説、ふたたび', cost: 3, type: 'serve', rarity: 'rare', lv: 50, dest: 'gone',
    text: '並んでいる全員に接客7',
    play: (g) => g.waiting().forEach(c => g.serve(c, 7, false)),
  },
};

// 石町ちゃんの必殺「なんとかなれ〜！」の効果（まろ決定：メンタルは全回復→+8、大成功率は石町ちゃんの大成功率）
// 💬世間話の上限（まろ決定：積み上げすぎて客が溶けるので）
const GOSSIP_MAX = 5;
const NANTOKA_MENTAL = 8;
const nantokaCrit = (g) => { const dj = CHARS.ishimachi.dojiko, ff = g.ff || {}; return dj.crit + dj.super + (ff.crit || 0) + (g.player.powers.luck || 0) + (g.charm() === 'clover' ? 0.1 : 0); };
const NANTOKA_FX = [
  (g, big) => { g.addLog('なんとかなった！ 全員まとめてさばいた'); g.waiting().forEach(c => g.serve(c, (big ? 6 : 4) + g.skillUp(), false)); },
  (g) => { g.addLog(`なんとかなった！ 気持ちがスッキリ（メンタル+${NANTOKA_MENTAL}）`); g.gainMental(NANTOKA_MENTAL); },
  (g) => { g.addLog('ずっこけた！ みんな笑って許してくれた（イライラ全員0）'); g.waiting().forEach(c => { c.irr = 0; }); },
  (g) => { g.addLog('なんとかなった！ 先頭のお客さんをテキパキ（接客5）'); g.serve(g.front(1)[0], 5 + g.skillUp()); },
];
const SKILL_CARDS = {
  soieba: {
    name: 'そういえばね…', cost: 2, type: 'skill', rarity: 'skill',
    text: '先頭3人に世間話+3\nそれ以外の全員に+1\n1ステージに1回',
    play: (g) => { g.addLog(`近川さん「${pick(['そういえばね、聞いた？', 'ここだけの話なんだけど…', 'あらやだ、知らないの？'])}」 列じゅうが世間話に巻きこまれた！`); g.waiting().forEach((c, i) => g.gossip(c, i < 3 ? 3 + g.skillUp() : 1)); },
  },
  ichida: {
    name: '伝説の一打', cost: 3, type: 'skill', rarity: 'skill',
    text: '先頭から順に\n手間0になるまで\n接客し続ける\n(合計15まで)\n1ステージに1回',
    play: (g) => {
      g.addLog(`横山「${pick(['……いくぞ。', 'レジは、心で打つ。', '待たせたな。'])}」 目にもとまらぬ速さ！`);
      g.cardBonus = 0;
      g.serve(g.front(1)[0], 15 + g.skillUp() * 3, true);
    },
  },
  ouenonegai: {
    name: '「レジ応援お願いしまーす！」', cost: 3, type: 'skill', rarity: 'skill',
    text: '並んでいる全員に接客3\n全員のイライラ-2\n1ステージに1回',
    play: (g) => {
      g.addLog(`稲荷さん「${pick(['はいはい〜、レジ応援お願いしまーす！', 'こっち空いてるよ〜、2番どうぞ〜！', 'ほらほら、みんなで回すよ〜！'])}」`);
      g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); });
      g.waiting().forEach(c => g.serve(c, 3 + g.skillUp(), false));
    },
  },
  kochira: {
    name: 'お客様、こちらへどうぞ', cost: 2, type: 'skill', rarity: 'skill',
    text: '並んでいる人から1人\n選んで先頭にして\n接客5\n1ステージに1回',
    play: (g) => {
      g.addLog(`横浜さん「${pick(['お客様、こちらへどうぞ', 'お待たせいたしました。こちらのレジへどうぞ', '順番にご案内いたします'])}」`);
      if (g.waiting().length <= 1) { g.cardBonus = 0; g.serve(g.front(1)[0], 5 + g.skillUp() * 2, false); return; }
      g.reorderPick = true;
    },
  },
  makasete: {
    name: 'ここは任せて', cost: 3, type: 'skill', rarity: 'skill',
    text: '先頭のお客さんを\nすぐにお会計\n(大物クレーマーには接客8)\n2人目に接客3\n1ステージに1回',
    play: (g) => {
      g.addLog(`田原さん「${pick(['ここは任せて。こういうの、慣れてるんで', 'うちの店ではこうやってます', 'はい、次の方どうぞ〜'])}」`);
      const c = g.front(1)[0];
      if (!c) return;
      g.cardBonus = 0;
      g.serve(c, isBoss(c) ? 8 + g.skillUp() * 2 : c.rest, false);
      const n = g.front(1)[0];
      if (n) g.serve(n, 3 + g.skillUp(), false);
    },
  },
  mukashi: {
    name: '昔はのう…', cost: 1, type: 'skill', rarity: 'skill',
    text: '長話で並んでいる\n全員のイライラ0\nメンタル+5・ガード+3\n(接客はしない)\n1ステージに1回',
    play: (g) => {
      g.addLog(`田外さん「${pick(['わしが若いころはのう、レジなんてものは…', '昔はこの辺り一面田んぼでのう…', '孫がのう、この前なあ…'])}」 みんな聞き入っている`);
      g.waiting().forEach(c => { c.irr = 0; });
      g.gainMental(5 + g.skillUp());
      g.gainGuard(3 + g.skillUp());
    },
  },
  keigo: {
    name: 'おぼえたてのケイゴ', cost: 2, type: 'skill', rarity: 'skill',
    text: '覚えたボーナスの合計\nだけ前から接客\n1ステージに1回',
    canUse: (g) => g.learnTotal() > 0,
    play: (g) => { g.addLog('カーナくん「本日はご来店いただき、まことにありがとうございます！」'); g.serve(g.front(1)[0], g.learnTotal() + g.skillUp() * 2); },
  },
  nantoka: {
    name: 'なんとかなれ〜！', cost: 2, type: 'skill', rarity: 'skill',
    text: 'ランダムで1つ起きる\n・全員に接客4\n・メンタル+8\n・全員のイライラ0\n・先頭に接客5\n・ずっこけてメンタル-2\n大成功なら上の3つ全部！\n1ステージに1回',
    play: (g) => {
      // 大成功（石町ちゃんの大成功率）なら3つ全部（全員に接客6・メンタル+8・イライラ全員0）
      if (Math.random() < nantokaCrit(g)) {
        floatText('player', '大成功！', 'heal');
        FX.superFlash();
        g.addLog(`🌟 大成功！ なんとかなりすぎた！（全員に接客6・メンタル+${NANTOKA_MENTAL}・イライラ全員0）`);
        g.waiting().forEach(c => g.serve(c, 6 + g.skillUp(), false));
        g.gainMental(NANTOKA_MENTAL);
        g.waiting().forEach(c => { c.irr = 0; });
        if (g.skillUp()) g.gainGuard(g.skillUp());
        return;
      }
      // 5択（まろ決定）：最後の1つはハズレ
      const r = Math.floor(Math.random() * 5);
      if (r === 4) { g.addLog('ずっこけた…！ なんともならなかった（メンタル-2）'); g.loseMental(2); }
      else NANTOKA_FX[r](g, false);
      if (g.skillUp()) g.gainGuard(g.skillUp());
    },
  },
  kanban: {
    name: '看板娘スマイル', cost: 2, type: 'skill', rarity: 'skill',
    text: '並んでいる全員に\n接客(このステージ使った\nカードの枚数ぶん\n6枚まで×2・以降は×1)\n1ステージに1回',
    play: (g) => { const p = g.playedThisTurn; const n = (p <= 6 ? p * 2 : p + 6) + g.skillUp(); g.waiting().forEach(c => g.serve(c, n, false)); },
  },
  kousoku: {
    name: '無言の高速レジ', cost: 1, type: 'skill', rarity: 'skill',
    text: '選択肢を全部捨てて\n接客(捨てた枚数×4)\n1ステージに1回',
    canUse: (g) => g.hand.length > 0,
    play: (g) => {
      const n = g.hand.length;
      g.discard.push(...g.hand);
      g.hand = [];
      g.addLog(`${n}枚まとめて一気にさばく！`);
      g.cardBonus = 0;
      g.serve(g.front(1)[0], n * 4 + g.skillUp() * 2);
    },
  },
  veteran: {
    name: 'ベテラン接客', cost: 3, type: 'skill', rarity: 'skill',
    text: 'クレーマー1人を\nすぐにおとなしくさせる\n(大物には手間半分)\n1ステージに1回',
    // 使えるかどうか（クレーマーがいないと使えない）
    canUse: (g) => g.waiting().some(c => isClaim(c) || isBoss(c)),
    play: (g) => {
      const t = g.currentTarget();
      const c = (t && isClaim(t)) ? t : g.waiting().find(x => isClaim(x)) || g.waiting().find(x => isBoss(x));
      if (!c) return;
      if (isClaim(c)) { g.cardBonus = 0; g.serve(c, c.rest, false); }
      else { g.cardBonus = 0; g.serve(c, Math.ceil(c.rest / 2) + g.skillUp() * 2, false); }
      if (g.skillUp()) g.gainGuard(g.skillUp());
    },
  },
};

// ----- 🌟 キャラLv10で必殺が「覚醒版」になる（まろ決定） -----
// 覚醒版は SKILL_CARDS に入れて、CHARS の skillCard のかわりに使う（game.js skillIdOf）
const SKILL_AWAKE = {
  hinata: 'kanban_x', iwataya: 'kousoku_x', ishimachi: 'nantoka_x', oomoto: 'veteran_x', chikagawa: 'soieba_x',
  kana: 'keigo_x', yokohama: 'mukashi_x', tahara: 'makasete_x', shimokuni: 'kochira_x', inari: 'ouenonegai_x', yokoyama: 'ichida_x',
};
Object.assign(SKILL_CARDS, {
  kanban_x: {
    name: '町いちばんの看板娘', cost: 2, type: 'skill', rarity: 'skill', awake: true,
    text: '並んでいる全員に\n接客(このステージ使った\nカードの枚数ぶん\n6枚まで×2・以降は×1)\n＋全員のイライラ0\n1ステージに1回',
    play: (g) => {
      g.addLog('海枝ちゃん「いらっしゃいませ〜！ 今日もいい日になりますように！」 お店じゅうが笑顔に！');
      const p = g.playedThisTurn;
      const n = (p <= 6 ? p * 2 : p + 6) + g.skillUp();
      g.waiting().forEach(c => g.serve(c, n, false));
      g.waiting().forEach(c => { c.irr = 0; });
    },
  },
  kousoku_x: {
    name: '無言の神速レジ', cost: 1, type: 'skill', rarity: 'skill', awake: true,
    text: '選択肢を全部捨てて\n接客(捨てた枚数×4)\n捨てた枚数＋1枚の\n選択肢を引き直す\n1ステージに1回',
    canUse: (g) => g.hand.length > 0,
    play: (g) => {
      const n = g.hand.length;
      g.discard.push(...g.hand);
      g.hand = [];
      g.addLog(`岩田舎くん「……」 ${n}枚、見えない速さで打ち抜いた！`);
      g.cardBonus = 0;
      g.serve(g.front(1)[0], n * 4 + g.skillUp() * 2);
      g.moreOptions(Math.max(1, n + 1 - OFFER_SIZE));
    },
  },
  nantoka_x: {
    name: 'なんとかなった〜！', cost: 2, type: 'skill', rarity: 'skill', awake: true,
    text: 'ランダムで2つ起きる\n・全員に接客4\n・メンタル+8\n・全員のイライラ0\n・先頭に接客5\n大成功なら上の3つ全部！\nこのステージはドジらない\n1ステージに1回',
    play: (g) => {
      g.player.powers.noDojiTurn = g.turnIdx + 1;
      const all = Math.random() < nantokaCrit(g);
      const picks = all ? [0, 1, 2] : shuffle([0, 1, 2, 3]).slice(0, 2);   // 覚醒版はハズレなし
      if (all) { floatText('player', '大成功！', 'heal'); FX.superFlash(); }
      g.addLog(all ? '🌟 石町ちゃん「なんとかなった〜！！」 ぜんぶうまくいった！（このステージはドジらない）' : '石町ちゃん「なんとかなった〜！」（このステージはドジらない）');
      picks.forEach(i => NANTOKA_FX[i](g, all));
      if (g.skillUp()) g.gainGuard(g.skillUp());
    },
  },
  veteran_x: {
    name: '伝説のパート魂', cost: 3, type: 'skill', rarity: 'skill', awake: true,
    text: 'クレーマー1人を\nすぐにおとなしくさせる\n(大物には手間半分)\n＋全員のイライラ-2\n・ガード+3\n1ステージに1回',
    canUse: (g) => g.waiting().some(c => isClaim(c) || isBoss(c)),
    play: (g) => {
      g.addLog('大元さん「はいはい、お話はあちらで聞きますからね」 店じゅうが落ち着いた');
      const t = g.currentTarget();
      const c = (t && isClaim(t)) ? t : g.waiting().find(x => isClaim(x)) || g.waiting().find(x => isBoss(x));
      if (!c) return;
      g.cardBonus = 0;
      g.serve(c, isClaim(c) ? c.rest : Math.ceil(c.rest / 2) + g.skillUp() * 2, false);
      g.waiting().forEach(x => { x.irr = Math.max(0, (x.irr || 0) - 2); });
      g.gainGuard(3 + g.skillUp());
    },
  },
  soieba_x: {
    name: 'ここだけの話なんだけどね…', cost: 2, type: 'skill', rarity: 'skill', awake: true,
    text: '先頭3人に世間話+3\nそれ以外の全員に+1\n＋全員のイライラ-1\n1ステージに1回',
    play: (g) => {
      g.addLog('近川さん「ここだけの話なんだけどね…」 列じゅうが聞き入って、少し落ち着いた');
      g.waiting().forEach((c, i) => g.gossip(c, i < 3 ? 3 + g.skillUp() : 1));
      g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); });
    },
  },
  keigo_x: {
    name: 'かんぺきなケイゴ', cost: 2, type: 'skill', rarity: 'skill', awake: true,
    text: '覚えたボーナスの合計\n＋4だけ前から接客\n先頭のタイプを1つ覚える\n1ステージに1回',
    play: (g) => {
      g.addLog('カーナくん「誠に恐れ入りますが、少々お待ちくださいませ」 かんぺきだ！');
      const f = g.front(1)[0];
      g.serve(f, g.learnTotal() + 4 + g.skillUp() * 2);
      if (f) g.learnKind(g.kindGroup(f), 1);
    },
  },
  mukashi_x: {
    name: 'わしが若いころはのう…', cost: 1, type: 'skill', rarity: 'skill', awake: true,
    text: '長話で並んでいる\n全員のイライラ0\nメンタル+5・ガード+3\n＋全員に接客2\n1ステージに1回',
    play: (g) => {
      g.addLog('田外さん「わしが若いころはのう、そろばんでレジを…」 話しながら手も動いている！');
      g.waiting().forEach(c => { c.irr = 0; });
      g.gainMental(5 + g.skillUp());
      g.gainGuard(3 + g.skillUp());
      g.cardBonus = 0;
      g.waiting().forEach(c => g.serve(c, 2, false));
    },
  },
  makasete_x: {
    name: 'ここは全部任せて', cost: 3, type: 'skill', rarity: 'skill', awake: true,
    text: '先頭のお客さんを\nすぐにお会計\n(大物クレーマーには接客8)\n2人目に接客6\n1ステージに1回',
    play: (g) => {
      g.addLog('田原さん「ここは全部任せて。どこの店でも、やることは同じなんで」');
      const c = g.front(1)[0];
      if (!c) return;
      g.cardBonus = 0;
      g.serve(c, isBoss(c) ? 8 + g.skillUp() * 2 : c.rest, false);
      const n = g.front(1)[0];
      if (n) g.serve(n, 6 + g.skillUp() * 2, false);
    },
  },
  kochira_x: {
    name: '段取り十割', cost: 2, type: 'skill', rarity: 'skill', awake: true,
    text: '並んでいる人から1人\n選んで先頭にして\n接客5・その人のイライラ0\nメンタル+3\n1ステージに1回',
    play: (g) => {
      g.addLog('横浜さん「すべて段取りどおりです。お客様、こちらへどうぞ」');
      g.gainMental(3);
      if (g.waiting().length <= 1) { const c = g.front(1)[0]; if (c) c.irr = 0; g.cardBonus = 0; g.serve(c, 5 + g.skillUp() * 2, false); return; }
      g.reorderPick = true;
    },
  },
  ouenonegai_x: {
    name: '「全員集合〜！レジ応援！」', cost: 3, type: 'skill', rarity: 'skill', awake: true,
    text: '並んでいる全員に接客5\n全員のイライラ-3\n1ステージに1回',
    play: (g) => {
      g.addLog('稲荷さん「全員集合〜！ 1番から5番まで、ぜんぶ開けるよ〜！」');
      g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 3); });
      g.waiting().forEach(c => g.serve(c, 5 + g.skillUp(), false));
    },
  },
  ichida_x: {
    name: '伝説の一打・極', cost: 3, type: 'skill', rarity: 'skill', awake: true,
    text: '先頭から順に\n手間0になるまで\n接客し続ける\n(合計22まで)\n＋全員のイライラ-1\n1ステージに1回',
    play: (g) => {
      g.addLog('横山「……これが、伝説の一打だ。」 レジの音しか聞こえない！');
      g.cardBonus = 0;
      g.serve(g.front(1)[0], 22 + g.skillUp() * 3, true);
      g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 1); });
    },
  },
});

// ----- キャラクター（全員レジ店員） -----
const CHARS = {
  hinata: {
    name: '海枝ちゃん', emoji: '🙋‍♀️', icon: 'img/dot/hinata.png', role: '元気な女子大生バイト', style: 'アグロタイプ',
    hp: 10, mental: 20,
    desc: '愛想をふりまいて、安いカードで次々さばくアグロ型！',
    skillCard: 'kanban',
    charm: { id: 'oshi', icon: '🔑', name: '推しのキーホルダー', desc: 'カードを3枚使うたびにメンタル+2' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'speed', 'speed', 'speed', 'genkismile'],
  },
  oomoto: {
    name: '大元さん', emoji: '👵', icon: 'img/dot/oomoto.png', role: 'ベテランパート', style: '安定タイプ',
    hp: 7, mental: 30,
    unlockLv: 5,
    servePlus: 1,
    veteran: true,
    passive: '接客上手：接客カードを使う時、最初の接客が+1（多段・全体カードでも1回だけ）。顔なじみ：いいお客さんの回復は先頭に来た時点ですぐもらえる',
    desc: '長年の経験で落ち着いてさばく安定型。歳のせいで体力は少なめ、でもメンタルは強い！',
    skillCard: 'veteran',
    charm: { id: 'udecover', icon: '🧤', name: '年季の入った腕カバー', desc: 'クレーマーのイライラが1ステージに1回だけたまらない' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'ochitsuki', 'aizuchi', 'aizuchi', 'bagging'],
  },
  iwataya: {
    name: '岩田舎くん', emoji: '🧑', icon: 'img/dot/iwataya.png', role: 'ぶっきらぼうな男子高校生バイト', style: 'コンボタイプ',
    hp: 12, mental: 15,
    ownCardDraw: 1,
    iiHalf: true,
    passive: '手際がいい：岩田舎くん専用のカードを使うと、次に配られる手札（選択肢）が1枚増える（3枚→4枚…と重なる）。でも愛想がないので、いいお客さんからのメンタル回復は半分',
    desc: '無口だけど手は速い。カードをどんどん引いて一気にさばくコンボ型！',
    skillCard: 'kousoku',
    charm: { id: 'earphone', icon: '🎧', name: 'イヤホン（片耳）', desc: 'お客さんにキレられてもメンタルは減らない' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'tebayaku', 'tebayaku', 'unazuku', 'mendou'],
  },
  ishimachi: {
    name: '石町ちゃん', emoji: '🙇‍♀️', icon: 'img/dot/ishimachi.png', role: 'ドジっ子新人バイト', style: 'ギャンブルタイプ',
    hp: 11, mental: 20,
    unlockLv: 3,
    dojiko: { crit: 0.20, doji: 0.15, super: 0.05 },   // 大成功 35%→20%（まろ決定）
    passive: 'ドジ：カードを使うたびに5%で超大成功（効果3倍）、20%で大成功（効果2倍）、15%でドジ（効果なし＋全員のイライラ+1）、残り60%はふつうに効く',
    desc: 'まだ入ったばかりの新人。運が良ければ大活躍、悪ければ大ピンチの運まかせ型！',
    skillCard: 'nantoka',
    charm: { id: 'bansoukou', icon: '🩹', name: 'ばんそうこう', desc: 'ドジったときメンタル+2' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'awawa', 'awawa', 'ganbarimasu', 'sumimasen'],
  },
  chikagawa: {
    name: '近川さん', emoji: '🗣️', icon: 'img/dot/chikagawa.png', role: '話好きのパートさん', style: '世間話タイプ',
    hp: 10, mental: 22,
    unlockLv: 7,
    gossiper: true,
    passive: '世間話：カードで💬世間話をためる。カードを使うたびに、世間話がたまっているお客さん全員の手間が世間話の数だけ減り、世間話は1減る（世間話は最大5。重ねるほど後からじわじわ効く）',
    desc: '話しはじめると止まらないパートさん。すぐには片づかないけど、気づけば列が終わっている毒タイプ！',
    skillCard: 'soieba',
    charm: { id: 'gokinjo', icon: '📒', name: 'ご近所手帳', desc: 'ステージ開始時、先頭のお客さんに世間話+2' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'saikin', 'saikin', 'uwasa', 'unun'],
  },
  kana: {
    name: 'カーナくん', emoji: '🙋‍♂️', icon: 'img/dot/kana.png', role: 'まじめな留学生バイト', style: '成長タイプ',
    hp: 11, mental: 18,
    unlockLv: 10,
    learner: { max: 4 },
    passive: '日本語勉強中：同じタイプのお客さん（いい客・普通・クレーマー）をお会計するたびに、そのタイプへの接客+1（シフト中ずっと、最大+4）',
    desc: '日本に来て半年の留学生。覚えるのが早くて、シフト後半ほど頼もしくなる学習型！',
    skillCard: 'keigo',
    charm: { id: 'tangocho', icon: '📗', name: '単語帳', desc: 'シフト開始時、ランダムで1タイプのボーナスが+1から始まる' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'teinei', 'teinei', 'yubisashi', 'benkyou'],
  },
  yokoyama: {
    name: '横山', emoji: '⚡', icon: 'img/dot/yokoyama.png', role: '伝説のレジ打ち', style: '伝説タイプ',
    hp: 12, mental: 25,
    unlockLv: 50,
    legend: { serve: 2 },
    irrEvery: 1,
    passive: '神速レジ：カードを使うたびに先頭に接客2、お会計するたびに全員のイライラ-1。でも期待されすぎて、全員のイライラがカード1枚ごとにたまる',
    desc: 'このスーパーに伝わる、伝説のレジ打ち。全部の力をぶつけられる最強の店員！',
    skillCard: 'ichida',
    charm: { id: 'yubisakku', icon: '👆', name: '擦り切れたレジ打ち指サック', desc: 'シフト開始時に、好きなレアカードを1枚デッキに入れられる' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'yk_scan', 'yk_scan', 'yk_zanzou', 'yk_manazashi'],
  },
  inari: {
    name: '稲荷さん', emoji: '🎧', icon: 'img/dot/inari.png', role: 'レジチーフのパートさん', style: '指揮タイプ',
    hp: 9, mental: 26,
    unlockLv: 40,
    chief: { every: 3, amount: 4 },
    passive: 'レジ全体を見てる：お会計3人ごとに、となりのレジから応援が来て列の2人目（いなければ先頭）に接客4',
    desc: 'インカム片手にレジ全体を回すチーフ。自分でさばくより、みんなを動かして列を流す指揮型！',
    skillCard: 'ouenonegai',
    charm: { id: 'incom', icon: '🎧', name: 'チーフのインカム', desc: '列に並んでいる全員のタイプが見える' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'i_shiji', 'i_shiji', 'i_mekubase', 'i_miwatasu'],
  },
  shimokuni: {
    name: '横浜さん', emoji: '👓', icon: 'img/dot/shimokuni.png', role: 'スマートに接客するメガネの次長', style: 'テクニックタイプ',
    hp: 10, mental: 25,
    unlockLv: 30,
    smart: true,
    veteran: true,
    passive: '段取り八分：毎ステージ最初の2枚はコスト-1（0まで）。お客さんの手間をぴったり0にしてお会計するとメンタル+1。顔なじみ：いいお客さんの回復は先頭に来た時点ですぐもらえる',
    desc: 'いつも冷静、メガネの奥で段取りを読む次長。無駄なくきっちりさばくテクニック型！',
    skillCard: 'kochira',
    charm: { id: 'nafuda', icon: '📛', name: '磨かれた名札', desc: 'クレーマーのイライラも2枚ごとにたまる（普通のお客さんと同じ）' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 's_kotsu', 's_kotsu', 's_megane', 's_yudou'],
  },
  tahara: {
    name: '田原さん', emoji: '🧢', icon: 'img/dot/tahara.png', role: '他店から来たヘルプのベテランアルバイター', style: 'オールラウンダータイプ',
    hp: 11, mental: 22,
    unlockLv: 20,
    helper: true,
    passive: 'よその店のやり方：ステージ後の3択やショップに、ほかの店員の専用カード（レア以外）も出てくる',
    desc: '色んな店を渡り歩いてきたベテラン。どの店員のやり方もこなせる万能型！',
    skillCard: 'makasete',
    charm: { id: 'helpmemo', icon: '🗒️', name: 'ヘルプ先のメモ', desc: '1ステージ目だけ、選択肢が1枚多い' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 't_help', 't_help', 't_yoso', 't_kizukai'],
  },
  yokohama: {
    name: '田外さん', emoji: '👴', icon: 'img/dot/yokohama.png', role: '定年後に始めた新人バイト', style: '耐久タイプ',
    hp: 8, mental: 30,
    unlockLv: 15,
    servePlus: -1,
    iiDouble: true,
    passive: 'のんびり接客：接客カードの効果がいつも-1（田外さん専用カードは慣れているので-1なし）。でもお客さんに好かれるので、いいお客さんからのメンタル回復は2倍',
    desc: '定年してから始めた新人。手は遅いけど、人生経験でどんなお客さんにも動じない耐久型！',
    skillCard: 'mukashi',
    charm: { id: 'rougankyo', icon: '👓', name: '老眼鏡', desc: '列の2人目のお客さんのタイプも見える' },
    deck: ['egao', 'egao', 'egao', 'egao', 'chotto', 'chotto', 'y_irasshai', 'y_irasshai', 'y_seken', 'y_koshi'],
  },
};

// ----- お客さん -----
// kind: good(いいお客さん) / normal(普通) / claim(クレーマー) / boss
// need: 会計に必要な接客量（手間）
// left: 会計できずにステージが終わったときに削られるもの / done: 会計できたときのごほうび
// cut: 列に割り込む
// patience: 我慢できる量。カードを1枚使うたびにイライラが1たまり、満タンになるとキレて snap の分だけ削ってくる
//           割り込み客はキレると列の先頭に割り込む
const CUSTOMERS = {
  // いいお客さん
  obaachan: { kind: 'good', patience: 8, snap: { mental: 1 }, name: '常連のおばあちゃん', emoji: '👵', need: 3, done: { mental: 3 },
    say: 'またね〜', doneSay: 'いつもありがとうねぇ' },
  gakusei: { kind: 'good', patience: 6, snap: { mental: 2 }, name: 'ほめてくれる学生', emoji: '🧑‍🎓', need: 2, done: { mental: 2, next: 2 },
    say: 'また来まーす', doneSay: 'レジ打つの速いっすね！' },
  // 普通のお客さん
  kaishain: { kind: 'normal', patience: 5, snap: { hp: 1 }, name: '会社員', emoji: '🧑‍💼', need: 4, left: { hp: 1 }, say: '昼休み終わっちゃう…' },
  shufu: { kind: 'normal', patience: 6, snap: { hp: 1 }, name: 'カゴいっぱいの主婦', emoji: '🛒', need: 8, left: { hp: 1 }, say: '今日は特売日なのよ' },
  // 酔っぱらい（バイトLv3〜）：お会計しても酔っているので、手間半分でもう一度列の最後に並び直す（2回目は帰る）
  yopparai: { kind: 'normal', lv: 3, again: true, patience: 5, snap: { mental: 2 }, name: '酔っぱらい', emoji: '🍺', need: 5, left: { hp: 1 },
    say: 'ういっく…まだ帰らないぞ〜', againSay: 'あれ〜？もう一回並んじゃった〜' },
  // ふつう寄りの新しいお客さん
  komochi: { kind: 'normal', lv: 1, snack: true, patience: 6, snap: { mental: 1 }, name: '子連れママ', emoji: '👩‍👧', need: 5, left: { hp: 1 },
    say: 'ほら、帰るよ〜', snackSay: '「ママこれも〜！」お菓子が追加された' },
  olbento: { kind: 'normal', lv: 1, warm: true, patience: 6, snap: { mental: 1 }, name: 'お弁当だけのOL', emoji: '🧑‍🍳', need: 2, left: { mental: 1 },
    say: '昼休み終わっちゃう…' },
  sumaho: { kind: 'normal', lv: 2, shortPay: true, patience: 5, snap: { hp: 1 }, name: 'スマホ決済の若者', emoji: '📱', need: 3, left: { hp: 1 },
    say: '電波わるくない？' },
  fukuro: { kind: 'normal', lv: 3, patience: 6, snap: { hp: 1 }, name: 'レジ袋いらない派のおじさん', emoji: '🧓', need: 4, left: { hp: 1 }, done: { next: 1 },
    say: '袋はいらんよ、マイバッグあるから', doneSay: '手際いいねぇ' },
  chugaku: { kind: 'normal', lv: 4, group: 3, patience: 4, snap: { mental: 1 }, name: '部活帰りの中学生集団', emoji: '🎒', need: 2, left: { mental: 1 },
    say: 'からあげ棒ください！' },
  // 買い忘れおっちゃん（バイトLv2〜）：手間1だけど、残すと買い忘れを取りに行ってレジが止まる（次の2ステージ、最初の接客カードが空振り）
  kaiwasure: { kind: 'normal', lv: 2, stall: 2, patience: 4, snap: { mental: 1 }, name: '買い忘れおっちゃん', emoji: '🧔', need: 1, left: {},
    say: 'あっ、牛乳忘れた！ちょっと取ってくるわ' },
  // BBQに向かう集団ヤリラ（バイトLv4〜）：手間12。列に来るだけでうるさくてメンタル-2
  bbq: { kind: 'normal', lv: 4, arrive: { mental: 2 }, patience: 6, snap: { mental: 3 }, name: 'BBQに向かう集団ヤリラ', emoji: '🍖', need: 12, left: { hp: 1, mental: 2 },
    say: 'ウェーイ！肉まだ〜！？', arriveSay: 'ウェーイ！！炭どこ〜！？' },
  // ----- 天敵のお客さん（強い仕組みに効く。まろ案） -----
  // まとめ買いの大家族（Lv3〜）：手間は大きいけど、さばいた時の余りが2倍になって次へ流れる（連鎖の起点）
  daikazoku: { kind: 'normal', lv: 3, bigOverflow: true, patience: 7, snap: { hp: 1 }, name: 'まとめ買いの大家族', emoji: '👨‍👩‍👧‍👦', need: 14, left: { hp: 1, mental: 1 },
    say: '1週間ぶん買いだめよ！' },
  // スマホに夢中な客（Lv5〜）：最初の接客カードは効果半分。「注意する」でスマホをしまわせられる
  botsu: { kind: 'normal', lv: 5, phone: true, patience: 5, snap: { mental: 2 }, name: 'スマホに夢中な客', emoji: '🤳', need: 5, left: { hp: 1 },
    say: '…あ、まだ？（画面を見たまま）', phoneOffSay: 'あ、すみません…（スマホをしまった）' },
  // イライラ伝染おじさん（Lv6〜）：キレると前後に並んでいる人のイライラも+1
  densen: { kind: 'normal', lv: 6, spread: true, patience: 4, snap: { hp: 1, mental: 1 }, name: 'イライラ伝染おじさん', emoji: '🌋', need: 5, left: { hp: 1, mental: 1 },
    say: 'なぁ、遅いよなぁ！？（まわりに同意を求める）' },
  // 物忘れおじさん（Lv7〜・少なめ）：前の人の余りは受け取らない（オーバーフローがここで止まる）
  monowasure: { kind: 'normal', lv: 7, noOverflowIn: true, patience: 6, snap: { hp: 1 }, name: '物忘れおじさん', emoji: '🤔', need: 4, left: { hp: 1 },
    say: 'あれ、何買いに来たんだっけ…' },
  // 無言の客（Lv7〜・少なめ）：しゃべらないので世間話が付かない
  mugon: { kind: 'normal', lv: 7, noGossip: true, patience: 6, snap: { mental: 2 }, name: '無言の客', emoji: '😶', need: 4, left: { mental: 1 },
    say: '……（会釈だけ）' },
  // タイプ無効の観光客（Lv10〜）：いいお客さん・ふつう・クレーマーのどれでもないので、タイプ別のボーナスが乗らない
  kankou: { kind: 'normal', lv: 10, noType: true, patience: 6, snap: { mental: 2 }, name: '観光客', emoji: '📸', need: 6, left: { hp: 1 },
    say: 'エキマエ、ドコデスカ？' },
  ojiisan: { kind: 'normal', patience: 7, snap: { mental: 3 }, name: '小銭で払うおじいさん', emoji: '👴', need: 6, left: { mental: 2 }, say: 'えーと、1円玉が…' },
  // クレーマー
  pointwasure: { kind: 'claim', patience: 4, snap: { hp: 1, mental: 3 }, name: 'ポイントカード忘れた人', emoji: '💳', need: 6, left: { hp: 1, mental: 3 }, say: '後から付けてよ！' },
  tenchouyobe: { kind: 'claim', patience: 3, snap: { hp: 2, mental: 3 }, name: '「店長呼べ」おじさん', emoji: '😠', need: 9, left: { hp: 2, mental: 3 }, say: '店長を呼べ！！' },
  warikomi: { kind: 'claim', patience: 3, snap: { hp: 1 }, name: '割り込み客', emoji: '🏃', need: 4, left: { hp: 1, mental: 1 }, cut: true, say: '急いでるんで先いい？' },
  // イベント用
  fugou:   { kind: 'special', name: '謎の大富豪', emoji: '🎩', need: 12, done: { money: 2000 }, say: 'また今度にしよう', doneSay: 'うむ、よい接客だった' },
  // 最終ステージ
  boss:    { kind: 'boss', patience: 2, snap: { hp: 2, mental: 5 }, name: '伝説のクレーマー', emoji: '👹', need: 28,
    // 来るたびに行動が変わる（ステージ開始時にこの中から1つ選ばれる）
    moods: [
      { label: '大声で怒鳴る', left: { hp: 5, mental: 2 }, say: '責任者を出しなさい！！' },
      { label: 'ネチネチ説教', left: { hp: 1, mental: 10 }, say: 'だいたい最近の店員はねぇ…' },
      { label: '本社に電話する', left: { hp: 3, mental: 6 }, say: '本社に電話するわよ！！' },
    ] },
  // バイトレベル10から、休憩明け（5ステージ目）にも来る。最後より少し弱い
  bossMid: { kind: 'boss', mid: true, patience: 3, snap: { hp: 1, mental: 4 }, name: '伝説のクレーマー（下見）', emoji: '😤', need: 16,
    moods: [
      { label: '品出しにケチをつける', left: { hp: 3, mental: 2 }, say: 'この棚、ぜんぜん揃ってないじゃない！' },
      { label: 'チラシの値段で粘る', left: { hp: 1, mental: 6 }, say: 'チラシと値段が違うでしょ！？' },
      { label: '長電話しながら会計', left: { hp: 2, mental: 4 }, say: '…あ、ちょっと待って今レジなの' },
    ] },
  // ----- 10レベルごとに増える最終ボス（abil: 特殊能力） -----
  // points: ほかのお客さんが会計するたびイライラ+1、キレてもイライラが残る / refund: カード3枚ごとに手間が3戻る
  // inspect: カードを使うたびお会計率-1% / escort: 取り巻きを2人連れてくる
  sennin:  { kind: 'boss', abil: ['points'], patience: 4, snap: { hp: 1, mental: 4 }, name: 'ポイントカード仙人', emoji: '🧙', need: 26,
    moods: [
      { label: 'ポイントの歴史を語る', left: { hp: 2, mental: 8 }, say: 'そもそもポイントというのはのう…' },
      { label: '昔のカードを10枚出す', left: { hp: 4, mental: 4 }, say: 'このカードもまだ使えるはずじゃ' },
      { label: '端数のポイントで払う', left: { hp: 3, mental: 6 }, say: 'あと3ポイント、きっちり使うぞい' },
    ] },
  henpin:  { kind: 'boss', abil: ['refund'], patience: 3, snap: { hp: 2, mental: 3 }, name: '返品の女王', emoji: '👸', need: 25,
    moods: [
      { label: 'レシートなしで返品', left: { hp: 3, mental: 6 }, say: 'レシート？そんなの捨てたわよ' },
      { label: '食べかけを返品', left: { hp: 5, mental: 3 }, say: '半分食べたけど口に合わなかったの' },
      { label: '先月の特売品を返品', left: { hp: 2, mental: 9 }, say: '先月の値段で返金しなさいよ' },
    ] },
  dashA:   { kind: 'boss', patience: 3, snap: { hp: 1, mental: 2 }, name: '開店ダッシュ軍団・特売係', emoji: '🏃‍♀️', need: 11, left: { hp: 2, mental: 3 }, say: '卵おひとり様1パック！？' },
  dashB:   { kind: 'boss', patience: 3, snap: { hp: 1, mental: 2 }, name: '開店ダッシュ軍団・タイムセール係', emoji: '🏃‍♂️', need: 11, left: { hp: 2, mental: 3 }, say: 'まだ半額シール貼らないの！？' },
  dashC:   { kind: 'boss', patience: 2, snap: { hp: 2, mental: 3 }, name: '開店ダッシュ軍団・団長', emoji: '🚩', need: 13, left: { hp: 3, mental: 4 }, say: '全員、レジに突撃ーっ！！' },
  fukumen: { kind: 'boss', abil: ['inspect'], name: '謎の覆面調査員', emoji: '🕵️', need: 30, left: {}, say: '…（メモを取っている）' },
  kaette:  { kind: 'boss', abil: 'random2', patience: 2, snap: { hp: 2, mental: 5 }, name: '帰ってきた伝説のクレーマー', emoji: '👺', need: 32,
    moods: [
      { label: '大声で怒鳴る', left: { hp: 5, mental: 3 }, say: '帰ってきたわよ！責任者を出しなさい！！' },
      { label: 'ネチネチ説教', left: { hp: 2, mental: 11 }, say: 'あれから何も変わってないじゃない…' },
      { label: '本社に直接乗りこむ', left: { hp: 4, mental: 7 }, say: '本社の住所、知ってるのよ？' },
    ] },
  // 下見（Lv10から5ステージ目に来る）。その日の最終ボスの下見版
  senninMid:  { kind: 'boss', mid: true, abil: ['points'], patience: 5, snap: { hp: 1, mental: 3 }, name: 'ポイントカード仙人（下見）', emoji: '🧙', need: 15,
    moods: [{ label: 'ポイント倍デーを確認', left: { hp: 2, mental: 4 }, say: '今日は何倍の日じゃったかのう' }] },
  henpinMid:  { kind: 'boss', mid: true, abil: ['refund'], patience: 3, snap: { hp: 1, mental: 3 }, name: '返品の女王（下見）', emoji: '👸', need: 13,
    moods: [{ label: '返品の下調べ', left: { hp: 2, mental: 4 }, say: 'これ、返品できるのよね？' }] },
  dashMid:    { kind: 'boss', mid: true, patience: 3, snap: { hp: 1, mental: 3 }, name: '開店ダッシュ軍団（偵察）', emoji: '🏃', need: 14, left: { hp: 2, mental: 4 }, say: '明日の特売は何時から？' },
  fukumenMid: { kind: 'boss', mid: true, abil: ['inspect'], name: '謎の覆面調査員（下見）', emoji: '🕵️', need: 16, left: {}, say: '…（こっそり見ている）' },
  kaetteMid:  { kind: 'boss', mid: true, abil: 'random1', patience: 3, snap: { hp: 1, mental: 4 }, name: '帰ってきた伝説のクレーマー（下見）', emoji: '👺', need: 18,
    moods: [{ label: '店内を見回る', left: { hp: 2, mental: 5 }, say: 'ふーん、ちょっとは良くなったじゃない' }] },
  // 取り巻き（帰ってきた伝説のクレーマーの能力）・通りすがり（Lv20からふつうの列にまぎれる弱い版）
  torimaki:  { kind: 'claim', patience: 3, snap: { hp: 1, mental: 1 }, name: '伝説の取り巻き', emoji: '🕶️', need: 5, left: { hp: 1, mental: 2 }, say: 'うちのボスを待たせる気？' },
  bossStray: { kind: 'claim', patience: 3, snap: { hp: 2, mental: 3 }, name: '伝説のクレーマー（通りすがり）', emoji: '😈', need: 12, left: { hp: 2, mental: 4 }, say: 'ついでに文句言っていくわね！' },
};
// 最終ボス：バイトレベルが上がると候補が増え、その日のボスはこの中からランダム
const FINAL_BOSSES = [
  { lv: 1,  ids: ['boss'],                   mid: 'bossMid',    name: '伝説のクレーマー',          emoji: '👹' },
  { lv: 10, ids: ['sennin'],                 mid: 'senninMid',  name: 'ポイントカード仙人',        emoji: '🧙' },
  { lv: 20, ids: ['henpin'],                 mid: 'henpinMid',  name: '返品の女王',                emoji: '👸' },
  { lv: 30, ids: ['dashA', 'dashB', 'dashC'], mid: 'dashMid',   name: '開店ダッシュ軍団',          emoji: '🚩' },
  { lv: 40, ids: ['fukumen'],                mid: 'fukumenMid', name: '謎の覆面調査員',            emoji: '🕵️' },
  { lv: 50, ids: ['kaette'],                 mid: 'kaetteMid',  name: '帰ってきた伝説のクレーマー', emoji: '👺' },
];
const BOSS_ABIL = {
  points:  '🎫 ほかの人が会計するたびイライラ+1・キレても少し残る',
  refund:  '↩️ カード3枚ごとに「返品」して手間+3',
  inspect: '📋 カードを使うたびお会計率-1%（怒らない）',
  escort:  '🕶️ 取り巻きを2人連れてくる',
};
const STRAY_BOSS = { lv: 20, chance: 0.07 };   // Lv20から、ふつうのステージにたまに通りすがりの伝説のクレーマーがまぎれる
const isBoss = (c) => c && CUSTOMERS[c.id].kind === 'boss';
const isGood = (c) => c && CUSTOMERS[c.id].kind === 'good';
const isClaim = (c) => c && CUSTOMERS[c.id].kind === 'claim';

// ----- 1シフトの流れ（8ステージ） -----
// rest: 休憩ステージ / pool: このステージに来やすいお客さん（数字が大きいほど来やすい）
const SHIFT = [
  { count: 4, pool: { obaachan: 3, gakusei: 2, kaishain: 4, shufu: 1, ojiisan: 1, komochi: 1, olbento: 1 } },
  { count: 5, pool: { obaachan: 2, gakusei: 2, kaishain: 4, shufu: 2, ojiisan: 2, kaiwasure: 1, komochi: 1, olbento: 1, sumaho: 1, fukuro: 1, chugaku: 1, pointwasure: 1 , daikazoku: 1 } },
  { count: 5, pool: { obaachan: 2, gakusei: 2, kaishain: 3, shufu: 2, ojiisan: 2, yopparai: 1, bbq: 1, kaiwasure: 1, komochi: 1, olbento: 1, sumaho: 1, fukuro: 1, chugaku: 1, pointwasure: 1, warikomi: 1, tenchouyobe: 1 , daikazoku: 1, botsu: 1, densen: 1, monowasure: 0.4, mugon: 0.4, kankou: 1 } },
  { rest: true },
  { count: 5, pool: { obaachan: 2, gakusei: 1, kaishain: 3, shufu: 2, ojiisan: 2, yopparai: 1, bbq: 1, kaiwasure: 1, komochi: 1, olbento: 1, sumaho: 1, fukuro: 1, chugaku: 1, pointwasure: 2, warikomi: 1, tenchouyobe: 1 , daikazoku: 1, botsu: 1, densen: 1, monowasure: 0.4, mugon: 0.4, kankou: 1 } },
  { count: 5, pool: { obaachan: 2, gakusei: 1, kaishain: 3, shufu: 2, ojiisan: 2, yopparai: 1, bbq: 1, kaiwasure: 1, komochi: 1, olbento: 1, sumaho: 1, fukuro: 1, chugaku: 1, pointwasure: 2, warikomi: 2, tenchouyobe: 2 , daikazoku: 1, botsu: 1, densen: 1, monowasure: 0.4, mugon: 0.4, kankou: 1 } },
  { count: 6, pool: { obaachan: 2, gakusei: 1, kaishain: 3, shufu: 2, ojiisan: 2, yopparai: 2, bbq: 1, komochi: 1, olbento: 1, sumaho: 1, fukuro: 1, chugaku: 1, pointwasure: 2, warikomi: 2, tenchouyobe: 2 , daikazoku: 1, botsu: 1, densen: 1, monowasure: 0.4, mugon: 0.4, kankou: 1 } },
  { count: 4, pool: { obaachan: 2, gakusei: 1, kaishain: 3, shufu: 1, pointwasure: 1 }, boss: 'boss' },
];
// Death 用：10ステージ（休憩は4ステージ目と7ステージ目、ボスは10ステージ目）
const SHIFT_DEATH = [SHIFT[0], SHIFT[1], SHIFT[2], { rest: true }, SHIFT[4], SHIFT[5], { rest: true }, SHIFT[5], SHIFT[6], SHIFT[7]];

// ----- 🔰 研修（チュートリアル）：3ステージ・ボスなし。並び・出てくるカードは固定 -----
// draws: 山札から出てくる順番（3枚ずつ選択肢になる）。need: お客さんごとの手間（並び順）
const TUT_REP = (arr, n) => Array.from({ length: n }, () => arr).flat();
const TUTORIAL = {
  char: 'hinata',
  reward: { coins: 3000, item: 'coffee' },   // 初回クリアだけ
  layout: [{ count: 2, pool: { kaishain: 1 } }, { count: 2, pool: { kaishain: 1 } }, { count: 2, pool: { kaishain: 1 } }],
  steps: [
    { stage: 0, title: '① カードは3枚から1枚えらぶ',
      text: '下に出ている3枚から1枚を使うと、使わなかった2枚は捨て札へ。山札から新しい3枚が出てくるよ。<b>「笑顔であいさつ」（接客3）</b>で会社員2人をお会計しよう。気に入らない3枚なら「🔄引き直し」（お客さん1人に1回・タダ）もOK',
      queue: ['kaishain', 'kaishain'], need: [4, 4], hp: 10, mental: 20,
      draws: TUT_REP(['egao', 'chotto', 'speed', 'chotto', 'egao', 'speed'], 6),
      check: (g, t) => t.flags.refill ? { ok: true, msg: '使わなかったカードは捨て札へ、新しい3枚が出てきたね。下の「山札・捨て札」の数も見てみて' } : { ok: true, msg: 'カードを使うたびに選択肢が入れかわるよ' } },
    { stage: 0, title: '② あまった接客は次の人へ（オーバーフロー）',
      text: '接客であまった分は、うしろのお客さんに流れるよ。手間3のおばあちゃんに<b>「元気100%」（接客7）</b>を使うと、のこり4が会社員へ。1枚で2人さばいてみよう',
      queue: ['obaachan', 'kaishain'], need: [3, 4], hp: 10, mental: 20,
      draws: TUT_REP(['genki', 'chotto', 'egao'], 10),
      check: (g, t) => t.flags.overflow ? { ok: true, msg: 'あまった分が次の人に流れた！大きい接客カードは、手間の少ない人に使うとムダがないよ' } : { ok: false, msg: '今回はあまりが出なかったみたい。「元気100%」を先頭のおばあちゃんに使うと流れるよ' } },
    { stage: 1, title: '③ イライラと「ふせぐ」',
      text: 'お客さんの「😤あと◯」は、キレるまでのカード枚数。クレーマー系（ポイントカード忘れた人）はカード1枚ごとに、ほかの人は2枚ごとにイライラする。キレると体力・メンタルが減るけど、<b>「ちょっと待ってくださいね」（✋ふせぐ）</b>を先に使っておけば1回なかったことにできるよ',
      queue: ['pointwasure', 'obaachan'], need: [13, 3], hp: 10, mental: 20,
      draws: TUT_REP(['egao', 'chotto', 'egao', 'egao', 'egao', 'chotto'], 6),
      check: (g, t) => t.blocked ? { ok: true, msg: `ふせぐで文句を${t.blocked}回止めた！キレそうな人がいるときは先に使っておこう` } : { ok: false, msg: 'ふせぐを使う前にキレられちゃった（または使わずに終わった）。↺でもう一回ためせるよ' } },
    { stage: 1, title: '④ メンタルが0でも「無理して」働ける',
      text: 'カード左上の数字はメンタル💗のコスト。<b>メンタルが足りないぶんは体力💪で払う</b>（カードに「💪-1」と出る）。いまはメンタル1。カードを2枚使って会社員をお会計してみよう。体力が0になる使い方はできないよ',
      queue: ['kaishain'], need: [6], hp: 10, mental: 1,
      draws: TUT_REP(['egao', 'egao', 'chotto'], 10),
      check: (g, t) => t.flags.hppay ? { ok: true, msg: '足りないメンタルを体力で払った！ステージ終了でメンタルは+5回復するけど、体力は休憩くらいでしか戻らないから使いすぎに注意' } : { ok: false, msg: '体力で払わずに終わったみたい' } },
    { stage: 2, title: '⑤ 困ったお客さんには「注意する」',
      text: () => { const ci = G.cautionInfo(); return `先頭がクレーマー系のときだけ<b>「🗣️注意する」</b>が出るよ。体力-${ci.hp}・メンタル-${ci.mental}で、ふだんは成功${Math.round(CAUTION.success * 100)}%（失敗するとすぐキレる。研修では必ず成功）。1ステージ1回。成功するとそのお客さんは帰って、並んでいる人のイライラ-1。手間20の「店長呼べ」おじさんに注意して、うしろの会社員をお会計しよう`; },
      queue: ['tenchouyobe', 'kaishain'], need: [20, 3], hp: 10, mental: 20,
      draws: TUT_REP(['egao', 'chotto', 'egao'], 10),
      check: (g, t) => t.cautioned ? { ok: true, msg: '注意して帰ってもらった！手間の多いクレーマーはこれで一気に片づくことも。ただし失敗するとキレられるから、体力に余裕があるときに' } : { ok: false, msg: '注意しないでさばききった！それもアリ。↺で「注意する」もためせるよ' } },
    { stage: 2, info: true, title: '⑥ 装備と持ち込み',
      text: '<b>🏠部屋</b>：キャラごとの「固有アイテム」（いつでも効く装備）を付けかえられる。家具を置くとステータスもアップ。<br><b>🎒カバン</b>：ガチャやごほうびで手に入れたアイテム。出勤するときに<b>1個だけ</b>持っていける（使ったら1個へる、使わなければカバンに戻る）。<br><b>今日の持込</b>：出勤のたびにランダムで1つもらえるおまけ（水筒・笛など）。<br>キャラを選ぶ画面の「固有」「カバン」のボタンからも、その場で選べるよ' },
    { stage: 2, skill: true, title: '🌟 おまけ：必殺を使ってみる',
      text: '画面左下の大きいカードが<b>必殺</b>（1ステージ1回）。海枝ちゃんの「看板娘スマイル」は、<b>このステージで使ったカードの枚数×2</b>だけ並んでいる全員に接客。カードを2枚使ってから押してみよう。必殺を使ってもステージは終わらないよ',
      queue: ['kaishain', 'kaishain', 'kaishain'], need: [4, 4, 4], hp: 10, mental: 20,
      draws: TUT_REP(['egao', 'chotto', 'egao'], 10),
      check: (g) => g.skillUsed ? { ok: true, msg: '必殺で全員にまとめて接客！カードを何枚か使ってから撃つと強いよ' } : { ok: false, msg: '必殺を使わずにさばききった！↺で必殺もためせるよ' } },
  ],
};

// ----- 🎚️ 難易度（出勤時に選ぶ。バイトLvは「選べる上限」だけを決める・まろ決定） -----
// ルールは変えず、数字と編成だけを変える
// need: 手間の倍率 / total: 1シフトの総人数（ボス込み） / claim: クレーマーの出やすさ / midClaim: 後半ステージに最低これだけクレーマー
// pat: ふつうのお客さんの我慢（キレるまで） [最小,最大] / claimPat: クレーマーの我慢を減らす量（1未満にはならない）
// snap: ふつうのお客さんがキレた時のダメージ [体力,メンタル]（クレーマー・ボスは Easy との差だけ重くなる）
// bossNeed: 最後のボスの手間 / phase2: ボスの二段階目 / mid: 下見ボスが来るステージ（0始まり） / stray: 通りすがりの伝説のクレーマー
// pay: 給料・経験値の倍率 / bossLv: 出てくる最終ボスの種類（FINAL_BOSSES の lv がこれ以下）
const DIFFS = [
  { id: 'easy',      name: 'Easy',       lv: 1,  need: 1.0, total: [35, 35], claim: 0.7,  midClaim: {},                       pat: [4, 5], claimPat: 0, snap: [1, 3], bossNeed: 30, mid: [],     stray: false, pay: 1.0, bossLv: 1 },
  { id: 'normal',    name: 'Normal',     lv: 5,  need: 1.1, total: [36, 37], claim: 0.78, midClaim: { 6: 1 },                 pat: [4, 4], claimPat: 0, snap: [1, 3], bossNeed: 32, mid: [],     stray: false, pay: 1.15, bossLv: 1 },
  { id: 'hard',      name: 'Hard',       lv: 10, need: 1.3, minNeed: 3, total: [38, 38], claim: 0.85, midClaim: { 5: 1, 6: 1 },           pat: [4, 4], claimPat: 0, snap: [1, 3], bossNeed: 35, mid: [],     stray: false, pay: 1.3, bossLv: 10 },
  { id: 'veryhard',  name: 'Very Hard',  lv: 20, need: 1.55, minNeed: 4, total: [42, 42], claim: 1.0,  midClaim: { 4: 1, 5: 1, 6: 2 },     pat: [3, 4], claimPat: 0, snap: [1, 4], bossNeed: 40, mid: [4],    stray: true,  pay: 1.6, bossLv: 20 },
  { id: 'superhard', name: 'Super Hard', lv: 30, need: 1.8, minNeed: 4, total: [46, 46], claim: 1.3,  midClaim: { 4: 1, 5: 1, 6: 2 },     pat: [3, 3], claimPat: 1, snap: [2, 4], bossNeed: 45, mid: [4],    stray: true,  pay: 2.0, bossLv: 30 },
  { id: 'dangerous', name: 'Dangerous',  lv: 40, need: 2.05, minNeed: 4, total: [50, 50], claim: 1.6,  midClaim: { 4: 1, 5: 2, 6: 2 },     pat: [2, 3], claimPat: 1, snap: [2, 5], bossNeed: 50, mid: [4],    stray: true,  pay: 2.5, bossLv: 40 },
  { id: 'death',     name: 'Death',      lv: 50, need: 2.0, total: [65, 70], claim: 2.0,  midClaim: { 4: 1, 5: 2, 7: 2, 8: 2 }, pat: [2, 2], claimPat: 1, snap: [3, 5], bossNeed: 60, mid: [4, 7], stray: true,  pay: 3.5, bossLv: 50, phase2: true, death: true },
];
const diffById = (id) => DIFFS.find(d => d.id === id) || DIFFS[0];

const MENTAL_REGEN = 5; // 毎ステージ終了時に回復するメンタル
const OFFER_SIZE = 3;   // 毎回出てくる選択肢（カード）の枚数

// ----- 休憩ステージ -----
// 入ると体力 baseHp 回復＋デッキ整理（任意）。そのあと行動を1つ選ぶ
const REST = {
  baseHp: 2,
  actions: {
    meal:  { icon: '🍙', name: '食事', desc: '体力+3・メンタル+5', hp: 3, mental: 5 },
    chat:  { icon: '💬', name: '雑談', desc: 'カードを1枚もらえる', card: true },
    phone: { icon: '📱', name: 'スマホ', desc: 'メンタル+12', mental: 12 },
  },
};

// ----- モード -----
const MODES = {
  single: { name: '単発シフト', days: 1, desc: '1日だけのシフト。気軽に1回遊ぶ' },
  week:   { name: '1週間シフト', days: 5, desc: '月〜金の5日連続。給料でカードを買ってデッキを育てる' },
};
const DAY_NAMES = ['月', '火', '水', '木', '金'];
// 日がたつほどお客さんの手間が増える（1日目=1.0）
// 1週間シフトは日が進むほどきつく（まろ決定：育ったデッキでもギリギリに）
const WEEK_HARD = {
  need: [1.0, 1.15, 1.3, 1.45, 1.6],   // 日ごとの手間の倍率
  claimPerDay: 0.15,                     // クレーマーの出やすさ +15%/日
  patMinusFrom: 2,                       // 3日目（水曜）から、ふつうのお客さんの我慢-1
  fridayBoss: 1.5,                       // 金曜の最後のボスの手間×1.5
  fridayMid: 4,                          // 金曜は5ステージ目に下見ボス
};
const DAY_NEED_SCALE = WEEK_HARD.need;
// キャラ経験値はバイト経験値の半分（まろ決定：1週間でキャラLv3〜4くらい）
const CHAR_XP_RATE = 0.5;
// お客さん全体の手間の倍率（3択ルールで何枚でも使えるので高め）
const NEED_SCALE = 1.0;

// ----- 本日の評価と給料 -----
const WAGE = {
  base: 3000,        // 基本給
  perServe: 100,     // お会計1人あたり
  perClaimer: 300,   // クレーマーをお会計できたら
  boss: 2000,        // 伝説のクレーマーをお会計できたら
  bossMid: 1000,     // 5ステージ目の伝説のクレーマー（下見）をお会計できたら
  rankBonus: { Z: 30000, S5: 15000, S4: 9000, SSS: 5000, SS: 3500, S: 2000, A: 1000, B: 500, C: 0, D: 0 },
};
// お会計率（%）でランクが決まる。伝説のクレーマーをさばくと1段階アップ、店長に任せると1段階ダウン
// SS・SSS はお会計率では決まらない。Sを取ったうえで条件を満たすと上がる（バイトレベルで解禁）
// 下から順にチェックして、条件を満たすかぎり上がっていく
const RANK_UP = [
  { rank: 'SS',  lv: 10, rate: 95,  hpRate: 0.5, desc: 'お会計率95%以上・体力が半分以上残っている' },
  { rank: 'SSS', lv: 25, rate: 100, hpRate: 0.8, boss: true, desc: 'お会計率100%・最後のボスを撃退・体力が8割以上残っている' },
  { rank: 'S4',  lv: 30, rate: 100, hpRate: 0.9, boss: true, noSkip: true, desc: 'SSSの条件＋体力9割以上・店長に1回も任せない（下見のボスも自分で対応）' },
  { rank: 'S5',  lv: 40, rate: 100, hpRate: 1, boss: true, noSkip: true, noDmg: true, desc: 'S4の条件＋体力を1回も減らさない（ノーダメージ）' },
  { rank: 'Z',   lv: 50, rate: 100, hpRate: 1, boss: true, noSkip: true, noDmg: true, noSnap: true, desc: 'S5の条件＋1回もキレられない' },
];
const RANKS = [
  { rank: 'Z', rate: 999, comment: '……これが、接客の到達点。' },
  { rank: 'S5', rate: 999, comment: '完ぺき。店長が泣いてる' },
  { rank: 'S4', rate: 999, comment: '伝説を超えた接客！' },
  { rank: 'SSS', rate: 999, comment: '接客無双！！ 伝説がまた1つ増えた' },
  { rank: 'SS', rate: 999, comment: '神接客！ お客さんから拍手が起きた！' },
  { rank: 'S', rate: 90, comment: '伝説の店員！店長も感動！' },
  { rank: 'A', rate: 80, comment: 'すばらしい接客でした' },
  { rank: 'B', rate: 65, comment: 'いい感じ！' },
  { rank: 'C', rate: 50, comment: 'まあまあかな' },
  { rank: 'D', rate: 0,  comment: '明日はがんばろう…' },
];

// ----- ショップ（1週間モードのシフトの間） -----
const SHOP = {
  count: 5,
  price: { common: 2000, rare: 4000 },
  removePrice: 1500,
  goods: 4,          // アイテムの並ぶ数
  goodsReroll: 300,  // アイテムの品ぞろえ入れかえ
};

// ----- バイトレベル（ブラウザに保存される） -----
// 経験値 = お会計人数 + ランクボーナス。上がるとカードが解放される
const LEVEL_XP = [0, 30, 80, 150, 250, 400, 600, 850, 1150, 1500, 1900, 2350, 2850, 3400, 4000];
// Lv16〜50：1レベルごとに 610, 620, 630…経験値ずつ増える
for (let lv = 16; lv <= 50; lv++) LEVEL_XP.push(LEVEL_XP[LEVEL_XP.length - 1] + 600 + 10 * (lv - 15));
// 今後加入する予定の店員（枠だけ表示）
const FUTURE_CHARS = [];
// バイトレベルが上がるほどお客さんが手ごわくなる（そのぶん給料も増える）
const MID_BOSS_LV = 10;    // このバイトレベルから伝説のクレーマーが1シフト2回来る
const MID_BOSS_TURN = 4;   // 休憩明け（5ステージ目）
const LV_DIFF = {
  need: 0.03,          // Lv10までは1レベルごとに手間+3%
  claimWeight: 0.1,    // Lv10までは1レベルごとにクレーマー系の出やすさ+10%
  softLv: 10,          // ここから先はゆるやかに上がる
  needLate: 0.01,      // Lv11〜50：1レベルごとに手間+1%
  claimLate: 0.03,     // Lv11〜50：1レベルごとにクレーマー+3%
  extraEvery: 5,       // Lv10までは5レベルごとに後半ステージ（5〜7）のお客さん+1
  extraLateEvery: 15,  // Lv11〜50は15レベルごとに+1（Lv25・Lv40）
  wage: 0.1,           // Lv15までは1レベルごとに給料+10%
  wageLate: 0.05,      // Lv16〜50は1レベルごとに+5%
  maxLv: 50,
};
// 深夜シフト：たまに来る。お客さんは少ないけどクセが強い人ばかり。乗り切ると給料・経験値が多め
const NIGHT = { chance: 0.15, countMinus: 1, weight: { good: 0.3, normal: 0.6, claim: 2 }, yopparai: 4, wage: 0.5, xp: 1.3 };
// 道中のきつさ（バイトLv5〜）：後半ステージに最低これだけクレーマー系が並ぶ。[ステージ番号(0始まり)]: 人数
// Lv4以下はなし。Lv5〜は6・7ステージ目に1人ずつ、Lv12〜は5ステージ目にも1人・7ステージ目は2人
function midClaimMin(lv, turnIdx) {
  if (lv < 5) return 0;
  const t = lv >= 12 ? { 4: 1, 5: 1, 6: 2 } : { 5: 1, 6: 1 };
  return t[turnIdx] || 0;
}
// バイトレベルごとの難しさ（手間の倍率・クレーマーの倍率・後半の追加人数・給料の倍率）
function lvDiff(lv) {
  const a = Math.min(lv, LV_DIFF.softLv) - 1;
  const b = Math.max(0, lv - LV_DIFF.softLv);
  return {
    need: 1 + LV_DIFF.need * a + LV_DIFF.needLate * b,
    claim: 1 + LV_DIFF.claimWeight * a + LV_DIFF.claimLate * b,
    extra: Math.floor(a / LV_DIFF.extraEvery) + Math.floor(b / LV_DIFF.extraLateEvery),
    wage: LV_DIFF.wage * (Math.min(lv, 15) - 1) + LV_DIFF.wageLate * Math.max(0, lv - 15),
  };
}
const RANK_XP = { Z: 120, S5: 80, S4: 60, SSS: 50, SS: 40, S: 30, A: 20, B: 10, C: 5, D: 0 };

// ----- トイレ休憩 -----
// プレイ中いつでも行ける。一度行ったら次は2ステージ後から
const TOILET = { mental: 3, cooldown: 2 };

// ----- アイテム（使い切り。持てるのは ITEM_SLOTS 個まで） -----
// ステージ報酬でたまにもらえる。1週間モードならショップでも買える
const ITEM_SLOTS = 3;
const ITEM_DROP_CHANCE = 0.3; // ステージ報酬でもらえる確率
const ITEMS = {
  // 1回きりのアイテムは「そのステージの流れが変わる」くらい強め（まろ決定）
  // hot: ピンチで「今これ使えるよ」と光る条件（game.js itemHot）
  coffee:  { name: '缶コーヒー',   icon: '☕', price: 800,  text: 'メンタル+12',             hot: 'mental', use: (g) => g.gainMental(12) },
  candy:   { name: 'のど飴',       icon: '🍬', price: 600,  text: 'ガード+6',                hot: 'snap', use: (g) => g.gainGuard(6) },
  drink:   { name: '栄養ドリンク', icon: '🧃', price: 1200, text: '体力+3',                  hot: 'hp', use: (g) => g.healHp(3) },
  coupon:  { name: '割引クーポン', icon: '🎟️', price: 1000, text: '先頭のお客さんに接客7（あまりは流れない）', hot: 'serve', use: (g) => g.serve(g.currentTarget(), 7, false) },
  memo:    { name: '接客メモ',     icon: '📝', price: 800,  text: '今の選択肢を引き直して、次の接客+3', hot: 'stuck', use: (g) => { g.rerollOffer(); g.player.nextBonus += 3; } },
  kairo:   { name: 'カイロ',       icon: '🔥', price: 1000, text: 'お客さんの文句を2回ふせぐ', hot: 'snap', use: (g) => g.addShield(2) },
  ryokucha: { name: '緑茶',         icon: '🍵', price: 900,  lv: 2, text: 'メンタル+6・ガード+3',  hot: 'mental', use: (g) => { g.gainMental(6); g.gainGuard(3); } },
  smile0:  { name: 'スマイル0円',   icon: '😊', price: 700,  lv: 3, text: '並んでいる全員のイライラ-2（クレーマーは-1）', hot: 'irr', use: (g) => { g.waiting().forEach(c => { const d = isClaim(c) ? 1 : 2; if ((c.irr || 0) > 0) popText(`cust-${c.key}`, `😌イライラ-${d}`, 'guard'); c.irr = Math.max(0, (c.irr || 0) - d); }); g.addLog('😊 スマイル0円：みんなのイライラが下がった'); } },
  kago:    { name: '追加のカゴ',   icon: '🧺', price: 1200, lv: 5, text: '前から3人に接客5',      hot: 'crowd', use: (g) => g.front(3).forEach(c => g.serve(c, 5, false)) },
  gum:     { name: 'ミントガム',   icon: '🍃', price: 900,  lv: 6, text: '次の接客カード1回だけ\n接客が2倍（必殺は対象外）', hot: 'serve', use: (g) => { g.gumNext = (g.gumNext || 0) + 1; } },
  honey:   { name: 'はちみつレモン', icon: '🍋', price: 1000, lv: 2, text: '次の「注意する」がタダ（体力・メンタル0）。持っているだけで自動で使われる', use: (g) => { g.player.powers.honey = 1; } },
  gunte:   { name: '軍手',         icon: '🧤', price: 2000, lv: 4, text: 'このシフト中ずっと、毎ステージ最初のカードのコスト-1', hot: 'early', use: (g) => { g.player.powers.gunte = 1; } },
  yusen:   { name: '有線放送',     icon: '📻', price: 1800, lv: 7, text: 'このシフト中ずっと、カード4枚ごとに全員のイライラ-1', hot: 'early', use: (g) => { g.player.powers.yusen = 1; } },
  shifthyo: { name: 'シフト表',    icon: '📋', price: 1500, lv: 9, text: '今日の休憩で、行動を2つ選べる（休憩前に使う）', hot: 'prerest', use: (g) => { g.restBonus = 1; } },
  // バイトレベルで増えるアイテム
  onigiri: { name: 'おにぎり',     icon: '🍙', price: 1500, lv: 10, text: '体力+3・メンタル+6',      hot: 'hpmental', use: (g) => { g.healHp(3); g.gainMental(6); } },
  hiepita: { name: '冷えピタ',     icon: '🧊', price: 1500, lv: 20, text: '並んでいる全員のイライラ0・ガード+3', hot: 'irr', use: (g) => { g.calmAll(); g.gainGuard(3); } },
  point5:  { name: 'ポイント5倍券', icon: '🎫', price: 2500, lv: 38, text: '並んでいる全員に接客2・イライラ-2',    hot: 'crowd', use: (g) => { g.waiting().forEach(c => { c.irr = Math.max(0, (c.irr || 0) - 2); }); g.waiting().forEach(c => g.serve(c, 2, false)); } },
  // ----- ガチャ限定（シフト中のドロップ・ショップには出ない） -----
  sandwich: { name: 'ミックスサンド', icon: '🥪', gacha: true, text: '体力+2・メンタル+10', hot: 'hpmental', use: (g) => { g.healHp(2); g.gainMental(10); } },
  bell:    { name: '応援ベル',     icon: '🔔', gacha: true, text: '次に使うカードの効果が2回発動する（コストは1回分）', hot: 'serve', use: (g) => { g.doubleNext = (g.doubleNext || 0) + 1; } },
  goldcard: { name: '店長の金のカード', icon: '💳', gacha: true, text: '並んでいる全員をすぐお会計（ボスには接客30）', hot: 'crowd', use: (g) => g.waiting().forEach(c => { if (!c.done) g.serve(c, CUSTOMERS[c.id].kind === 'boss' ? 30 : c.rest, false); }) },
  sutadon: { name: '伝説のスタミナ丼', icon: '🍲', gacha: true, text: 'このシフト中、体力とメンタルの上限+3。そのうえ全回復', hot: 'hpmental', use: (g) => { const p = g.player; p.maxHp += 3; p.maxMental += 3; g.healHp(p.maxHp - p.hp); g.gainMental(p.maxMental - p.mental); } },
  kyugyo:  { name: '臨時休業の札', icon: '🪧', gacha: true, text: '全員のイライラ0・ガード+5。このステージはもうイライラがたまらない', hot: 'irr', use: (g) => { g.calmAll(); g.gainGuard(5); g.player.powers.calmTurn = g.turnIdx + 1; } },
  manual:  { name: '神対応マニュアル', icon: '📖', gacha: true, text: 'このステージ、接客が3倍', hot: 'serve', use: (g) => g.multTurn(3) },
  tenshi:  { name: '守護天使の羽', icon: '🪽', gacha: true, text: 'このシフト中、体力が0になったら1回だけ体力・メンタル全回復で復活', hot: 'hp', use: (g) => { g.player.powers.angel = 1; } },
  // ----- 🌈 LR（Deathクリアのごほうびだけ。ファンタジーの伝説アイテム） -----
  kagerej: { name: '影レジの水晶', icon: '🔮', gacha: true, lr: true, text: 'お客さん3人をさばき終えるまで、接客カードの効果が先頭2人の両方に入る（2人目も同じ数字）', hot: 'crowd', use: (g) => { g.player.powers.shadow = 3; g.addLog('🔮 影レジの水晶：影の店員がとなりのレジに立った！'); } },
  fushicho: { name: '不死鳥のエプロン', icon: '🔥', gacha: true, lr: true, auto: true, text: '自動で発動。体力が0になった瞬間に1回だけ、体力を最大の半分で復活＋全員のイライラ0（発動しなかったらカバンに戻る）', use: () => {} },
  tokitome: { name: '時止めの呼び鈴', icon: '🛎️', gacha: true, lr: true, text: '使ったステージが終わるまで、カードを何枚使っても全員のイライラが一切たまらない（ボスにも効く）', hot: 'irr', use: (g) => { g.player.powers.calmTurn = g.turnIdx + 1; g.addLog('🛎️ 時が止まった…このステージはイライラがたまらない'); } },
  ougon:   { name: '黄金のレシート', icon: '🧾', gacha: true, lr: true, text: 'お客さんを1人選んで、手間に関係なくすぐお会計（最後のボスには使えない・下見のボスにはOK）', hot: 'crowd', use: (g) => { g.pickMode = 'receipt'; g.reorderPick = true; } },
  sekaiju: { name: '世界樹のまかない', icon: '🌳', gacha: true, lr: true, text: '体力・メンタル全回復＋全員のイライラ0', hot: 'hpmental', use: (g) => { const p = g.player; g.healHp(p.maxHp - p.hp); g.gainMental(p.maxMental - p.mental); g.calmAll(); } },
  bento:   { name: '幻の高級弁当', icon: '🍱', price: 4000, lv: 48, text: '体力・メンタル全回復',     hot: 'hpmental', use: (g) => { const p = g.player; g.healHp(p.maxHp - p.hp); g.gainMental(p.maxMental - p.mental); } },
};
// 今のバイトレベルで出るアイテム
const itemPool = (lv) => Object.keys(ITEMS).filter(k => !ITEMS[k].gacha && (ITEMS[k].lv || 1) <= lv);
// ----- ガチャとカバン（全キャラ共通の在庫。シフト開始時に1個持っていける。使うと在庫-1） -----
const GACHA = {
  price: 10000,
  rates: { SSR: 0.03, SR: 0.27, R: 0.70 },
  pity: 100,                                  // 100回でSSR確定（SSRが出たらリセット）
  cap: { R: 50, SR: 30, SSR: 10 },             // レア度ごとの在庫上限
  sell: { R: 5000, SR: 8000, SSR: 20000 },     // 売値（レア度で固定）
  pool: {
    R: ['coffee', 'candy', 'drink', 'coupon', 'memo', 'kairo', 'ryokucha', 'smile0', 'honey', 'gum'],
    SR: ['kago', 'gunte', 'yusen', 'shifthyo', 'onigiri', 'hiepita', 'point5', 'bento', 'sandwich', 'bell'],
    SSR: ['goldcard', 'sutadon', 'kyugyo', 'manual', 'tenshi'],
    LR: ['kagerej', 'fushicho', 'tokitome', 'ougon', 'sekaiju'],   // ガチャからは出ない（Deathクリアの3択だけ）
  },
};
GACHA.cap.LR = Infinity;   // LRは上限なし・売れない
const RARITIES = ['LR', 'SSR', 'SR', 'R'];
const GACHA_RARITIES = ['SSR', 'SR', 'R'];
const itemRarity = (id) => RARITIES.find(r => GACHA.pool[r].includes(id)) || 'R';
// 使い切りアイテムを持てる数（Lv20で4つ、Lv35で5つ）
const itemSlots = (lv) => ITEM_SLOTS + (lv >= 20 ? 1 : 0) + (lv >= 35 ? 1 : 0);
// バイトレベルのごほうび（カード以外）
const PERK_LV = { bringChoice: 25, redraw2: 30, caution: 45, legend: 50 };
const LV_PERKS = {
  2: ['🏪 お店に「みんなの小物」が増えた（📅🩴）'],
  3: ['🏪 お店に「みんなの小物」が増えた（🛎️）'],
  4: ['🏪 お店に「みんなの小物」が増えた（🟫）'],
  6: ['🏪 お店に「みんなの小物」が増えた（🕯️）'],
  7: ['🗣️ 新しい店員「近川さん」が加入！'],
  8: ['🏪 お店に「みんなの小物」が増えた（🧊）'],
  10: ['🏅 評価「SS」が解禁（Sの上）', '🛒 お店に新しいアイテム「🍙おにぎり」', '🎚️ 難易度「Hard」が選べるように（🧙ポイントカード仙人が出る）'],
  18: ['🏠 部屋の家具・第2弾がお店に並んだ'],
  20: ['💗 ステージ終了時のメンタル回復+1', '🛌 休憩の体力回復+2', '🎒 持ち物を4つまで持てるように', '🛒 お店に新しいアイテム「🧊冷えピタ」', '🎚️ 難易度「Very Hard」が選べるように（👸返品の女王・下見ボス・😈通りすがりが出る）'],
  25: ['🏅 評価「SSS」が解禁（SSの上）', '🎁 持ち込みアイテムを2つから選べるように'],
  26: ['🏠 部屋の家具・第2弾（その2）がお店に並んだ'],
  30: ['🏅 評価「S4」が解禁', '🔄 引き直しがお客さん1人につき2回に', '🎚️ 難易度「Super Hard」が選べるように（🚩開店ダッシュ軍団が出る）'],
  35: ['💗 ステージ終了時のメンタル回復がさらに+1', '🎒 持ち物を5つまで持てるように'],
  36: ['🏠 部屋の家具・第2弾（その3）がお店に並んだ'],
  38: ['🛒 お店に新しいアイテム「🎫ポイント5倍券」'],
  40: ['🏅 評価「S5」が解禁', '🎚️ 難易度「Dangerous」が選べるように（🕵️謎の覆面調査員が出る）'],
  45: ['⚠️ 「注意する」の成功率+15%'],
  48: ['🛒 お店に新しいアイテム「🍱幻の高級弁当」'],
  50: ['🏅 最上位の評価「Z」が解禁', '👑 称号「伝説のレジ係」をゲット！', '🎚️ 難易度「Death」が選べるように（👺帰ってきた伝説のクレーマー・10ステージ・クリアでLRアイテム）'],
};

// ----- 接客イベント -----
// ステージのはじめに、たまに固有のお客さんが来て選択肢が出る
const EVENT_CHANCE = 0.35;      // 1ステージで起きる確率（1ステージ目とボスのステージは起きない）
const EVENT_MAX_PER_SHIFT = 2;  // 1シフトで起きる最大回数
const EVENTS = {
  // 最終ステージに伝説のクレーマーが来たときの2択（ランダムでは起きない）
  bossChoice: {
    bossOnly: true,
    emoji: '👹', name: '伝説のクレーマー来店！', text: '「ちょっと！この店の責任者はどこ！？」…どうする？',
    choices: [
      { label: '自分で対応する', desc: '手ごわいけど、さばけたら評価1段階アップ＋給料ボーナス＋レアカード1枚！',
        run: (g) => { g.stats.bossFight = true; } },
      { label: '店長に任せる', desc: '戦わない。そのかわり本日の評価が1段階ダウン',
        run: (g) => g.handOffBoss() },
    ],
  },
  maigo: {
    emoji: '🧒', name: '迷子の子ども', text: '「ママがいないの…」レジの前で子どもが泣いている。',
    choices: [
      { label: '一緒にママを探す', desc: 'メンタル-3。見つかったらお礼にアイテムをもらえる', givesItem: true,
        run: (g) => { g.loseMental(3); g.giveRandomItem(); } },
      { label: '店内放送をかける', desc: '放送のあいだ列が止まる（並んでいる全員の手間+1）',
        run: (g) => g.waiting().forEach(c => { c.need++; c.rest++; g.fxNote(c, '📢放送待ち 手間+1', `店内放送で列が止まった（手間+1 → ${c.rest}/${c.need}）`); }) },
    ],
  },
  fugou: {
    emoji: '🎩', name: '謎の大富豪', text: '「ここからここまで、全部いただこう」カートが3台…！',
    choices: [
      { label: 'がんばってレジを打つ', desc: '大富豪が列に並ぶ。お会計できたら給料+2,000円',
        run: (g) => g.addCustomer('fugou') },
      { label: '隣のレジへご案内', desc: '何も起きない', run: () => {} },
    ],
  },
  shishoku: {
    emoji: '👵', name: '試食販売のおばちゃん', text: '「あんた疲れた顔してるねぇ、これ食べな」',
    choices: [
      { label: 'ありがたくもらう', desc: '体力+2', run: (g) => g.healHp(2) },
      { label: '仕事中なので遠慮する', desc: 'えらい！メンタル+4', run: (g) => g.gainMental(4) },
    ],
  },
  geinoujin: {
    emoji: '🕶️', name: 'お忍びの芸能人', text: 'サングラスの人…もしかして、あの有名人！？',
    choices: [
      { label: 'こっそりサインをもらう', desc: 'メンタル全回復。でも騒ぎになってお客さんが1人増える',
        run: (g) => { g.gainMental(g.player.maxMental); g.addCustomer(weighted(curShift()[g.turnIdx].pool)); } },
      { label: '気づかないふりで接客', desc: 'プロ意識！このステージ、カードの接客+1',
        run: (g) => { g.turnBonus += 1; } },
    ],
  },
  rejikoshou: {
    emoji: '🧾', name: 'レジ故障', text: 'ピーーー…レジの調子がおかしい！',
    choices: [
      { label: 'その場で直す', desc: '体力-1。レジは元どおり', run: (g) => g.takeHit({ hp: 1 }) },
      { label: 'だましだまし使う', desc: 'このステージ、カードのコスト+1', run: (g) => { g.turnCostUp = 1; } },
    ],
  },
  timesale: {
    emoji: '⏰', name: 'タイムセール開始！', text: '「ただいまよりタイムセールでーす！」お客さんが押し寄せてくる！',
    choices: [
      { label: '受けて立つ', desc: 'お客さん+2。このステージ全員お会計できたら給料+2,000円',
        run: (g) => { for (let i = 0; i < 2; i++) g.addCustomer(weighted(curShift()[g.turnIdx].pool)); g.challenge = { money: 2000, fail: 0, label: '⏰タイムセール中', ok: 'タイムセールを乗り切った！', ng: 'タイムセール、さばききれなかった…' }; } },
      { label: '隣のレジに応援を頼む', desc: 'お客さん+1だけ。ボーナスはなし', run: (g) => g.addCustomer(weighted(curShift()[g.turnIdx].pool)) },
    ],
  },
  makanai: {
    emoji: '🍛', name: '先輩のまかない', text: '「休憩中に食べな〜」先輩がまかないを作ってくれた。',
    choices: [
      { label: 'いただきます！', desc: 'メンタル全回復', run: (g) => g.gainMental(g.player.maxMental) },
      { label: 'コツを教えてもらう', desc: 'レアカードを1枚もらう（デッキに入る）', run: (g) => g.giveRandomRare() },
    ],
  },
  saifu: {
    emoji: '👛', name: '落とし物の財布', text: 'レジの前に財布が落ちている…',
    choices: [
      { label: 'サービスカウンターに届ける', desc: '店長に褒められる。お会計率+5%', run: (g) => { g.stats.ratePenalty = (g.stats.ratePenalty || 0) - 5; } },
      { label: '交番まで走って届ける', desc: '体力-1。持ち主からお礼で給料+1,500円', run: (g) => { g.takeHit({ hp: 1 }); g.stats.bonus += 1500; } },
    ],
  },
  teiden: {
    emoji: '🔦', name: '停電', text: 'バチン！店内が真っ暗に…！',
    choices: [
      { label: '手さぐりで接客', desc: 'このステージ、列のお客さんのタイプが全部見えない', run: (g) => { g.blackout = true; } },
      { label: '非常用レジを使う', desc: 'お客さんは見えるけど、このステージのカードのコスト+1', run: (g) => { g.turnCostUp = 1; } },
    ],
  },
  kigen: {
    emoji: '😊', name: '店長の機嫌がいい日', text: '「今日は気分がいいなぁ！みんな頑張ってるねぇ」',
    choices: [
      { label: '張り切って見せる', desc: 'このシフトの給料+20%。そのかわり評価きびしめ（お会計率-10%）', run: (g) => { g.stats.wageUp = 0.2; g.stats.ratePenalty = (g.stats.ratePenalty || 0) + 10; } },
      { label: 'いつも通りやる', desc: 'メンタル+3', run: (g) => g.gainMental(3) },
    ],
  },
  tenchou: {
    emoji: '👔', name: '店長の抜き打ちチェック', text: '「今日の接客、ちょっと見させてもらうよ」',
    choices: [
      { label: 'いいところを見せる', desc: 'このステージ全員お会計できたら給料+1,500円。できなかったらメンタル-4',
        run: (g) => { g.challenge = { money: 1500, fail: 4 }; } },
      { label: 'いつも通りやる', desc: '落ち着いていこう。ガード+2', run: (g) => g.gainGuard(2) },
    ],
  },
};

// ----- 注意する -----
// 非常識なお客さん（クレーマー）が列の先頭にいるとき、体力とメンタルを払って注意して帰ってもらう。1ステージ1回
// 会計ではないので給料は増えない（お会計率の計算からは外す）
const CAUTION = {
  hp: 1, mental: 2,          // まろ決定：メンタル3→2
  success: 0.7,           // 成功する確率。失敗するとその人がすぐキレる
  // 成功すると並んでいる全員のイライラ-1。さらに thanks の確率で次の人がお礼（メンタル+thanksMental）
  thanks: 0.35, thanksMental: 3,
  // キャラごとの違い
  chars: {
    oomoto:  { costRate: 0.5 },                  // ベテランなのでコスト半分
    iwataya: { success: 1.0, ratePenalty: 3 },   // 言い方がきついので必ず成功、でもお会計率が3%下がる
  },
};

// ----- 持ち込みアイテム（シフト開始時にランダムで1つ。そのシフトの間ずっと効く） -----
const BRING = {
  suitou:   { icon: '🥤', name: '水筒',           desc: '休憩ステージの体力回復+2' },
  fue:      { icon: '📯', name: '笛',             desc: '1シフト1回、並んでいる全員のイライラを0にする（ボタンで使う）' },
  cream:    { icon: '🧴', name: 'ハンドクリーム', desc: 'メンタルの上限+5（満タンでスタート）' },
  omamori:  { icon: '🧿', name: 'お守り',         desc: '体力が0になるとき、1回だけ1で踏みとどまる' },
  memo2:    { icon: '📒', name: 'メモ帳',         desc: '列の2人目のお客さんのタイプも見える' },
  // お店で買って解禁（バイトレベルで並ぶ）
  neckwarmer: { icon: '🧣', name: 'ネックウォーマー', desc: '深夜シフトなら体力の上限+2（満タンでスタート）' },
  playlist:   { icon: '🎶', name: '好きなプレイリスト', desc: '毎ステージ最初の1枚では、イライラがたまらない' },
  oshiphoto:  { icon: '🖼️', name: '推しの写真',     desc: '体力が3以下になったとき、1回だけメンタル全回復' },
  watch:      { icon: '⌚', name: 'スマートウォッチ', desc: '列の2人目と3人目のタイプも見える' },
  hahaonigiri: { icon: '🍙', name: '母のおにぎり',   desc: '休憩ステージで体力が全回復' },
  sneaker:    { icon: '👟', name: 'いいスニーカー',   desc: '引き直しがお客さん1人につき+1回' },
  kenshu:     { icon: '🔰', name: '研修バッジ',       desc: '最後のボスのステージ、ガード+5で始まる' },
  densetsu:   { icon: '🦺', name: '伝説のエプロン',   desc: 'すべての接客カードの接客+1' },
};
const BRING_SUITOU_HP = 2;
const BRING_CREAM_MENTAL = 5;

// イライラはカードを何枚使うごとにたまるか
const IRR_EVERY = 2;

// ----- 店員の部屋の家具（タイトルの「お店」で買う。買うとそのキャラがずっと強くなる） -----
// fx: maxHp / maxMental / skillCost / firstPlus / restHp / cautionPlus / regen / redraw / toiletCd
// pos: 部屋の絵の中の置き場所（%）
const FURNITURE = {
  hinata: {
    wall: '#ffe1ec', floor: '#f6cfa0',
    items: {
      h_chair:  { icon: '🪑', name: 'ゲーミングチェア', desc: 'メンタル最大+2', fx: { maxMental: 2 }, price: 3000, pos: [18, 58] },
      h_plush:  { icon: '🧸', name: 'おっきいぬいぐるみ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 3500, pos: [78, 62] },
      h_mirror: { icon: '🪞', name: '姿見', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 5000, pos: [50, 40] },
      h_poster: { icon: '🖼️', name: '推しのポスター', desc: 'スキルカードのコスト-1', fx: { skillCost: 1 }, price: 6000, pos: [30, 18] },
      f2_hinata_1: { icon: '🌟', name: '推しのアクスタ', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_hinata_2: { icon: '🛋️', name: 'ふわふわソファ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_hinata_3: { icon: '🎤', name: 'カラオケマイク', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  oomoto: {
    wall: '#efe6d2', floor: '#c9a77c',
    items: {
      o_nuka:    { icon: '🏺', name: 'ぬか床', desc: '休憩の体力回復+1', fx: { restHp: 1 }, price: 2500, pos: [80, 64] },
      o_glasses: { icon: '👓', name: '老眼鏡', desc: '「注意する」の成功率+20%', fx: { cautionPlus: 0.2 }, price: 3000, pos: [52, 44] },
      o_massage: { icon: '💺', name: 'マッサージチェア', desc: '体力最大+1', fx: { maxHp: 1 }, price: 3500, pos: [20, 58] },
      o_kyusu:   { icon: '🍵', name: '急須セット', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 5000, pos: [66, 30] },
      f2_oomoto_1: { icon: '🧶', name: '編み物セット', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_oomoto_2: { icon: '📺', name: '大きなテレビ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_oomoto_3: { icon: '♨️', name: '温泉の素コレクション', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  iwataya: {
    wall: '#dfe7f2', floor: '#a9b4c2',
    items: {
      i_game:   { icon: '🎮', name: 'ゲーム機', desc: 'メンタル最大+2', fx: { maxMental: 2 }, price: 3000, pos: [50, 62] },
      i_bike:   { icon: '🚲', name: '自転車', desc: 'トイレの待ち時間-1ステージ', fx: { toiletCd: 1 }, price: 3500, pos: [82, 56] },
      i_dumb:   { icon: '🏋️', name: '筋トレ器具', desc: '体力最大+2', fx: { maxHp: 2 }, price: 4500, pos: [18, 60] },
      i_phones: { icon: '🎧', name: 'いいヘッドホン', desc: '引き直しがお客さん1人につき+1回', fx: { redraw: 1 }, price: 5000, pos: [38, 26] },
      f2_iwataya_1: { icon: '🛹', name: 'スケボー', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_iwataya_2: { icon: '📚', name: 'マンガ全巻セット', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_iwataya_3: { icon: '💻', name: '自作パソコン', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  ishimachi: {
    wall: '#fff3d6', floor: '#d9c2a0',
    items: {
      s_plant:  { icon: '🪴', name: '観葉植物', desc: 'メンタル最大+2', fx: { maxMental: 2 }, price: 3000, pos: [16, 56] },
      s_futon:  { icon: '🛌', name: 'ふかふか布団', desc: '体力最大+1', fx: { maxHp: 1 }, price: 3500, pos: [78, 64] },
      s_manual: { icon: '📚', name: 'レジのマニュアル本', desc: 'ドジの確率-5%', fx: { dojiDown: 0.05 }, price: 4500, pos: [52, 40] },
      s_kusu:   { icon: '🪅', name: 'くす玉', desc: '大成功の確率+5%', fx: { crit: 0.05 }, price: 6000, pos: [34, 18] },
      f2_ishimachi_1: { icon: '🧸', name: 'でっかいぬいぐるみ', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_ishimachi_2: { icon: '🗓️', name: '予定びっしり手帳', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_ishimachi_3: { icon: '🏆', name: '皆勤賞のトロフィー', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  yokoyama: {
    wall: '#2b2d3a', floor: '#5a4a3a',
    items: {
      yk_register: { icon: '🧮', name: '初代のレジスター', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 25000, pos: [34, 20] },
      yk_gym:      { icon: '🏋️', name: '指のトレーニング器具', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 25000, pos: [18, 60] },
      yk_kakejiku: { icon: '📜', name: '「一打入魂」の掛け軸', desc: 'スキルカードのコスト-1', fx: { skillCost: 1 }, price: 30000, pos: [66, 24] },
      yk_trophy:   { icon: '🏆', name: '全国レジ打ち大会の優勝杯', desc: '体力最大+1', fx: { maxHp: 1 }, price: 30000, pos: [82, 60] },
      f2_yokoyama_1: { icon: '🕯️', name: '集中のアロマ', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_yokoyama_2: { icon: '🛏️', name: '最高級ベッド', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_yokoyama_3: { icon: '🎞️', name: '伝説の名場面の写真', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  inari: {
    wall: '#fde8ef', floor: '#c9a27e',
    items: {
      in_shift:  { icon: '📋', name: '手書きのシフト表', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 15000, pos: [34, 20] },
      in_massage:{ icon: '🦶', name: '足つぼマット', desc: '体力最大+1', fx: { maxHp: 1 }, price: 15000, pos: [18, 60] },
      in_candy:  { icon: '🍭', name: 'みんなへの飴ちゃん袋', desc: '休憩の体力回復+1', fx: { restHp: 1 }, price: 16000, pos: [82, 60] },
      in_photo:  { icon: '🖼️', name: 'パート仲間の集合写真', desc: 'スキルカードのコスト-1', fx: { skillCost: 1 }, price: 18000, pos: [66, 24] },
      f2_inari_1: { icon: '🌺', name: 'ハイビスカスの鉢', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_inari_2: { icon: '🛋️', name: '花柄のソファ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_inari_3: { icon: '🎖️', name: '永年勤続の記念品', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  shimokuni: {
    wall: '#eef0f2', floor: '#8c8f96',
    items: {
      sk_desk:  { icon: '🗄️', name: 'きれいに整った机', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 12000, pos: [18, 58] },
      sk_wine:  { icon: '🍷', name: 'ワインセラー', desc: '体力最大+1', fx: { maxHp: 1 }, price: 12000, pos: [82, 60] },
      sk_book:  { icon: '📘', name: '経営の本', desc: 'スキルカードのコスト-1', fx: { skillCost: 1 }, price: 14000, pos: [34, 20] },
      sk_clock: { icon: '⏱️', name: '正確な置き時計', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 14000, pos: [66, 24] },
      f2_shimokuni_1: { icon: '🪴', name: 'モダンな観葉植物', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_shimokuni_2: { icon: '🛋️', name: '革のソファ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_shimokuni_3: { icon: '🏆', name: '優秀店舗の表彰状', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  tahara: {
    wall: '#e6ecf5', floor: '#9fa9b8',
    items: {
      t_bag:   { icon: '🎒', name: '遠征用リュック', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [18, 58] },
      t_map:   { icon: '🗺️', name: '各店舗の地図', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 8000, pos: [34, 20] },
      t_names: { icon: '📛', name: '歴代の名札コレクション', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 10000, pos: [66, 24] },
      t_bike:  { icon: '🛵', name: '通勤用の原付', desc: '休憩の体力回復+1', fx: { restHp: 1 }, price: 10000, pos: [82, 60] },
      f2_tahara_1: { icon: '☕', name: 'コーヒーメーカー', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_tahara_2: { icon: '🛏️', name: 'いいマットレス', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_tahara_3: { icon: '🏅', name: '全店舗制覇の記念盾', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  yokohama: {
    wall: '#efe6d2', floor: '#a88b63',
    items: {
      y_bonsai:  { icon: '🪴', name: '自慢の盆栽', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [20, 54] },
      y_kotatsu: { icon: '🍵', name: 'こたつと湯のみ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 6000, pos: [62, 66] },
      y_radio:   { icon: '📻', name: '古いラジオ', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 7000, pos: [80, 40] },
      y_shogi:   { icon: '♟️', name: '将棋盤', desc: 'スキルカードのコスト-1', fx: { skillCost: 1 }, price: 8000, pos: [40, 22] },
      f2_yokohama_1: { icon: '🎣', name: '釣り竿', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_yokohama_2: { icon: '📷', name: '古いカメラ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_yokohama_3: { icon: '🏯', name: 'お城のプラモデル', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  chikagawa: {
    wall: '#f6e6ef', floor: '#b89a7e',
    items: {
      c_phone:  { icon: '☎️', name: '黒電話', desc: 'メンタル最大+2', fx: { maxMental: 2 }, price: 3500, pos: [80, 30] },
      c_sofa:   { icon: '🛋️', name: 'ふかふかソファ', desc: '体力最大+1', fx: { maxHp: 1 }, price: 4000, pos: [30, 66] },
      c_teaset: { icon: '🫖', name: 'お茶会セット', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 5000, pos: [62, 64] },
      c_board:  { icon: '📌', name: '町内会の掲示板', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 6500, pos: [22, 22] },
      f2_chikagawa_1: { icon: '🧶', name: '編みかけのマフラー', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_chikagawa_2: { icon: '🌸', name: '生け花', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_chikagawa_3: { icon: '📸', name: 'ご近所旅行の写真', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
  kana: {
    wall: '#e3f0e6', floor: '#bba58a',
    items: {
      k_map:  { icon: '🗾', name: '日本地図のポスター', desc: 'メンタル最大+2', fx: { maxMental: 2 }, price: 4000, pos: [30, 20] },
      k_rice: { icon: '🍚', name: '炊飯器', desc: '体力最大+1', fx: { maxHp: 1 }, price: 4000, pos: [80, 60] },
      k_tv:   { icon: '📺', name: '日本のドラマ録画', desc: '覚えられるボーナスの上限+1', fx: { learnMax: 1 }, price: 5500, pos: [18, 56] },
      k_koi:  { icon: '🎏', name: 'こいのぼり', desc: '毎ステージ最初の接客カード+1', fx: { firstPlus: 1 }, price: 7000, pos: [62, 22] },
      f2_kana_1: { icon: '🍜', name: 'カップ麺コレクション', desc: 'メンタル最大+3', fx: { maxMental: 3 }, price: 6000, pos: [74, 84] },
      f2_kana_2: { icon: '🗻', name: '富士山の写真', desc: '体力最大+1', fx: { maxHp: 1 }, price: 8000, pos: [90, 22] },
      f2_kana_3: { icon: '🎓', name: '日本語検定の合格証', desc: 'ステージ終了時のメンタル回復+1', fx: { regen: 1 }, price: 10000, pos: [8, 28] },
    },
  },
};
// 持ち込みアイテムのうち、最初から使えるもの。残りはお店で解禁
const BRING_START = ['suitou', 'cream', 'memo2'];
const BRING_PRICE = { fue: 4000, omamori: 6000, neckwarmer: 3000, playlist: 4000, oshiphoto: 6000, watch: 6000, hahaonigiri: 8000, sneaker: 8000, kenshu: 10000, densetsu: 15000 };

// ----- 店員アイテムの付け替え候補（お店で買って、部屋で付け替える） -----
const CHARM_ALT = {
  hinata: [
    { id: 'shushu', icon: '🎀', name: 'お気に入りのシュシュ', desc: '毎ステージ開始時にガード+1', price: 4000, lv: 3 },
    { id: 'lip',    icon: '💄', name: '色つきリップ', desc: 'いいお客さんからのメンタル回復+2', price: 5000, lv: 5 },
  ],
  oomoto: [
    { id: 'ame',     icon: '🍬', name: '飴ちゃん', desc: 'クレーマーをお会計するとメンタル+3', price: 4000, lv: 5 },
    { id: 'kakeibo', icon: '📔', name: '家計簿', desc: 'シフトの給料+15%', price: 5000, lv: 6 },
  ],
  ishimachi: [
    { id: 'clover', icon: '🍀', name: '四つ葉のクローバー', desc: '大成功の確率+10%', price: 4000, lv: 3 },
    { id: 'ichigomilk', icon: '🍓', name: 'いちごミルク', desc: 'ドジってもイライラが増えない', price: 5000, lv: 5 },
  ],
  yokoyama: [
    { id: 'goldkey', icon: '🔑', name: '金のテンキー', desc: '神速レジの接客+1（接客3）', price: 30000, lv: 50 },
    { id: 'shodaiapron', icon: '🦺', name: '初代のエプロン', desc: '体力最大+2', price: 30000, lv: 50 },
  ],
  inari: [
    { id: 'wanshou', icon: '🎗️', name: 'チーフの腕章', desc: '応援の接客が+2（接客6）', price: 15000, lv: 41 },
    { id: 'cardigan', icon: '🧥', name: 'お気に入りのカーディガン', desc: '体力最大+2', price: 15000, lv: 43 },
  ],
  shimokuni: [
    { id: 'yobimegane', icon: '🕶️', name: '予備のメガネ', desc: '毎ステージ最初の3枚がコスト-1に', price: 12000, lv: 31 },
    { id: 'pen', icon: '🖋️', name: '高級ボールペン', desc: 'ぴったりお会計のメンタル回復が+3に', price: 12000, lv: 33 },
  ],
  tahara: [
    { id: 'helpbadge', icon: '🎖️', name: 'ヘルプ常連バッジ', desc: '毎ステージ最初の接客カード+2', price: 9000, lv: 21 },
    { id: 'koutsuuhi', icon: '🧾', name: '交通費の精算書', desc: 'シフトの給料+15%', price: 9000, lv: 23 },
  ],
  yokohama: [
    { id: 'tsue',    icon: '🦯', name: 'おしゃれな杖', desc: '体力最大+2', price: 8000, lv: 15 },
    { id: 'sensu',   icon: '🪭', name: 'ご隠居の扇子', desc: 'いいお客さんをお会計すると、並んでいる全員のイライラ-1', price: 8000, lv: 15 },
  ],
  chikagawa: [
    { id: 'kairanban', icon: '📋', name: '回覧板', desc: '世間話をつけるとき、いつも+1多くつく', price: 6000, lv: 8 },
    { id: 'senbei', icon: '🍘', name: 'おすそわけのおせんべい', desc: '世間話の効果でお会計できたらメンタル+1', price: 5000, lv: 9 },
  ],
  kana: [
    { id: 'denshijisho', icon: '📟', name: '電子辞書', desc: '覚えられるボーナスの上限+2', price: 7000, lv: 11 },
    { id: 'tegami', icon: '✉️', name: '家族からの手紙', desc: 'メンタル最大+4', price: 6000, lv: 12 },
  ],
  iwataya: [
    { id: 'cap',    icon: '🧢', name: 'まぶかなキャップ', desc: '毎ステージ、キレたお客さんを1回だけ防ぐ', price: 4000, lv: 3 },
    { id: 'enedori', icon: '🥫', name: 'エナドリ', desc: 'ステージ終了時のメンタル回復+2。でも体力最大-1', price: 5000, lv: 5 },
  ],
};
// 家具・持ち込みアイテムの解禁バイトレベル
const FURN_LV = { c_phone: 7, c_sofa: 7, c_teaset: 8, c_board: 9, f2_chikagawa_1: 18, f2_chikagawa_2: 26, f2_chikagawa_3: 36, yk_register: 50, yk_gym: 50, yk_kakejiku: 50, yk_trophy: 50, f2_yokoyama_1: 18, f2_yokoyama_2: 26, f2_yokoyama_3: 36, in_shift: 40, in_massage: 40, in_candy: 41, in_photo: 41, f2_inari_1: 18, f2_inari_2: 26, f2_inari_3: 36, sk_desk: 30, sk_wine: 30, sk_book: 31, sk_clock: 31, f2_shimokuni_1: 18, f2_shimokuni_2: 26, f2_shimokuni_3: 36, t_bag: 20, t_map: 20, t_names: 20, t_bike: 21, f2_tahara_1: 18, f2_tahara_2: 26, f2_tahara_3: 36, f2_hinata_1: 18, f2_hinata_2: 26, f2_hinata_3: 36, f2_oomoto_1: 18, f2_oomoto_2: 26, f2_oomoto_3: 36, f2_iwataya_1: 18, f2_iwataya_2: 26, f2_iwataya_3: 36, f2_ishimachi_1: 18, f2_ishimachi_2: 26, f2_ishimachi_3: 36, f2_kana_1: 18, f2_kana_2: 26, f2_kana_3: 36, f2_yokohama_1: 18, f2_yokohama_2: 26, f2_yokohama_3: 36, y_bonsai: 15, y_kotatsu: 15, y_radio: 15, y_shogi: 15, k_map: 10, k_rice: 10, k_tv: 11, k_koi: 12, s_plant: 3, s_futon: 3, s_manual: 3, s_kusu: 4, h_chair: 1, h_plush: 1, h_mirror: 2, h_poster: 4, o_nuka: 5, o_glasses: 5, o_massage: 5, o_kyusu: 6, i_game: 1, i_bike: 1, i_dumb: 2, i_phones: 4 };
const BRING_LV = { fue: 2, omamori: 4, neckwarmer: 6, playlist: 8, oshiphoto: 12, watch: 15, hahaonigiri: 25, sneaker: 30, kenshu: 40, densetsu: 50 };

// ----- みんなの小物（休憩室に置く。安くて、全キャラに効く） -----
const SHARED_FURN = {
  sf_clock:    { icon: '⏰', name: '目覚まし時計',   desc: '全員：メンタル最大+1',            fx: { maxMental: 1 },     price: 600,  lv: 1 },
  sf_mug:      { icon: '☕', name: 'マイマグカップ', desc: '全員：休憩の体力回復+1',          fx: { restHp: 1 },        price: 800,  lv: 1 },
  sf_calendar: { icon: '📅', name: '卓上カレンダー', desc: '全員：メンタル最大+1',            fx: { maxMental: 1 },     price: 1000, lv: 2 },
  sf_slipper:  { icon: '🩴', name: 'ふわふわスリッパ', desc: '全員：体力最大+1',              fx: { maxHp: 1 },         price: 1500, lv: 2 },
  sf_bell:     { icon: '🛎️', name: '呼び鈴',         desc: '全員：「注意する」の成功率+10%',  fx: { cautionPlus: 0.1 }, price: 1200, lv: 3 },
  sf_cushion:  { icon: '🟫', name: '座布団',         desc: '全員：メンタル最大+2',            fx: { maxMental: 2 },     price: 2000, lv: 4 },
  sf_aroma:    { icon: '🕯️', name: 'アロマキャンドル', desc: '全員：ステージ終了時のメンタル回復+1', fx: { regen: 1 },     price: 2500, lv: 6 },
  sf_fridge:   { icon: '🧊', name: '休憩室の冷蔵庫', desc: '全員：休憩の体力回復+1',          fx: { restHp: 1 },        price: 2500, lv: 8 },
};

// ===== キャラごとのレベル（最大10。そのキャラで出勤すると上がる） =====
// 必要経験値は v2 で2倍に（まろ決定）。古いセーブの経験値は Save.fix で2倍にしてレベルを保つ
const CHAR_LV_XP = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080];
// キャラLvの上限はバイトLvで解放（まろ決定）：[バイトLv, そこから上がれるキャラLv]
const CHAR_LV_CAPS = [[1, 3], [10, 6], [20, 7], [30, 8], [40, 9], [45, 10]];
const charLvCap = (blv) => CHAR_LV_CAPS.reduce((m, [l, c]) => (blv >= l ? c : m), 3);
// 次の上限が解放されるバイトLv（なければ null）
const charLvNextUnlock = (blv) => { const n = CHAR_LV_CAPS.find(([l]) => l > blv); return n ? { lv: n[0], cap: n[1] } : null; };
// キャラLvのボーナス：Lv2〜4でメンタル+1ずつ、Lv5で体力+1、Lv6〜9でスキル強化、Lv10で体力・メンタル+3
function charLvBonus(lv) {
  return {
    mental: Math.max(0, Math.min(lv, 4) - 1) + (lv >= 10 ? 3 : 0),
    hp: (lv >= 5 ? 1 : 0) + (lv >= 10 ? 3 : 0),
    skill: Math.max(0, Math.min(lv, 9) - 5),
  };
}
// キャラLvが上がるたびに増えるセリフ（Lv1〜10）
const CHAR_LINES = {
  chikagawa: ['あらあら、よろしくね〜', 'ねえ聞いた？ 駅前に新しいパン屋さんできたのよ', 'お客さんの顔と名前、だいたい覚えちゃった', '話してるうちに、お会計終わってるでしょ？', '常連さんのお孫さんの名前まで知ってるわよ', 'うわさ話も、使いようなのよ〜', 'クレーマーさん？ 話してみたらいい人だったわ', 'この町のことなら、なんでも聞いてちょうだい', '「近川さんと話すと元気出る」って言われちゃった', 'レジは社交場よ〜！ さあ、次の方どうぞ〜'],
  hinata: ['いらっしゃいませー！今日もがんばります！', 'レジ打ち、だいぶ慣れてきたかも！', '常連さんに名前覚えてもらえた〜！', '笑顔は無料、でも効果は抜群！', '推しのライブ代のために、今日も稼ぐぞ〜！', 'スマイルにも磨きがかかってきた気がする！', 'クレーマーさんも、笑顔で包んじゃいます！', '後輩に「海枝ちゃんみたいになりたい」って言われた…！', 'このレジは、わたしのステージ！', '看板娘、ここに極まれり！いらっしゃいませ〜！'],
  oomoto: ['はいはい、今日もよろしくね', '若い子には負けてられないわよ', 'あら、そのお野菜なら今日は安いわよ', '腰は痛いけど、レジは軽快よ', 'この道20年、だてじゃないのよ', 'クレームなんて、お茶の子さいさい', 'みんなのお母さん、なんて言われちゃって', '店長より店のことは知ってるわよ', 'あと10年は現役でいくわよ', 'ベテランの意地、見せてあげるわ'],
  iwataya: ['…っす', '…まあ、慣れてきたっす', '…バイト代、ゲームに消えるんで', '…別に、楽しくなくはないっす', '…あざっす（ちょっと笑顔）', '…今日は早く上がれそうっすね', '…先輩に褒められたっす。別にうれしくないっすけど', '…クレーマー、慣れたっす', '…このレジ、わりと好きっす', '…自分、ここで働けてよかったっす'],
  ishimachi: ['よ、よろしくお願いしますっ！', '今日は転ばないようにします…！', 'お釣り、まちがえませんでした！', '先輩のメモ、ぜんぶ覚えました！', 'ドジっても、くじけません！', '今日は大成功の予感がします！', 'お客さんに「がんばってね」って言われました！', '後輩ができたら、教えてあげたいです！', 'もうドジっ子なんて呼ばせません…たぶん！', '石町ちゃん、一人前になりました！…ですよね？'],
  kana: ['よろしくおねがいします！', '「レジ袋はご利用ですか」、言えました！', '日本の「おつかれさま」、好きです', '敬語、すこしずつわかってきました', 'お客さんの顔、ぜんぶ覚えています', '漢字の値札も、もう読めます！', '「とんでもないです」の使い方、覚えました', '国の家族に、この店の話をしました', '日本語検定、合格しました！', 'このお店が、わたしの日本のホームです'],
  yokohama: ['いやあ、よろしくのう', '新人じゃが、やる気だけはあるぞい', 'ピッとするやつ、だいぶ慣れたわい', '孫にレジの話をしたら喜んでおった', '若いもんと働くのは楽しいのう', '腰はまだまだ大丈夫じゃ', '昔取った杵柄じゃ、なんでも来い', '人生、いくつになっても勉強じゃのう', 'わしの接客、ちょっと評判らしいぞい', '生涯現役じゃ！いらっしゃいませぇ！'],
  tahara: ['今日からヘルプ入ります、田原です', 'この店のレイアウト、だいたい覚えました', 'よその店より、ここの常連さん優しいっすね', 'うちの店のやり方、ちょっと試していいっすか', 'ヘルプのつもりが、すっかりなじんじゃって', 'どこの店でも、接客の基本は同じっすよ', 'ここの店長、いい人っすね', 'もうここが本店みたいなもんっす', 'どの店から呼ばれても、ここには戻ってきます', 'ヘルプ歴10年、ここが一番好きな店っす'],
  shimokuni: ['本日もよろしくお願いいたします', '段取りが八分、です', 'レジの流れ、すこし改善しておきました', 'メガネ、新調しました', 'クレーム対応は、論理と誠意です', '数字は、うそをつきませんから', '部下の成長が、なによりの喜びです', '店長候補…いえ、まだまだです', 'すべてのお客様に、最適な一手を', '完ぺきな接客、それが次長の仕事です'],
  inari: ['はいはい〜、今日もよろしくね〜！', 'レジ、ちゃんと回ってる〜？', 'みんな休憩とった？えらいえらい', 'インカムの電池、満タンよ〜', 'クレーマー？任せときなさい！', '新人さん、困ったらすぐ呼んでね〜', 'このレジ全部、わたしの庭みたいなもんよ', 'あら、今日はみんな動きがいいわね〜', 'チーフ歴15年、まだまだいけるわよ〜', 'みんなで回すレジが、いちばん強いのよ〜！'],
  yokoyama: ['……横山だ', '……悪くない店だ', '……指が、覚えている', '……レジは、心で打つ', '……客の顔を見れば、次の一手がわかる', '……若いの、いい目をしているな', '……この店の空気、気に入った', '……伝説なんて、ただの積み重ねだ', '……まだ、上がある', '……これが、伝説のレジ打ちだ'],
};

// ----- 🏆 実績 -----
// check(r) の r は Save.data.rec（成績）。coin はもらえるお金、title は称号（タイトル画面に飾れる）
// s はそのシフトの結果（ノーダメなど、そのシフトだけの条件に使う）
const ACHIEVEMENTS = [
  { id: 'first',     icon: '🔰', name: 'はじめての出勤',   desc: 'シフトを1回終える',                    coin: 500,   check: (r) => r.shifts >= 1 },
  { id: 'nodmg',     icon: '🛡️', name: '無傷の接客',       desc: '体力を一度も減らさずにシフトを最後まで', coin: 3000,  title: '鉄壁レジ',       check: (r, s) => s && !s.fainted && !s.hpLost },
  { id: 'rankS',     icon: '🌟', name: '伝説の店員',       desc: 'ランクSを取る',                         coin: 2000,  title: 'Sランク店員',    check: (r) => r.bestRank && RANK_ORDER.indexOf(r.bestRank) <= RANK_ORDER.indexOf('S') },
  { id: 'rankSS',    icon: '💫', name: '神接客',           desc: 'ランクSSを取る',                        coin: 5000,  title: 'SSランク店員',   check: (r) => r.bestRank && RANK_ORDER.indexOf(r.bestRank) <= RANK_ORDER.indexOf('SS') },
  { id: 'rankSSS',   icon: '👑', name: '接客無双',         desc: 'ランクSSSを取る',                       coin: 15000, title: '接客無双',       check: (r) => r.bestRank && RANK_ORDER.indexOf(r.bestRank) <= RANK_ORDER.indexOf('SSS') },
  { id: 'rankZ',     icon: '🌌', name: '到達点',           desc: 'ランクZを取る',                         coin: 50000, title: 'Z',              check: (r) => r.bestRank === 'Z' },
  { id: 'yopparai',  icon: '🍺', name: '酔っぱらい担当',   desc: '酔っぱらいを10回お会計',                coin: 2000,  title: '夜の番人',       check: (r) => (r.cust.yopparai || 0) >= 10 },
  { id: 'bbq',       icon: '🍖', name: 'パリピさばき',     desc: 'BBQに向かう集団を10回お会計',           coin: 2000,  check: (r) => (r.cust.bbq || 0) >= 10 },
  { id: 'claim50',   icon: '😤', name: 'クレーム処理班',   desc: 'クレーマー系を合計50人お会計',          coin: 3000,  title: 'クレーム処理班', check: (r) => r.claims >= 50 },
  { id: 'boss1',     icon: '👹', name: '伝説に勝った',     desc: 'ボスをはじめて撃退',                    coin: 2000,  check: (r) => Object.keys(r.boss).length >= 1 },
  { id: 'bossAll',   icon: '🏅', name: 'ボスハンター',     desc: '6種類のボスをぜんぶ撃退',               coin: 10000, title: 'ボスハンター',   check: (r) => FINAL_BOSSES.every(b => r.boss[b.ids[0]]) },
  { id: 'night',     icon: '🌙', name: '夜勤デビュー',     desc: '深夜シフトを最後まで',                  coin: 1500,  check: (r) => r.nights >= 1 },
  { id: 'week',      icon: '📅', name: '1週間おつかれ',    desc: '1週間シフトを金曜まで',                 coin: 3000,  check: (r) => r.weeks >= 1 },
  { id: 'serve500',  icon: '🛒', name: '500人のお客さん',  desc: '累計500人お会計',                       coin: 5000,  title: 'ベテランレジ',   check: (r) => r.served >= 500 },
  { id: 'serve2000', icon: '🏪', name: '2000人のお客さん', desc: '累計2000人お会計',                      coin: 15000, title: 'レジの鬼',       check: (r) => r.served >= 2000 },
  { id: 'allChars',  icon: '👥', name: 'みんなで出勤',     desc: '店員ぜんいんで出勤する',                coin: 5000,  check: (r) => Object.keys(CHARS).every(k => r.chars[k] && r.chars[k].shifts) },
  { id: 'charLv10',  icon: '🎖️', name: '極めた店員',       desc: 'どれかのキャラをLv10にする',            coin: 5000,  title: 'レジ職人',       check: (r, s, lvMax) => lvMax >= 10 },
  { id: 'zukan',     icon: '📖', name: 'お客さん博士',     desc: 'お客さん図鑑（ボス以外）をコンプリート', coin: 5000,  title: 'お客さん博士',   check: (r, s, lvMax, z) => Object.keys(CUSTOMERS).filter(k => CUSTOMERS[k].kind !== 'boss').every(k => z.cust[k]) },
  { id: 'daily1',    icon: '✅', name: 'お題デビュー',     desc: '今日のお題をクリア',                    coin: 1000,  check: (r) => r.dailyClears >= 1 },
  { id: 'daily7',    icon: '🗓️', name: 'お題マスター',     desc: '今日のお題を7回クリア',                 coin: 5000,  title: 'お題マスター',   check: (r) => r.dailyClears >= 7 },
  { id: 'rich',      icon: '💰', name: '小金持ち',         desc: '所持金5万円をこえる',                   coin: 2000,  title: '小金持ち',       check: (r, s, lvMax, z, coins) => coins >= 50000 },
];

// ----- 📅 今日のお題 -----
// 日付で毎日1つ決まる（キャラ指定＋しばり1つ）。クリアでボーナス（1日1回）
// ok(g, res) でクリア判定。res は endShift の結果（rank・fainted）
const DAILY = {
  reward: 3000,   // 基本ボーナス
  rules: [
    { id: 'night',     icon: '🌙', name: '深夜シフト確定',   desc: '必ず深夜シフト。ランクB以上でクリア',               night: true },
    { id: 'noToilet',  icon: '🚻', name: 'トイレ禁止',       desc: 'トイレに行けない。ランクB以上でクリア',             noToilet: true },
    { id: 'noCaution', icon: '🤐', name: '注意しちゃダメ',   desc: '「注意する」が使えない。ランクB以上でクリア',       noCaution: true },
    { id: 'boss',      icon: '👹', name: 'ボスから逃げない', desc: '最後のボスを自分で撃退できたらクリア',             mustBoss: true },
    { id: 'rankA',     icon: '🌟', name: '高評価をねらえ',   desc: 'ランクA以上でクリア',                               minRank: 'A' },
    { id: 'lowHp',     icon: '🤒', name: '寝不足の日',       desc: '体力-3でスタート。最後まで働ければクリア',         hpMinus: 3, minRank: 'D' },
    { id: 'noItem',    icon: '🎒', name: '手ぶら出勤',       desc: '持ち込みアイテムなし。ランクB以上でクリア',         noBring: true },
  ],
};

// ----- ☕ ボス前のひと息（最後のボス戦の直前、アイテム1個か回復を選べる） -----
const BOSS_BREAK = { hp: 3, mental: 3 };

// ----- 💴 加入レベルが高いキャラほど、部屋の家具と店員アイテムが高い（まろ決定） -----
// Lv50の横山がいちばん高い（×21）。持ち込みは安いまま
// 最初の2人（海枝ちゃん・岩田舎くん）の家具も、序盤ですぐそろわないように石町ちゃんと同じ×2.2（まろ決定。店員アイテムはそのまま）
const charPriceMult = (cid) => 1 + ((CHARS[cid] && CHARS[cid].unlockLv) || 0) / 2.5;
const FURN_MIN_LV = 3;
(() => {
  const r = (n) => Math.round(n / 500) * 500;
  for (const [cid, room] of Object.entries(FURNITURE)) for (const f of Object.values(room.items)) f.price = r(f.price * (1 + Math.max(FURN_MIN_LV, (CHARS[cid] && CHARS[cid].unlockLv) || 0) / 2.5));
  // みんなの小物（全キャラ共通）は×2.5（まろ決定）
  for (const f of Object.values(SHARED_FURN)) f.price = Math.round(f.price * 2.5 / 100) * 100;
  for (const [cid, list] of Object.entries(CHARM_ALT)) list.forEach(c => { c.price = r(c.price * charPriceMult(cid)); });
})();
