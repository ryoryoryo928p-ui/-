(() => {
  'use strict';

  // ---------- 瓶の種類（"type" に書く値） ----------
  // w: 胴の幅 / bodyH: 胴の高さ / sh: 肩の高さ / neckW, neckH: 首 / capH: キャップ
  // a, b: 肩のカーブ（a が大きいほど角ばる、b が大きいほどなで肩）
  const BOTTLE_TYPES = {
    beer:    { label: 'ビール',     w: 30, bodyH: 72, sh: 34, neckW: 12, neckH: 20, capH: 5,  a: 0.35, b: 0.35, glass: '#6e3b14', cap: '#c9a24a', labelStyle: 'band',     labelColor: '#ead9b0', ink: '#7a4a1c' },
    wine:    { label: 'ワイン',     w: 34, bodyH: 98, sh: 18, neckW: 11, neckH: 34, capH: 16, a: 0.55, b: 0.55, glass: '#1d3a2b', cap: '#7a1f33', labelStyle: 'square',   labelColor: '#efe7d8', ink: '#7a1f33' },
    sake:    { label: '日本酒',     w: 32, bodyH: 74, sh: 40, neckW: 12, neckH: 22, capH: 9,  a: 0.15, b: 0.55, glass: '#1e4b47', cap: '#d8c79a', labelStyle: 'vertical', labelColor: '#f4efe2', ink: '#2a2a2a' },
    shochu:  { label: '焼酎',       w: 36, bodyH: 84, sh: 20, neckW: 16, neckH: 16, capH: 12, a: 0.5,  b: 0.3,  glass: '#a8c0ba', cap: '#1f1f1f', labelStyle: 'square',   labelColor: '#222222', ink: '#e9e2d0' },
    whisky:  { label: 'ウイスキー', w: 40, bodyH: 78, sh: 8,  neckW: 13, neckH: 18, capH: 12, a: 0.9,  b: 0.05, glass: '#b8651d', cap: '#6b4425', labelStyle: 'band',     labelColor: '#1c1a17', ink: '#c9a24a', clear: true, corner: 3 },
    other:   { label: 'その他',     w: 30, bodyH: 80, sh: 24, neckW: 10, neckH: 24, capH: 8,  a: 0.5,  b: 0.4,  glass: '#6a3f7a', cap: '#d9c38a', labelStyle: 'band',     labelColor: '#f0e6f2', ink: '#6a3f7a' }
  };

  // ---------- グラスの種類（"glass" に書く値） ----------
  const GLASS_TYPES = {
    martini:  { label: 'カクテルグラス', liquid: '#e9e3c4', garnish: 'olive',  anchor: [50, 42] },
    coupe:    { label: 'クープグラス',   liquid: '#e7a0a8', garnish: 'cherry', anchor: [64, 36] },
    rocks:    { label: 'ロックグラス',   liquid: '#c8792a', garnish: 'orange', anchor: [60, 70] },
    highball: { label: 'タンブラー',     liquid: '#e8e2c8', garnish: 'lime',   anchor: [38, 30] },
    mug:      { label: '銅のマグ',       liquid: '#d8cfa8', garnish: 'lime',   anchor: [36, 58] }
  };

  let uid = 0;
  const $ = (id) => document.getElementById(id);

  // ---------- 瓶の絵 ----------
  function bottleSVG(item) {
    const t = BOTTLE_TYPES[item.type] || BOTTLE_TYPES.other;
    const color = item.color || t.glass;
    const H = 168, cx = 32, bw = t.w / 2, nw = t.neckW / 2, r = t.corner || 6;
    const y0 = H - t.bodyH;          // 肩の始まり
    const y1 = y0 - t.sh;            // 首の付け根
    const yTop = y1 - t.neckH;       // 口
    const shoulder = (side) => {
      const s = side;
      return `C${cx + s * bw} ${y0 - t.sh * t.a} ${cx + s * nw} ${y1 + t.sh * t.b} ${cx + s * nw} ${y1}`;
    };
    const path = [
      `M${cx - bw} ${H - r}`,
      `Q${cx - bw} ${H} ${cx - bw + r} ${H}`,
      `L${cx + bw - r} ${H}`,
      `Q${cx + bw} ${H} ${cx + bw} ${H - r}`,
      `L${cx + bw} ${y0}`,
      shoulder(1),
      `L${cx + nw} ${yTop}`,
      `L${cx - nw} ${yTop}`,
      `L${cx - nw} ${y1}`,
      `C${cx - nw} ${y1 + t.sh * t.b} ${cx - bw} ${y0 - t.sh * t.a} ${cx - bw} ${y0}`,
      'Z'
    ].join(' ');

    let body;
    if (t.clear) {
      const id = `clip${uid++}`;
      body = `<defs><clipPath id="${id}"><path d="${path}"/></clipPath></defs>
        <path d="${path}" fill="rgba(255,250,240,0.10)"/>
        <rect x="0" y="${y0 + 6}" width="64" height="${H}" fill="${color}" clip-path="url(#${id})" opacity="0.92"/>
        <path d="${path}" fill="none" stroke="rgba(255,248,235,0.55)" stroke-width="1.2"/>`;
    } else {
      body = `<path d="${path}" fill="${color}"/>
        <path d="${path}" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>`;
    }

    // ラベル
    let label = '';
    const lx = cx - bw + 3, lw = t.w - 6;
    if (t.labelStyle === 'band') {
      const ly = y0 + t.bodyH * 0.25, lh = t.bodyH * 0.4;
      label = `<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1.5" fill="${t.labelColor}"/>
        <rect x="${lx + 4}" y="${ly + lh * 0.3}" width="${lw - 8}" height="2" fill="${t.ink}"/>
        <rect x="${lx + 7}" y="${ly + lh * 0.55}" width="${lw - 14}" height="1.5" fill="${t.ink}" opacity="0.7"/>`;
    } else if (t.labelStyle === 'square') {
      const ly = y0 + t.bodyH * 0.32, lh = t.bodyH * 0.36;
      label = `<rect x="${lx}" y="${ly}" width="${lw}" height="${lh}" rx="1" fill="${t.labelColor}"/>
        <circle cx="${cx}" cy="${ly + lh * 0.38}" r="${Math.min(lw, lh) * 0.16}" fill="none" stroke="${t.ink}" stroke-width="1.2"/>
        <rect x="${lx + 6}" y="${ly + lh * 0.7}" width="${lw - 12}" height="1.5" fill="${t.ink}"/>`;
    } else if (t.labelStyle === 'vertical') {
      const vw = t.w * 0.44, vx = cx - vw / 2, vy = y0 + 4, vh = t.bodyH - 16;
      label = `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" rx="1" fill="${t.labelColor}"/>
        <rect x="${cx - 1.5}" y="${vy + 8}" width="3" height="${vh * 0.55}" fill="${t.ink}"/>
        <rect x="${cx - 4}" y="${vy + vh - 14}" width="8" height="8" fill="#b8312b"/>`;
    }

    const cap = `<rect x="${cx - nw - 1}" y="${yTop - t.capH}" width="${t.neckW + 2}" height="${t.capH + 1}" rx="1.5" fill="${t.cap}"/>`;
    const shine = `<rect x="${cx - bw + 4}" y="${y0 + 6}" width="3" height="${t.bodyH - 16}" rx="1.5" fill="#fff" opacity="0.18"/>`;

    return `<svg viewBox="0 0 64 170" xmlns="http://www.w3.org/2000/svg" focusable="false">${body}${label}${shine}${cap}</svg>`;
  }

  // ---------- グラスの絵 ----------
  const GLASS_FILL = 'rgba(255,250,240,0.10)';
  const GLASS_STROKE = 'rgba(255,248,235,0.6)';
  const ICE = 'rgba(255,255,255,0.28)';

  function garnishSVG(kind, x, y) {
    switch (kind) {
      case 'olive':
        return `<line x1="${x + 12}" y1="${y - 26}" x2="${x - 6}" y2="${y + 8}" stroke="#d9c7a0" stroke-width="1.5"/>
          <ellipse cx="${x}" cy="${y}" rx="5.5" ry="4.5" fill="#6f8a2e"/><circle cx="${x + 2}" cy="${y - 1}" r="1.8" fill="#c0392b"/>`;
      case 'cherry':
        return `<path d="M${x} ${y - 4} Q${x + 3} ${y - 14} ${x + 10} ${y - 18}" stroke="#5a7a2a" stroke-width="1.5" fill="none"/>
          <circle cx="${x}" cy="${y}" r="5" fill="#b0172e"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="1.3" fill="#fff" opacity="0.5"/>`;
      case 'lime':
        return `<path d="M${x - 9} ${y} A9 9 0 0 0 ${x + 9} ${y} Z" fill="#a6c94e" stroke="#6d8f2a" stroke-width="1.5"/>
          <path d="M${x - 6} ${y + 1} A6 6 0 0 0 ${x + 6} ${y + 1} Z" fill="#d5e89a"/>`;
      case 'orange':
        return `<path d="M${x - 10} ${y - 2} q5 -8 10 0 t10 0" stroke="#e08a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      case 'mint':
        return `<ellipse cx="${x}" cy="${y}" rx="7" ry="3.5" fill="#4f9a4a" transform="rotate(-30 ${x} ${y})"/>
          <ellipse cx="${x + 8}" cy="${y - 3}" rx="7" ry="3.5" fill="#62b05a" transform="rotate(25 ${x + 8} ${y - 3})"/>
          <ellipse cx="${x + 3}" cy="${y - 8}" rx="6" ry="3" fill="#3f8a3c" transform="rotate(-80 ${x + 3} ${y - 8})"/>`;
      default:
        return '';
    }
  }

  function glassSVG(item) {
    const g = GLASS_TYPES[item.glass] || GLASS_TYPES.rocks;
    const kind = GLASS_TYPES[item.glass] ? item.glass : 'rocks';
    const liquid = item.color || g.liquid;
    const garnish = garnishSVG(item.garnish || g.garnish, g.anchor[0], g.anchor[1]);
    const foot = `<ellipse cx="45" cy="125" rx="17" ry="3" fill="${GLASS_FILL}" stroke="${GLASS_STROKE}" stroke-width="1.2"/>`;
    let s = '';

    if (kind === 'martini') {
      s = `<path d="M16.5 33 L73.5 33 L45 68 Z" fill="${liquid}" opacity="0.85"/>
        ${garnish}
        <path d="M12 28 L78 28 L46.5 70 L43.5 70 Z" fill="${GLASS_FILL}" stroke="${GLASS_STROKE}" stroke-width="1.2" stroke-linejoin="round"/>
        <path d="M43.5 70 L46.5 70 L46 122 L44 122 Z" fill="${GLASS_STROKE}"/>${foot}`;
    } else if (kind === 'coupe') {
      s = `<path d="M15 42 Q17 66 45 66 Q73 66 75 42 Z" fill="${liquid}" opacity="0.85"/>
        <path d="M12 36 Q12 70 45 70 Q78 70 78 36 Z" fill="${GLASS_FILL}" stroke="${GLASS_STROKE}" stroke-width="1.2"/>
        <path d="M44 70 h2 V122 h-2 Z" fill="${GLASS_STROKE}"/>${foot}${garnish}`;
    } else if (kind === 'rocks') {
      s = `<path d="M20.5 84 L69.5 84 L67.6 118 L22.4 118 Z" fill="${liquid}" opacity="0.85"/>
        <rect x="27" y="78" width="17" height="17" rx="2" fill="${ICE}" transform="rotate(-12 35 86)"/>
        <rect x="45" y="82" width="15" height="15" rx="2" fill="${ICE}" transform="rotate(10 52 90)"/>
        <path d="M18 66 L72 66 L69 124 Q68.5 128 65 128 L25 128 Q21.5 128 21 124 Z" fill="${GLASS_FILL}" stroke="${GLASS_STROKE}" stroke-width="1.2"/>
        <rect x="22" y="119" width="46" height="6" fill="rgba(255,250,240,0.14)"/>${garnish}`;
    } else if (kind === 'highball') {
      s = `<path d="M28.5 40 L61.5 40 L59.8 120 L30.2 120 Z" fill="${liquid}" opacity="0.85"/>
        <rect x="32" y="48" width="14" height="14" rx="2" fill="${ICE}" transform="rotate(-10 39 55)"/>
        <rect x="42" y="66" width="14" height="14" rx="2" fill="${ICE}" transform="rotate(12 49 73)"/>
        <rect x="33" y="86" width="13" height="13" rx="2" fill="${ICE}" transform="rotate(6 39 92)"/>
        <circle cx="52" cy="100" r="1.4" fill="#fff" opacity="0.5"/><circle cx="36" cy="108" r="1.1" fill="#fff" opacity="0.5"/><circle cx="55" cy="88" r="1" fill="#fff" opacity="0.5"/>
        <line x1="54" y1="6" x2="47" y2="112" stroke="#e8d9c0" stroke-width="3" stroke-linecap="round"/>
        <path d="M27 26 L63 26 L61 125 Q61 128 58 128 L32 128 Q29 128 29 125 Z" fill="${GLASS_FILL}" stroke="${GLASS_STROKE}" stroke-width="1.2"/>
        ${garnish}`;
    } else if (kind === 'mug') {
      const id = `cu${uid++}`;
      s = `<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#8a4a22"/><stop offset="0.35" stop-color="#e09a62"/><stop offset="0.6" stop-color="#b8693a"/><stop offset="1" stop-color="#6e3a1a"/></linearGradient></defs>
        <rect x="27" y="52" width="12" height="12" rx="2" fill="${ICE}" transform="rotate(-14 33 58)"/>
        <rect x="44" y="54" width="11" height="11" rx="2" fill="${ICE}" transform="rotate(10 50 60)"/>
        <ellipse cx="42" cy="63" rx="19" ry="3" fill="${liquid}"/>
        <path d="M61 74 Q78 74 77 92 Q76 108 60 108" stroke="url(#${id})" stroke-width="5" fill="none"/>
        <path d="M22 62 L62 62 L60 124 Q60 128 56 128 L28 128 Q24 128 24 124 Z" fill="url(#${id})"/>
        <rect x="22" y="62" width="40" height="3" fill="#f0b07a" opacity="0.7"/>${garnish}`;
    }
    return `<svg viewBox="0 0 90 130" xmlns="http://www.w3.org/2000/svg" focusable="false">${s}</svg>`;
  }

  // ---------- 缶の種類（cans の "type" に書く値） ----------
  // color を書くと、酎ハイは味の色（帯と果物）、それ以外は缶の地の色が変わる
  const CAN_TYPES = {
    chuhai:   { label: '酎ハイ',       base: '#eef1f3', accent: '#f2d64b', style: 'stripe' },
    beer:     { label: '缶ビール',     base: '#d8b24a', accent: '#b3261e', style: 'band' },
    highball: { label: 'ハイボール缶', base: '#1d2a44', accent: '#c9a24a', style: 'lines' },
    other:    { label: 'その他',       base: '#5a3f6a', accent: '#e9d8f0', style: 'band' }
  };

  // ---------- 缶の絵 ----------
  function canSVG(item) {
    const t = CAN_TYPES[item.type] || CAN_TYPES.other;
    const isStripe = t.style === 'stripe';
    const base = (!isStripe && item.color) || t.base;
    const accent = (isStripe && item.color) || t.accent;
    const H = 88;
    const h = Number(item.size) >= 500 ? 76 : 62;   // 500ml は背が高い
    const top = H - h;
    const y1 = top + 5, bh = H - 4 - y1;
    const body = `M9 ${top} L31 ${top} L34 ${y1} L34 ${H - 4} Q34 ${H} 30 ${H} L10 ${H} Q6 ${H} 6 ${H - 4} L6 ${y1} Z`;

    let design = '';
    if (t.style === 'stripe') {
      const fy = y1 + bh * 0.3;
      design = `<path d="M6 ${y1 + bh * 0.58} L34 ${y1 + bh * 0.38} L34 ${y1 + bh * 0.56} L6 ${y1 + bh * 0.76} Z" fill="${accent}"/>
        <circle cx="20" cy="${fy}" r="6" fill="${accent}"/>
        <path d="M20 ${fy - 5} V${fy + 5} M15 ${fy} H25 M16.5 ${fy - 3.5} L23.5 ${fy + 3.5} M23.5 ${fy - 3.5} L16.5 ${fy + 3.5}" stroke="#fff" stroke-width="0.8" opacity="0.8"/>
        <rect x="11" y="${y1 + bh * 0.84}" width="18" height="2" fill="#5a6a72" opacity="0.6"/>`;
    } else if (t.style === 'band') {
      const by = y1 + bh * 0.34, bhh = bh * 0.32;
      design = `<rect x="6" y="${by}" width="28" height="${bhh}" fill="#f6f0e0"/>
        <circle cx="20" cy="${by + bhh / 2}" r="${Math.min(5, bhh * 0.32)}" fill="${accent}"/>
        <rect x="6" y="${by - 2}" width="28" height="1.2" fill="${accent}"/><rect x="6" y="${by + bhh + 0.8}" width="28" height="1.2" fill="${accent}"/>`;
    } else if (t.style === 'lines') {
      design = `<rect x="6" y="${y1 + bh * 0.22}" width="28" height="1.5" fill="${accent}"/>
        <rect x="6" y="${y1 + bh * 0.78}" width="28" height="1.5" fill="${accent}"/>
        <text x="20" y="${y1 + bh * 0.58}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="13" fill="${accent}">H</text>`;
    }

    return `<svg viewBox="0 0 40 90" xmlns="http://www.w3.org/2000/svg" focusable="false">
      <path d="${body}" fill="${base}"/>${design}
      <path d="M9 ${top} L31 ${top} L34 ${y1} L6 ${y1} Z" fill="#c9ced2"/>
      <rect x="9" y="${top - 2}" width="22" height="3" rx="1.5" fill="#dfe3e6"/>
      <rect x="6" y="${H - 5}" width="28" height="1.5" fill="#b9bfc3"/>
      <rect x="6" y="${y1}" width="3" height="${bh}" fill="#000" opacity="0.18"/>
      <rect x="11" y="${y1}" width="3" height="${bh}" fill="#fff" opacity="0.3"/>
      <rect x="30" y="${y1}" width="4" height="${bh}" fill="#000" opacity="0.2"/>
    </svg>`;
  }

  // ---------- 補助 ----------
  const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
  function formatDate(str) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    if (!m) return str || '';
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return `${m[1]}年${+m[2]}月${+m[3]}日（${WEEK[d.getDay()]}）`;
  }

  function shortDate(str) {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    return m ? `${+m[2]}月${+m[3]}日` : (str || '');
  }

  function formatAbv(v) {
    if (v == null || v === '') return '';
    const n = Number(v);
    return Number.isFinite(n) ? `${n}%` : String(v);
  }

  function clampRating(n) {
    const v = Math.round(Number(n));
    return Number.isFinite(v) ? Math.max(0, Math.min(5, v)) : 0;
  }

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text != null) e.textContent = text;
    return e;
  }

  function cssPx(name) {
    return parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0;
  }

  function chunk(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
  }

  // ---------- 並べる ----------
  let data = { bottles: [], cocktails: [], cans: [] };
  let lastLayout = '';

  const ART = { bottle: bottleSVG, cocktail: glassSVG, can: canSVG };
  const ITEM_CLASS = { bottle: 'item bottle', cocktail: 'item glass', can: 'item can' };

  function typeLabelOf(item, kind) {
    if (kind === 'bottle') return (BOTTLE_TYPES[item.type] || BOTTLE_TYPES.other).label;
    if (kind === 'can') return (CAN_TYPES[item.type] || CAN_TYPES.other).label;
    return (GLASS_TYPES[item.glass] || GLASS_TYPES.rocks).label;
  }

  function makeItem(item, kind) {
    const b = el('button', ITEM_CLASS[kind]);
    b.type = 'button';
    const what = kind === 'cocktail' ? 'カクテル' : typeLabelOf(item, kind);
    b.setAttribute('aria-label', `${item.name || '名前なし'}（${what}）の詳細を見る`);
    b.innerHTML = ART[kind](item);
    b.appendChild(el('span', 'tag', item.name || '名前なし'));
    b.addEventListener('click', () => openSheet(item, kind, b));
    return b;
  }

  function layoutRows(host, list, kind, rowClass, slotVar, padX, minRows, emptyText, gapPx) {
    const slot = cssPx(slotVar), gap = gapPx || cssPx('--gap');
    const width = host.clientWidth - padX * 2;
    const perRow = Math.max(1, Math.floor((width + gap) / (slot + gap)));
    const rows = list.length ? chunk(list, perRow) : [];
    while (rows.length < minRows) rows.push([]);
    host.replaceChildren();
    rows.forEach((row, i) => {
      const r = el('div', rowClass);
      if (!row.length && i === 0 && !list.length) r.appendChild(el('p', 'shelf-empty', emptyText));
      row.forEach((item) => r.appendChild(makeItem(item, kind)));
      host.appendChild(r);
    });
    return perRow;
  }

  function render() {
    const shelves = $('shelves'), counter = $('counter');
    const small = window.matchMedia('(max-width: 480px)').matches;
    const a = layoutRows(shelves, data.bottles, 'bottle', 'shelf', '--slot', small ? 8 : 12, 2, 'まだ空っぽ。drinks.json の bottles に1本足してみて');
    const b = layoutRows(counter, data.cocktails, 'cocktail', 'counter-row', '--glass-slot', small ? 10 : 16, 1, 'まだグラスがありません');
    const c = layoutRows($('fridge-inside'), data.cans, 'can', 'fridge-row', '--can-slot', 10, 2, 'まだ缶がありません', 8);
    lastLayout = `${a}/${b}/${c}`;
  }

  function perRowsNow() {
    const small = window.matchMedia('(max-width: 480px)').matches;
    const calc = (host, slotVar, padX, gapPx) => {
      const slot = cssPx(slotVar), gap = gapPx || cssPx('--gap');
      return Math.max(1, Math.floor((host.clientWidth - padX * 2 + gap) / (slot + gap)));
    };
    return `${calc($('shelves'), '--slot', small ? 8 : 12)}/${calc($('counter'), '--glass-slot', small ? 10 : 16)}/${calc($('fridge-inside'), '--can-slot', 10, 8)}`;
  }

  function renderSummary() {
    const nb = data.bottles.length, nc = data.cocktails.length, nn = data.cans.length;
    $('bottle-count').textContent = `${nb}本`;
    $('cocktail-count').textContent = `${nc}杯`;
    $('can-count').textContent = `${nn}缶`;

    const all = [
      ...data.bottles.map((d) => ({ d, kind: 'bottle' })),
      ...data.cocktails.map((d) => ({ d, kind: 'cocktail' })),
      ...data.cans.map((d) => ({ d, kind: 'can' }))
    ].filter((x) => /^\d{4}-\d{1,2}-\d{1,2}$/.test(String(x.d.date || '')));
    const toKey = (s) => s.split('-').map((p, i) => (i ? p.padStart(2, '0') : p)).join('');
    all.sort((x, y) => toKey(y.d.date).localeCompare(toKey(x.d.date)));

    const s = $('summary');
    s.replaceChildren();
    s.append('これまでに 瓶 ');
    s.append(el('strong', null, `${nb}本`));
    s.append('、カクテル ');
    s.append(el('strong', null, `${nc}杯`));
    s.append('、缶 ');
    s.append(el('strong', null, `${nn}本`));
    s.append('。');
    if (all.length) {
      s.append(`最近の一杯は ${shortDate(all[0].d.date)} の `);
      s.append(el('strong', null, all[0].d.name || '名前なし'));
      s.append('。');
    }

    const hasSample = [...data.bottles, ...data.cocktails, ...data.cans].some((d) => d.sample);
    $('sample-notice').hidden = !hasSample;
  }

  function renderGuide() {
    const bk = $('bottle-keys'), gk = $('glass-keys'), ck = $('can-keys');
    bk.replaceChildren();
    gk.replaceChildren();
    ck.replaceChildren();
    Object.entries(CAN_TYPES).forEach(([key, t]) => {
      const k = el('div', 'key can-key');
      k.innerHTML = canSVG({ type: key, size: 500 });
      const txt = el('div');
      txt.append(el('code', null, key), el('span', null, t.label));
      k.appendChild(txt);
      ck.appendChild(k);
    });
    Object.entries(BOTTLE_TYPES).forEach(([key, t]) => {
      const k = el('div', 'key');
      k.innerHTML = bottleSVG({ type: key });
      const txt = el('div');
      txt.append(el('code', null, key), el('span', null, t.label));
      k.appendChild(txt);
      bk.appendChild(k);
    });
    Object.entries(GLASS_TYPES).forEach(([key, g]) => {
      const k = el('div', 'key glass-key');
      k.innerHTML = glassSVG({ glass: key });
      const txt = el('div');
      txt.append(el('code', null, key), el('span', null, g.label));
      k.appendChild(txt);
      gk.appendChild(k);
    });
  }

  // ---------- 詳細シート ----------
  let lastTrigger = null;

  function addRow(dl, label, value, cls) {
    if (value == null || value === '' || (Array.isArray(value) && !value.length)) return;
    dl.appendChild(el('dt', null, label));
    const dd = el('dd', cls || null);
    if (Array.isArray(value)) {
      const ul = el('ul');
      value.forEach((v) => ul.appendChild(el('li', null, String(v))));
      dd.appendChild(ul);
    } else {
      dd.textContent = String(value);
    }
    dl.appendChild(dd);
  }

  function openSheet(item, kind, trigger) {
    lastTrigger = trigger;
    const art = $('sheet-art');
    art.className = { bottle: 'sheet-art', cocktail: 'sheet-art is-glass', can: 'sheet-art is-can' }[kind];
    art.innerHTML = ART[kind](item);

    const kindEl = $('sheet-kind');
    kindEl.textContent = kind === 'bottle' ? typeLabelOf(item, kind)
      : kind === 'can' ? `缶・${typeLabelOf(item, kind)}`
      : `カクテル・${typeLabelOf(item, kind)}`;
    if (item.sample) kindEl.appendChild(el('span', 'sample-chip', 'サンプル'));

    $('sheet-name').textContent = item.name || '名前なし';

    const rating = clampRating(item.rating);
    const stars = $('sheet-stars');
    stars.replaceChildren();
    stars.setAttribute('aria-label', `評価 5点中${rating}点`);
    for (let i = 1; i <= 5; i++) {
      const s = el('span', i <= rating ? 'on' : 'off', '★');
      s.setAttribute('aria-hidden', 'true');
      stars.appendChild(s);
    }

    const dl = $('sheet-rows');
    dl.replaceChildren();
    if (kind === 'can') {
      addRow(dl, '味', item.flavor);
      addRow(dl, '度数', formatAbv(item.abv));
      addRow(dl, '容量', item.size ? `${item.size}ml` : '');
    }
    addRow(dl, '飲んだ日', formatDate(item.date));
    addRow(dl, '場所', item.place);
    if (kind === 'cocktail') {
      addRow(dl, 'ベース', item.base);
      addRow(dl, '材料', Array.isArray(item.ingredients) ? item.ingredients : (item.ingredients ? [item.ingredients] : []));
    }
    addRow(dl, 'メモ', item.memo, 'memo');

    $('sheet-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    $('sheet-close').focus();
  }

  function closeSheet() {
    if ($('sheet-backdrop').hidden) return;
    $('sheet-backdrop').hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  $('sheet-close').addEventListener('click', closeSheet);
  $('sheet-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Tab' && !$('sheet-backdrop').hidden) {
      // シートの中だけでフォーカスを回す
      e.preventDefault();
      $('sheet-close').focus();
    }
  });

  // ---------- 読み込み ----------
  async function load() {
    renderGuide();
    try {
      const res = await fetch('drinks.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      data = {
        bottles: Array.isArray(json.bottles) ? json.bottles : [],
        cocktails: Array.isArray(json.cocktails) ? json.cocktails : [],
        cans: Array.isArray(json.cans) ? json.cans : []
      };
    } catch (err) {
      console.error('drinks.json の読み込みに失敗しました:', err);
      $('load-error').hidden = false;
    }
    renderSummary();
    render();
  }

  // ---------- 冷蔵庫の扉 ----------
  function setFridge(open) {
    $('fridge').classList.toggle('open', open);
    $('fridge-inside').inert = !open;
    $('fridge-door').setAttribute('aria-expanded', String(open));
    $('fridge-door').setAttribute('aria-label', open ? '冷蔵庫の扉を閉める' : '冷蔵庫の扉を開ける');
    $('fridge-toggle').textContent = open ? '扉を閉める' : '扉を開ける';
    $('fridge-toggle').setAttribute('aria-expanded', String(open));
  }
  $('fridge-door').addEventListener('click', () => setFridge(!$('fridge').classList.contains('open')));
  $('fridge-toggle').addEventListener('click', () => setFridge(!$('fridge').classList.contains('open')));

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (perRowsNow() !== lastLayout) render(); }, 120);
  });

  load();
})();
