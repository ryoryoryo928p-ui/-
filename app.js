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
    if (/^\d{4}$/.test(String(str || '').trim())) return `${String(str).trim()}年（日にち不明）`;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    if (!m) return str || '';
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return `${m[1]}年${+m[2]}月${+m[3]}日（${WEEK[d.getDay()]}）`;
  }

  function shortDate(str) {
    if (/^\d{4}$/.test(String(str || '').trim())) return `${String(str).trim()}年のどこか`;
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(str || '').trim());
    return m ? `${+m[2]}月${+m[3]}日` : (str || '');
  }

  function formatAbv(v) {
    if (v == null || v === '') return '';
    const n = Number(v);
    return Number.isFinite(n) ? `${n}%` : String(v);
  }

  // 1杯の値段（円）。空欄・おかしな値は「値段なし」（null）
  function priceOf(item) {
    const v = item && item.price;
    if (v == null || v === '') return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 && n <= 1000000 ? n : null;
  }
  function yen(n) { return `¥${Math.round(n).toLocaleString('ja-JP')}`; }

  // 飲んだ回数。書いていない記録は1回として扱う
  function countOf(item) {
    const n = Math.floor(Number(item && item.count));
    return Number.isFinite(n) && n >= 1 ? Math.min(n, 999) : 1;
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
    const n = countOf(item);
    b.setAttribute('aria-label', `${item.name || '名前なし'}（${what}${n >= 2 ? `、${n}回` : ''}）の詳細を見る`);
    b.innerHTML = ART[kind](item);
    const tag = el('span', 'tag');
    tag.appendChild(el('span', 'tag-name', item.name || '名前なし'));
    if (n >= 2) tag.appendChild(el('span', 'tag-count', `×${n}`));
    b.appendChild(tag);
    b.addEventListener('click', () => openSheet(item, kind, b));
    return b;
  }

  // ---------- 絞り込み ----------
  const filter = { q: '', kind: 'all', rating: 0, year: '' };

  function filterActive() {
    return !!(filter.q || filter.kind !== 'all' || filter.rating || filter.year);
  }

  function matches(item, kind) {
    if (filter.kind !== 'all') {
      const [k, sub] = filter.kind.split(':');
      if (k !== kind) return false;
      if (sub && (kind === 'cocktail' ? item.glass : item.type) !== sub) return false;
    }
    if (filter.rating && clampRating(item.rating) < filter.rating) return false;
    if (filter.year && String(item.date || '').slice(0, 4) !== filter.year) return false;
    if (filter.q) {
      const hay = [item.name, item.place, item.memo, item.base, item.flavor, typeLabelOf(item, kind),
        ...(Array.isArray(item.ingredients) ? item.ingredients : [])].join(' ').toLowerCase();
      if (!filter.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  function fillFilterOptions() {
    const sel = $('flt-kind');
    if (!sel.options.length) {
      const add = (parent, value, label) => { const o = el('option', null, label); o.value = value; parent.appendChild(o); };
      add(sel, 'all', 'すべて');
      const g1 = document.createElement('optgroup'); g1.label = '瓶（酒棚）';
      add(g1, 'bottle', '瓶すべて');
      Object.entries(BOTTLE_TYPES).forEach(([k, t]) => add(g1, `bottle:${k}`, t.label));
      const g2 = document.createElement('optgroup'); g2.label = 'カクテル（カウンター）';
      add(g2, 'cocktail', 'カクテルすべて');
      Object.entries(GLASS_TYPES).forEach(([k, t]) => add(g2, `cocktail:${k}`, t.label));
      const g3 = document.createElement('optgroup'); g3.label = '缶（冷蔵庫）';
      add(g3, 'can', '缶すべて');
      Object.entries(CAN_TYPES).forEach(([k, t]) => add(g3, `can:${k}`, t.label));
      sel.append(g1, g2, g3);
    }
    // 年は記録にある年だけ
    const years = new Set();
    [...data.bottles, ...data.cocktails, ...data.cans].forEach((d) => {
      const y = String(d.date || '').slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    });
    if (filter.year) years.add(filter.year);
    const ysel = $('flt-year');
    const want = ['', ...[...years].sort().reverse()];
    const have = Array.from(ysel.options).map((o) => o.value);
    if (want.join() !== have.join()) {
      ysel.replaceChildren();
      want.forEach((y) => { const o = el('option', null, y ? `${y}年` : 'すべて'); o.value = y; ysel.appendChild(o); });
      ysel.value = filter.year;
    }
  }

  function onFilterChange() {
    filter.q = $('flt-q').value.trim();
    filter.kind = $('flt-kind').value || 'all';
    filter.rating = Number($('flt-rating').value) || 0;
    filter.year = $('flt-year').value || '';
    pageOf.bottle = pageOf.cocktail = pageOf.can = null;
    render();
  }

  let qTimer = 0;
  $('flt-q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(onFilterChange, 200); });
  ['flt-kind', 'flt-rating', 'flt-year'].forEach((id) => $(id).addEventListener('change', onFilterChange));
  $('filter-toggle').addEventListener('click', () => {
    const open = $('filter-panel').hidden;
    $('filter-panel').hidden = !open;
    $('filter-toggle').setAttribute('aria-expanded', String(open));
    if (open) $('flt-q').focus();
  });
  $('filter-clear').addEventListener('click', () => {
    $('flt-q').value = '';
    $('flt-kind').value = 'all';
    $('flt-rating').value = '0';
    $('flt-year').value = '';
    onFilterChange();
  });

  // ---------- 並べる（棚は1ページ3段まで。あふれたら左右にめくる） ----------
  const AREAS = {
    bottle:   { host: 'shelves',      list: 'bottles',   rowClass: 'shelf',       slotVar: '--slot',       pad: (s) => (s ? 8 : 12),  gap: 0, minRows: 2, maxRows: 3, unit: '本', count: 'bottle-count',   empty: 'まだ空っぽ。「一杯を記録する」から1本並べてみて' },
    cocktail: { host: 'counter',      list: 'cocktails', rowClass: 'counter-row', slotVar: '--glass-slot', pad: (s) => (s ? 10 : 16), gap: 0, minRows: 1, maxRows: 2, unit: '杯', count: 'cocktail-count', empty: 'まだグラスがありません' },
    can:      { host: 'fridge-inside', list: 'cans',     rowClass: 'fridge-row',  slotVar: '--can-slot',   pad: () => 10,             gap: 8, minRows: 2, maxRows: 3, unit: '缶', count: 'can-count',      empty: 'まだ缶がありません' }
  };
  const pageOf = { bottle: null, cocktail: null, can: null };   // null = いちばん新しいページ
  const pageCount = { bottle: 1, cocktail: 1, can: 1 };

  function perRowOf(kind) {
    const a = AREAS[kind];
    const small = window.matchMedia('(max-width: 480px)').matches;
    const slot = cssPx(a.slotVar), gap = a.gap || cssPx('--gap');
    return Math.max(1, Math.floor(($(a.host).clientWidth - a.pad(small) * 2 + gap) / (slot + gap)));
  }

  function layoutArea(kind, turn) {
    const a = AREAS[kind];
    // 種類で絞っているときは関係ないコーナーを隠す（幅を測る前に）
    $(`area-${kind}`).hidden = filter.kind !== 'all' && filter.kind.split(':')[0] !== kind;
    const host = $(a.host);
    const all = data[a.list];
    const list = all.filter((item) => matches(item, kind));
    const perRow = perRowOf(kind);
    const pageSize = perRow * a.maxRows;
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    pageCount[kind] = pages;
    let page = pageOf[kind] == null ? pages - 1 : Math.min(pageOf[kind], pages - 1);
    if (pageOf[kind] != null) pageOf[kind] = page;
    const slice = list.slice(page * pageSize, (page + 1) * pageSize);
    const rows = slice.length ? chunk(slice, perRow) : [];
    while (rows.length < a.minRows) rows.push([]);

    host.replaceChildren();
    rows.forEach((row, i) => {
      const r = el('div', a.rowClass);
      if (turn) r.classList.add('page-turn', turn < 0 ? 'from-left' : 'from-right');
      if (!row.length && i === 0 && !slice.length) {
        r.appendChild(el('p', 'shelf-empty', all.length && filterActive() ? '条件に合う一杯はありません' : a.empty));
      }
      row.forEach((item) => r.appendChild(makeItem(item, kind)));
      host.appendChild(r);
    });

    // 本数の表示（絞り込み中は「該当 / 全部」）
    $(a.count).textContent = filterActive() ? `${list.length} / ${all.length}${a.unit}` : `${all.length}${a.unit}`;

    // めくるボタン
    const pager = $(`pager-${kind}`);
    pager.replaceChildren();
    pager.hidden = pages <= 1;
    if (pages > 1) {
      const prev = el('button', null, '‹');
      prev.type = 'button';
      prev.setAttribute('aria-label', '前の棚');
      prev.disabled = page === 0;
      prev.addEventListener('click', () => turnPage(kind, -1));
      const next = el('button', null, '›');
      next.type = 'button';
      next.setAttribute('aria-label', '次の棚');
      next.disabled = page === pages - 1;
      next.addEventListener('click', () => turnPage(kind, 1));
      const no = el('span', 'page-no', `${page + 1} / ${pages}`);
      no.setAttribute('aria-live', 'polite');
      pager.append(prev, no, next);
    }

    return perRow;
  }

  function turnPage(kind, dir) {
    const pages = pageCount[kind];
    const cur = pageOf[kind] == null ? pages - 1 : pageOf[kind];
    const nextPage = Math.max(0, Math.min(pages - 1, cur + dir));
    if (nextPage === cur) return;
    pageOf[kind] = nextPage === pages - 1 ? null : nextPage;
    layoutArea(kind, dir);
  }

  // 指で左右にスワイプしてもめくれる
  Object.keys(AREAS).forEach((kind) => {
    const host = $(AREAS[kind].host);
    let sx = 0, sy = 0, tracking = false;
    host.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) { tracking = false; return; }
      tracking = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    host.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) turnPage(kind, dx < 0 ? 1 : -1);
    }, { passive: true });
  });

  function render() {
    fillFilterOptions();
    const a = layoutArea('bottle');
    const b = layoutArea('cocktail');
    const c = layoutArea('can');
    lastLayout = `${a}/${b}/${c}`;
    const on = filterActive();
    $('filter-clear').hidden = !on;
    $('filter-toggle').classList.toggle('active', on);
    const shown = ['bottle', 'cocktail', 'can'].reduce((n, k) => n + data[AREAS[k].list].filter((it) => matches(it, k)).length, 0);
    $('filter-status').textContent = on ? `${shown}件が該当` : '';
  }

  function perRowsNow() {
    return `${perRowOf('bottle')}/${perRowOf('cocktail')}/${perRowOf('can')}`;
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
  let bumpedId = null;          // 「もう一杯」で増えた記録（回数を一瞬光らせる）
  let currentItem = null;
  let currentKind = null;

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

  function openSheet(item, kind, trigger, refresh) {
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
    const fig = $('sheet-photo'), img = $('sheet-photo-img');
    fig.hidden = !item.photo;
    $('sheet-photo-missing').hidden = true;
    if (item.photo) {
      img.hidden = false;
      img.alt = `${item.name || 'お酒'}の写真`;
      img.onerror = () => { img.hidden = true; $('sheet-photo-missing').hidden = false; };
      if (img.getAttribute('src') !== photoSrc(item.photo)) img.src = photoSrc(item.photo);
    } else {
      img.removeAttribute('src');
    }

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
    addRow(dl, '初めて飲んだ日', formatDate(item.date));
    addRow(dl, '飲んだ回数', `${countOf(item)}回`, item._id && item._id === bumpedId ? 'count-value bumped' : 'count-value');
    const p = priceOf(item);
    if (p != null) {
      addRow(dl, '1杯の値段', yen(p), 'money');
      if (countOf(item) > 1) addRow(dl, '合計', `${yen(p * countOf(item))}（${yen(p)} × ${countOf(item)}回）`, 'money');
    }
    bumpedId = null;
    addRow(dl, '場所', item.place);
    if (kind === 'cocktail') {
      addRow(dl, 'ベース', item.base);
      addRow(dl, '材料', Array.isArray(item.ingredients) ? item.ingredients : (item.ingredients ? [item.ingredients] : []));
    }
    addRow(dl, 'メモ', item.memo, 'memo');

    currentItem = item;
    currentKind = kind;
    $('sheet-actions').hidden = !(item._id && canWrite);
    disarmDelete();

    $('sheet-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    if (!refresh || !$('sheet').contains(document.activeElement)) $('sheet-close').focus();
  }

  function closeSheet(restoreFocus = true) {
    if ($('sheet-backdrop').hidden) return;
    $('sheet-backdrop').hidden = true;
    disarmDelete();
    currentItem = null;
    if ($('form-backdrop').hidden) document.body.style.overflow = '';
    if (restoreFocus && lastTrigger && document.contains(lastTrigger)) lastTrigger.focus();
  }

  $('sheet-close').addEventListener('click', () => closeSheet());
  $('sheet-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });

  // 開いている画面（フォーム or 詳細）の中だけでフォーカスを回す
  function openModal() {
    if (!$('form-backdrop').hidden) return $('drink-form');
    if (!$('pin-backdrop').hidden) return $('pin-sheet');
    if (!$('sheet-backdrop').hidden) return $('sheet');
    return null;
  }
  document.addEventListener('keydown', (e) => {
    const modal = openModal();
    if (!modal) return;
    if (e.key === 'Escape') {
      if (modal.id === 'drink-form') closeForm();
      else if (modal.id === 'pin-sheet') closePin();
      else closeSheet();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusables = Array.from(modal.querySelectorAll('button, input, select, textarea'))
      .filter((n) => !n.disabled && n.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (!modal.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  // ---------- データ（このサイト専用のデータベース） ----------
  // 記録は db の drinks コレクションに 1杯 = 1ドキュメントで保存する。
  // まだ1杯もないときだけ drinks.json の見本を並べる（見本は保存しない）。
  const COLL = 'drinks';
  const KINDS = ['bottle', 'cocktail', 'can'];
  let db = null;
  let canWrite = false;
  let samples = { bottles: [], cocktails: [], cans: [] };
  let dbDocs = null;            // null = まだ届いていない

  const HEX = /^#[0-9a-f]{6}$/i;
  const PHOTO_ID = /^[A-Za-z0-9_-]{16,64}$/;
  const photoSrc = (id) => `/_blob/${id}`;
  let assets = null;   // 写真の置き場（持ち主など、編集できる人だけ使える）
  const DATE_RE = /^\d{4}-\d{1,2}-\d{1,2}$/;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');

  // 保存されているデータは信用せず、表示に使う形に整える
  function cleanDoc(raw, id) {
    if (!raw || !KINDS.includes(raw.kind)) return null;
    const kind = raw.kind;
    const item = {
      _id: id,
      kind,
      name: str(raw.name, 60),
      date: DATE_RE.test(String(raw.date || '')) || /^\d{4}$/.test(String(raw.date || '')) ? raw.date : '',
      place: str(raw.place, 60),
      rating: clampRating(raw.rating),
      count: countOf(raw),
      memo: str(raw.memo, 1000),
      ...(priceOf(raw) != null ? { price: priceOf(raw) } : {}),
      ...(PHOTO_ID.test(String(raw.photo || '')) ? { photo: raw.photo } : {}),
      createdAt: Number(raw.createdAt) || 0
    };
    if (kind === 'bottle') {
      item.type = BOTTLE_TYPES[raw.type] ? raw.type : 'other';
    } else if (kind === 'cocktail') {
      item.glass = GLASS_TYPES[raw.glass] ? raw.glass : 'rocks';
      item.base = str(raw.base, 40);
      item.ingredients = Array.isArray(raw.ingredients) ? raw.ingredients.filter((x) => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 20) : [];
    } else {
      item.type = CAN_TYPES[raw.type] ? raw.type : 'other';
      item.flavor = str(raw.flavor, 40);
      const abv = Number(raw.abv);
      if (raw.abv !== '' && raw.abv != null && Number.isFinite(abv)) item.abv = abv;
      item.size = [250, 350, 500].includes(Number(raw.size)) ? Number(raw.size) : 350;
    }
    if (kind !== 'bottle' && HEX.test(String(raw.color || ''))) item.color = raw.color;
    return item;
  }

  function dateKey(d) {
    if (/^\d{4}$/.test(String(d || ''))) return `${d}1299`;   // 年だけ：その年の最後に並べる
    if (!DATE_RE.test(String(d || ''))) return '99999999';
    return d.split('-').map((p, i) => (i ? p.padStart(2, '0') : p)).join('');
  }

  function splitByKind(list) {
    const sorted = list.slice().sort((a, b) => dateKey(a.date).localeCompare(dateKey(b.date)) || a.createdAt - b.createdAt);
    return {
      bottles: sorted.filter((d) => d.kind === 'bottle'),
      cocktails: sorted.filter((d) => d.kind === 'cocktail'),
      cans: sorted.filter((d) => d.kind === 'can')
    };
  }

  function applyData() {
    const useSamples = !dbDocs || dbDocs.length === 0;
    data = useSamples ? samples : splitByKind(dbDocs);
    renderSummary();
    if (currentView() === 'shelf') render();
    renderStats();
    if (currentView() === 'lobby') renderLobby();
    if (currentView() === 'register') renderRegister();
    if (currentView() === 'photos') renderPhotos();
    // 開いている詳細が消えた・変わったときの後始末
    if (currentItem && currentItem._id && !$('sheet-backdrop').hidden) {
      const fresh = (dbDocs || []).find((d) => d._id === currentItem._id);
      if (!fresh) closeSheet(false);
      else if (JSON.stringify(fresh) !== JSON.stringify(currentItem)) openSheet(fresh, fresh.kind, lastTrigger, true);
    }
  }

  function setNote(text) { $('sync-note').textContent = text || ''; }
  function showError(text) { const e = $('load-error'); e.textContent = text || ''; e.hidden = !text; }

  async function loadSamples() {
    try {
      const res = await fetch('drinks.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      samples = {
        bottles: Array.isArray(json.bottles) ? json.bottles : [],
        cocktails: Array.isArray(json.cocktails) ? json.cocktails : [],
        cans: Array.isArray(json.cans) ? json.cans : []
      };
    } catch (err) {
      console.error('見本（drinks.json）の読み込みに失敗しました:', err);
    }
  }

  async function connect() {
    const host = window.claude;
    let api = null;
    try { api = host && typeof host.use === 'function' ? await host.use('db') : null; } catch (e) { api = null; }
    if (!api) {
      setNote('この画面では記録の保存が使えないため、見本だけ表示しています');
      return;
    }
    db = api;

    let writable = null;
    try {
      const user = await host.use('user');
      if (user && typeof user.can === 'function') writable = await user.can('data.write');
    } catch (e) { writable = null; }
    canWrite = writable !== false;
    $('add-btn').hidden = !canWrite;
    try { assets = await host.use('assets'); } catch (e) { assets = null; }

    setNote('記録を読み込み中…');
    let timer = setTimeout(() => {
      setNote(dbDocs ? '最新の記録を確認できていません。表示が古いかもしれません' : '記録に接続できていません。電波のいい場所で開き直してみて');
    }, 10000);

    db.collection(COLL).onSnapshot((snap) => {
      dbDocs = snap.docs.filter((d) => d.exists).map((d) => cleanDoc(d.data(), d.id)).filter(Boolean);
      if (!snap.metadata.fromCache) { clearTimeout(timer); setNote(''); }
      applyData();
    }, (err) => {
      clearTimeout(timer);
      setNote('');
      console.error('記録の読み込みエラー:', err);
      showError(err && err.code === 'revoked'
        ? '記録を表示できなくなりました。'
        : '記録を読み込めませんでした。ページを開き直してみてください。');
    });
  }

  function errorText(err) {
    const code = err && err.code;
    if (code === 'quota_exceeded') return '保存できる量がいっぱいです。いらない記録を消してから試してください。';
    if (code === 'invalid_argument') return 'このアカウントでは記録を保存できません。';
    if (code === 'resource_exhausted') return '保存が混み合っています。少し待ってからもう一度押してください。';
    return '保存できませんでした。電波を確認してもう一度押してください。';
  }

  async function withRetry(fn) {
    try { return await fn(); } catch (err) {
      if (err && err.code === 'unavailable') {
        await new Promise((r) => setTimeout(r, 600 + Math.random() * 800));
        return fn();
      }
      throw err;
    }
  }

  // ---------- 記録フォーム ----------
  const form = $('drink-form');
  let editing = null;          // 編集中の記録（新規なら null）
  let formRating = 0;
  let formTrigger = null;

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formKind() { return form.elements.kind.value || 'bottle'; }

  function typeOptions(kind) {
    if (kind === 'bottle') return BOTTLE_TYPES;
    if (kind === 'cocktail') return GLASS_TYPES;
    return CAN_TYPES;
  }

  function defaultColor(kind, type) {
    if (kind === 'cocktail') return (GLASS_TYPES[type] || GLASS_TYPES.rocks).liquid;
    const t = CAN_TYPES[type] || CAN_TYPES.other;
    return t.style === 'stripe' ? t.accent : t.base;
  }

  function fillTypeSelect(kind, value) {
    const sel = $('f-type');
    sel.replaceChildren();
    Object.entries(typeOptions(kind)).forEach(([key, t]) => {
      const o = el('option', null, t.label);
      o.value = key;
      sel.appendChild(o);
    });
    sel.value = value && typeOptions(kind)[value] ? value : Object.keys(typeOptions(kind))[0];
    $('f-type-label').textContent = kind === 'bottle' ? '瓶の種類' : kind === 'cocktail' ? 'グラス' : '缶の種類';
  }

  function onKindChange(keepType) {
    const kind = formKind();
    form.dataset.kind = kind;
    fillTypeSelect(kind, keepType);
    if (!$('f-use-color').checked) $('f-color').value = defaultColor(kind, $('f-type').value);
    updatePreview();
  }

  function renderStars() {
    const row = $('stars-row');
    row.replaceChildren();
    for (let i = 1; i <= 5; i++) {
      const b = el('button', i <= formRating ? 'star-btn on' : 'star-btn', '★');
      b.type = 'button';
      b.setAttribute('aria-label', `星${i}つ`);
      b.setAttribute('aria-pressed', String(i === formRating));
      b.addEventListener('click', () => { formRating = (formRating === i ? 0 : i); renderStars(); row.children[i - 1].focus(); });
      row.appendChild(b);
    }
    const note = el('span', 'count stars-clear', formRating ? `${formRating} / 5` : '未評価');
    row.appendChild(note);
  }

  function draftFromForm() {
    const f = form.elements;
    const kind = formKind();
    const d = {
      kind,
      name: f.name.value.trim(),
      date: $('f-year-only').checked ? (/^\d{4}$/.test(f.yearOnly.value) ? f.yearOnly.value : '') : (f.date.value || ''),
      place: f.place.value.trim(),
      rating: formRating,
      count: countOf({ count: f.count.value }),
      memo: f.memo.value.trim()
    };
    if (priceOf({ price: f.price.value }) != null) d.price = priceOf({ price: f.price.value });
    if (kind === 'bottle') d.type = f.type.value;
    if (kind === 'cocktail') {
      d.glass = f.type.value;
      d.base = f.base.value.trim();
      d.ingredients = f.ingredients.value.split('\n').map((x) => x.trim()).filter(Boolean);
    }
    if (kind === 'can') {
      d.type = f.type.value;
      d.flavor = f.flavor.value.trim();
      if (f.abv.value !== '' && Number.isFinite(Number(f.abv.value))) d.abv = Number(f.abv.value);
      d.size = Number(f.size.value) || 350;
    }
    if (kind !== 'bottle' && $('f-use-color').checked && HEX.test(f.color.value)) d.color = f.color.value;
    return d;
  }

  function updatePreview() {
    const d = draftFromForm();
    const box = $('form-preview');
    box.innerHTML = ART[d.kind](cleanDoc(d, 'preview') || {});
  }

  // 写真の選択状態
  const photo = { file: null, removed: false, url: '' };

  function setPhotoPreview(src) {
    $('f-photo-thumb').hidden = !src;
    if (src) $('f-photo-img').src = src; else $('f-photo-img').removeAttribute('src');
    $('f-photo-remove').hidden = !src;
    $('f-photo-btn-text').textContent = src ? '写真を変える' : '写真を選ぶ';
  }

  function resetPhoto(current) {
    if (photo.url) URL.revokeObjectURL(photo.url);
    photo.file = null; photo.removed = false; photo.url = '';
    $('f-photo').value = '';
    setPhotoPreview(current ? photoSrc(current) : '');
    const ok = !!assets;
    $('f-photo-actions').hidden = !ok;
    $('f-photo-note').textContent = ok
      ? '1枚まで。iPhoneでは、その場で撮るかカメラロールから選べます。撮影場所などの情報は消して保存します'
      : (current ? 'この画面では写真を変えられません' : 'この画面では写真を追加できません');
  }

  function presetPhoto(file) {
    if (!file || !assets) return;
    if (photo.url) URL.revokeObjectURL(photo.url);
    photo.file = file; photo.removed = false; photo.url = URL.createObjectURL(file);
    setPhotoPreview(photo.url);
    if (pin.url && pin.url !== photo.url) { URL.revokeObjectURL(pin.url); pin.url = ''; pin.file = null; }
  }

  $('f-photo').addEventListener('change', () => {
    const f = $('f-photo').files && $('f-photo').files[0];
    if (!f) return;
    if (photo.url) URL.revokeObjectURL(photo.url);
    photo.file = f; photo.removed = false; photo.url = URL.createObjectURL(f);
    setPhotoPreview(photo.url);
  });
  $('f-photo-remove').addEventListener('click', () => {
    if (photo.url) URL.revokeObjectURL(photo.url);
    photo.file = null; photo.url = ''; photo.removed = true;
    $('f-photo').value = '';
    setPhotoPreview('');
    $('f-photo-btn-text').focus && $('f-photo').focus();
  });

  // 長い辺を1600pxまでに縮めてJPEGにする（描き直すので撮影場所などの情報は残らない）
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1600;
        const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        c.toBlob((blob) => (blob ? resolve(blob) : reject({ code: 'decode' })), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject({ code: 'decode' }); };
      img.src = url;
    });
  }

  // 縮めて写真の置き場へ。失敗したら err.photo = true を付けて投げる
  async function uploadPhoto(file) {
    try {
      const blob = await shrinkPhoto(file);
      let r;
      try { r = await assets.upload(blob, { type: 'image/jpeg' }); } catch (err) {
        if (err && err.code === 'store_unavailable') { await new Promise((ok) => setTimeout(ok, 800)); r = await assets.upload(blob, { type: 'image/jpeg' }); } else throw err;
      }
      return r.id;
    } catch (err) {
      const e = err && typeof err === 'object' ? err : {};
      e.photo = true;
      throw e;
    }
  }

  function photoErrorText(err) {
    const code = err && err.code;
    if (code === 'decode') return 'この写真は読み込めませんでした。別の写真を選んでください。';
    if (code === 'too_large') return '写真が大きすぎます。別の写真を選んでください。';
    if (code === 'quota_or_state') return '写真の置き場がいっぱいです。いらない写真を外してから試してください。';
    if (code === 'rate_limited') return '続けて保存しすぎました。少し待ってからもう一度押してください。';
    return '写真を保存できませんでした。電波を確認してもう一度押してください。';
  }

  function openForm(item) {
    editing = item || null;
    formTrigger = document.activeElement;
    form.reset();
    const f = form.elements;
    $('form-error').hidden = true;
    $('f-name').removeAttribute('aria-invalid');
    $('form-title').textContent = editing ? '記録を直す' : '一杯を記録する';
    $('form-submit').textContent = editing ? '保存する' : '並べる';

    const kind = editing ? editing.kind : 'bottle';
    f.kind.value = kind;
    form.dataset.kind = kind;
    fillTypeSelect(kind, editing ? (kind === 'cocktail' ? editing.glass : editing.type) : null);
    f.name.value = editing ? editing.name : '';
    const yearOnly = !!(editing && /^\d{4}$/.test(editing.date || ''));
    $('f-year-only').checked = yearOnly;
    f.yearOnly.value = yearOnly ? editing.date : String(new Date().getFullYear());
    f.date.value = editing && !yearOnly ? (editing.date || '') : (editing ? '' : todayStr());
    syncYearOnly();
    f.place.value = editing ? editing.place : '';
    f.memo.value = editing ? editing.memo : '';
    f.count.value = String(editing ? countOf(editing) : 1);
    f.price.value = editing && priceOf(editing) != null ? String(priceOf(editing)) : '';
    f.base.value = editing && editing.base ? editing.base : '';
    f.ingredients.value = editing && editing.ingredients ? editing.ingredients.join('\n') : '';
    f.flavor.value = editing && editing.flavor ? editing.flavor : '';
    f.abv.value = editing && editing.abv != null ? editing.abv : '';
    f.size.value = editing && editing.size ? String(editing.size) : '350';
    const hasColor = !!(editing && editing.color);
    $('f-use-color').checked = hasColor;
    $('f-color').disabled = !hasColor;
    $('f-color').value = hasColor ? editing.color : defaultColor(kind, $('f-type').value);
    formRating = editing ? editing.rating : 0;
    resetPhoto(editing && editing.photo);
    renderStars();
    updatePreview();

    $('form-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    form.scrollTop = 0;
    $('f-name').focus();
  }

  function syncYearOnly() {
    const on = $('f-year-only').checked;
    $('f-date').hidden = on;
    $('f-year').hidden = !on;
  }

  function closeForm() {
    if ($('form-backdrop').hidden) return;
    $('form-backdrop').hidden = true;
    if ($('sheet-backdrop').hidden) document.body.style.overflow = '';
    const back = formTrigger && document.contains(formTrigger) && formTrigger.offsetParent !== null ? formTrigger : $('add-btn');
    if (back && !back.hidden) back.focus();
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'kind') onKindChange();
    else if (e.target.id === 'f-type' && !$('f-use-color').checked) { $('f-color').value = defaultColor(formKind(), e.target.value); updatePreview(); }
    else if (e.target.id === 'f-year-only') syncYearOnly();
    else if (e.target.id === 'f-use-color') {
      $('f-color').disabled = !e.target.checked;
      if (!e.target.checked) $('f-color').value = defaultColor(formKind(), $('f-type').value);
      updatePreview();
    } else updatePreview();
  });
  form.addEventListener('input', (e) => {
    if (e.target.id === 'f-name' && e.target.value.trim()) e.target.removeAttribute('aria-invalid');
    if (e.target.id === 'f-color') updatePreview();
  });

  let saving = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (saving || !db) return;
    const d = draftFromForm();
    if (!d.name) {
      $('f-name').setAttribute('aria-invalid', 'true');
      $('form-error').textContent = '名前を入れてください。';
      $('form-error').hidden = false;
      $('f-name').focus();
      return;
    }
    saving = true;
    const btn = $('form-submit');
    btn.disabled = true;
    $('form-error').hidden = true;
    const oldPhoto = editing && editing.photo ? editing.photo : null;
    let newPhoto = null;
    try {
      if (photo.file && assets) {
        btn.textContent = '写真を保存中…';
        newPhoto = await uploadPhoto(photo.file);
      }
      const keepPhoto = newPhoto || (photo.removed ? null : oldPhoto);
      if (keepPhoto) d.photo = keepPhoto;
      btn.textContent = '保存中…';
      const now = Date.now();
      const body = { ...d, createdAt: editing ? (editing.createdAt || now) : now, updatedAt: now };
      const ref = editing ? db.collection(COLL).doc(editing._id) : db.collection(COLL).doc();
      if (newPhoto) flashPin(ref.id);
      try {
        await withRetry(() => ref.set(body));
      } catch (err) {
        if (newPhoto && assets) assets.delete(newPhoto).catch(() => {});   // 記録に結べなかった写真は残さない
        throw err;
      }
      // 差し替えた・外した古い写真を片付ける
      if (oldPhoto && oldPhoto !== keepPhoto && assets) assets.delete(oldPhoto).catch((e) => console.warn('古い写真を消せませんでした', e));
      resetPhoto(null);
      const wasEditing = !!editing;
      if (!wasEditing) pageOf[d.kind] = null;
      editing = null;
      closeForm();
      if (wasEditing) closeSheet(false);
      setNote(wasEditing ? '直しました' : `「${d.name}」を並べました`);
      setTimeout(() => setNote(''), 3000);
      $('add-btn').focus();
    } catch (err) {
      console.error('保存エラー:', err);
      $('form-error').textContent = err && err.photo ? photoErrorText(err) : errorText(err);
      $('form-error').hidden = false;
      if (err && err.code === 'invalid_argument') { canWrite = false; $('add-btn').hidden = true; }
    } finally {
      saving = false;
      btn.disabled = false;
      btn.textContent = editing ? '保存する' : '並べる';
    }
  });

  $('form-close').addEventListener('click', closeForm);
  $('form-cancel').addEventListener('click', closeForm);
  $('form-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeForm(); });
  $('add-btn').addEventListener('click', () => openForm(null));

  // ---------- 詳細シートの編集・削除 ----------
  let deleteArmed = false;
  let deleteTimer = 0;
  function disarmDelete() {
    deleteArmed = false;
    clearTimeout(deleteTimer);
    const b = $('delete-btn');
    b.classList.remove('armed');
    b.textContent = '削除する';
  }

  // 回数を「いまの回数 + 1」で上書きする。同じ値を書くので、再送されても二重には増えない
  let pouring = false;
  $('one-more-btn').addEventListener('click', async () => {
    if (pouring || !currentItem || !currentItem._id || !db) return;
    const b = $('one-more-btn');
    const item = currentItem;
    const next = Math.min(countOf(item) + 1, 999);
    if (next === countOf(item)) return;
    pouring = true;
    b.setAttribute('aria-disabled', 'true');
    b.textContent = '注いでいます…';
    try {
      bumpedId = item._id;
      await withRetry(() => db.collection(COLL).doc(item._id).update({ count: next, updatedAt: Date.now() }));
      setNote(`「${item.name || '名前なし'}」${next}回目`);
      setTimeout(() => setNote(''), 3000);
    } catch (err) {
      console.error('もう一杯の保存エラー:', err);
      bumpedId = null;
      b.textContent = '保存できませんでした';
      setTimeout(() => { b.textContent = 'もう一杯'; }, 2500);
      return;
    } finally {
      pouring = false;
      b.removeAttribute('aria-disabled');
    }
    b.textContent = 'もう一杯';
  });

  $('edit-btn').addEventListener('click', () => {
    if (currentItem && currentItem._id) openForm(currentItem);
  });

  $('delete-btn').addEventListener('click', async () => {
    if (!currentItem || !currentItem._id || !db) return;
    const b = $('delete-btn');
    if (!deleteArmed) {
      deleteArmed = true;
      b.classList.add('armed');
      b.textContent = 'もう一度押すと削除';
      deleteTimer = setTimeout(disarmDelete, 4000);
      return;
    }
    clearTimeout(deleteTimer);
    b.disabled = true;
    const name = currentItem.name;
    const photoId = currentItem.photo;
    try {
      await withRetry(() => db.collection(COLL).doc(currentItem._id).delete());
      if (photoId && assets) assets.delete(photoId).catch((e) => console.warn('写真を消せませんでした', e));
      closeSheet(false);
      setNote(`「${name || '名前なし'}」を片付けました`);
      setTimeout(() => setNote(''), 3000);
      if (!$('add-btn').hidden) $('add-btn').focus();
    } catch (err) {
      console.error('削除エラー:', err);
      disarmDelete();
      b.textContent = '削除できませんでした';
    } finally {
      b.disabled = false;
    }
  });

  // ---------- 集計（黒板メニュー） ----------
  const STATS_HASH = '#stats';
  function statsOpen() { return location.hash === STATS_HASH; }

  function allEntries() {
    return [
      ...data.bottles.map((item) => ({ item, kind: 'bottle' })),
      ...data.cocktails.map((item) => ({ item, kind: 'cocktail' })),
      ...data.cans.map((item) => ({ item, kind: 'can' }))
    ];
  }

  // 「種類」の名前。瓶と缶の「その他」は分けて数える
  function kindGroupOf(item, kind) {
    if (kind === 'cocktail') return 'カクテル';
    const label = typeLabelOf(item, kind);
    if (label === 'その他') return kind === 'bottle' ? 'その他（瓶）' : 'その他（缶）';
    return label;
  }

  function tallyBy(entries, keyOf) {
    const m = new Map();
    entries.forEach((e) => {
      const k = keyOf(e);
      if (!k) return;
      m.set(k, (m.get(k) || 0) + countOf(e.item));
    });
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
  }

  function renderTallyList(host, rows, emptyText) {
    host.replaceChildren();
    if (!rows.length) { host.appendChild(el('li', 'board-empty', emptyText)); return; }
    const top = rows.slice(0, 5);
    const rest = rows.slice(5);
    const max = top[0][1];
    top.forEach(([name, n]) => {
      const li = el('li', 'tally-line');
      li.appendChild(el('span', 'tally-name', name));
      const track = el('span', 'tally-track');
      const fill = el('span', 'tally-fill');
      fill.style.width = `${Math.max(4, (n / max) * 100)}%`;
      track.appendChild(fill);
      li.appendChild(track);
      li.appendChild(el('span', 'tally-value', `${n}杯`));
      host.appendChild(li);
    });
    if (rest.length) {
      const sum = rest.reduce((s, r) => s + r[1], 0);
      host.appendChild(el('li', 'tally-rest', `ほか ${rest.length}つ・${sum}杯`));
    }
  }

  function renderRanking(entries) {
    const host = $('rank-list');
    host.replaceChildren();
    if (!entries.length) { host.appendChild(el('li', 'board-empty', 'まだ記録がありません')); return; }
    const top = entries.slice().sort((a, b) =>
      countOf(b.item) - countOf(a.item) ||
      clampRating(b.item.rating) - clampRating(a.item.rating) ||
      dateKey(b.item.date).localeCompare(dateKey(a.item.date))
    ).slice(0, 5);
    top.forEach(({ item, kind }, i) => {
      const li = el('li');
      const b = el('button', 'rank-line');
      b.type = 'button';
      b.setAttribute('aria-label', `${i + 1}位 ${item.name || '名前なし'} ${countOf(item)}回。詳細を見る`);
      b.appendChild(el('span', 'rank-no', String(i + 1)));
      const art = el('span', `rank-art is-${kind}`);
      art.innerHTML = ART[kind](item);
      b.appendChild(art);
      b.appendChild(el('span', 'rank-name', item.name || '名前なし'));
      b.appendChild(el('span', 'leader'));
      b.appendChild(el('span', 'rank-count', `${countOf(item)}回`));
      b.addEventListener('click', () => openSheet(item, kind, b));
      li.appendChild(b);
      host.appendChild(li);
    });
  }

  // 月ごとの杯数。日付が年だけ（または無し）の記録は「日にち不明」として別に数える
  function monthData(entries) {
    const byMonth = new Map();
    const unknownByYear = new Map();
    let unknown = 0, refills = 0;
    entries.forEach(({ item }) => {
      refills += countOf(item) - 1;
      const d = String(item.date || '').trim();
      const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(d);
      if (m) {
        const k = `${m[1]}-${m[2].padStart(2, '0')}`;
        byMonth.set(k, (byMonth.get(k) || 0) + 1);
      } else {
        unknown += 1;
        const y = /^\d{4}$/.test(d) ? `${d}年` : '年も不明';
        unknownByYear.set(y, (unknownByYear.get(y) || 0) + 1);
      }
    });
    const months = [];
    if (byMonth.size) {
      const keys = [...byMonth.keys()].sort();
      let [y, mo] = keys[0].split('-').map(Number);
      const [ey, em] = keys[keys.length - 1].split('-').map(Number);
      while (y < ey || (y === ey && mo <= em)) {
        const k = `${y}-${String(mo).padStart(2, '0')}`;
        months.push({ y, m: mo, key: k, n: byMonth.get(k) || 0 });
        mo += 1;
        if (mo > 12) { mo = 1; y += 1; }
      }
    }
    return { months, unknown, unknownByYear: [...unknownByYear.entries()].sort(), refills };
  }

  function niceTicks(max) {
    const step = max <= 5 ? 1 : Math.ceil(max / 4);
    const top = Math.max(step, Math.ceil(max / step) * step);
    const ticks = [];
    for (let v = 0; v <= top; v += step) ticks.push(v);
    return { ticks, top };
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, text) {
    const n = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs || {}).forEach(([k, v]) => n.setAttribute(k, v));
    if (text != null) n.textContent = text;
    return n;
  }

  function renderMonthChart(md) {
    const host = $('month-chart');
    host.replaceChildren();
    if (!md.months.length) {
      host.appendChild(el('p', 'board-empty', '日付のある記録がまだありません'));
      return;
    }
    const n = md.months.length;
    const padL = 30, padR = 10, padT = 22, padB = 40, plotH = 150;
    const avail = Math.max(240, host.clientWidth || 600);
    const colW = Math.max(30, Math.min(96, (avail - padL - padR) / n));
    const W = Math.round(padL + padR + colW * n);
    const H = padT + plotH + padB;
    const barW = Math.min(22, colW * 0.5);
    const max = Math.max(...md.months.map((x) => x.n));
    const { ticks, top } = niceTicks(max);
    const yOf = (v) => padT + plotH - (v / top) * plotH;

    const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img',
      'aria-label': `月ごとの杯数。いちばん多いのは${max}杯` });

    ticks.forEach((v) => {
      const y = yOf(v);
      svg.appendChild(svgEl('line', { x1: padL, x2: W - padR, y1: y, y2: y, class: v === 0 ? 'chart-base' : 'chart-grid' }));
      svg.appendChild(svgEl('text', { x: padL - 8, y: y + 4, 'text-anchor': 'end', class: 'chart-tick' }, String(v)));
    });

    const tip = el('div', 'chart-tip');
    tip.hidden = true;

    md.months.forEach((mo, i) => {
      const cx = padL + colW * i + colW / 2;
      const y = yOf(mo.n), h = padT + plotH - y;
      const g = svgEl('g', { class: 'chart-col', tabindex: '0', role: 'listitem',
        'aria-label': `${mo.y}年${mo.m}月 ${mo.n}杯` });
      g.appendChild(svgEl('rect', { x: cx - colW / 2, y: padT, width: colW, height: plotH, class: 'chart-hit' }));
      if (mo.n > 0) {
        const r = Math.min(4, h, barW / 2);
        const x0 = cx - barW / 2, x1 = cx + barW / 2, yb = padT + plotH;
        g.appendChild(svgEl('path', { class: 'chart-bar',
          d: `M${x0} ${yb} V${y + r} Q${x0} ${y} ${x0 + r} ${y} H${x1 - r} Q${x1} ${y} ${x1} ${y + r} V${yb} Z` }));
      }
      if (mo.n === max) {
        g.appendChild(svgEl('text', { x: cx, y: y - 7, 'text-anchor': 'middle', class: 'chart-value' }, `${mo.n}`));
      }
      g.appendChild(svgEl('text', { x: cx, y: padT + plotH + 17, 'text-anchor': 'middle', class: 'chart-month' }, `${mo.m}月`));
      if (i === 0 || mo.m === 1) {
        g.appendChild(svgEl('text', { x: cx, y: padT + plotH + 33, 'text-anchor': 'middle', class: 'chart-year' }, `${mo.y}`));
      }
      const show = () => {
        tip.textContent = `${mo.y}年${mo.m}月　${mo.n}杯`;
        tip.hidden = false;
        tip.style.left = `${cx}px`;
        tip.style.top = `${Math.max(0, y - 8)}px`;
        svg.querySelectorAll('.chart-col.on').forEach((c) => c.classList.remove('on'));
        g.classList.add('on');
      };
      const hide = () => { tip.hidden = true; g.classList.remove('on'); };
      g.addEventListener('pointerenter', show);
      g.addEventListener('pointerdown', show);
      g.addEventListener('pointerleave', hide);
      g.addEventListener('focus', show);
      g.addEventListener('blur', hide);
      svg.appendChild(g);
    });
    svg.setAttribute('role', 'list');

    const scroller = el('div', 'chart-scroll');
    const inner = el('div', 'chart-inner');
    inner.style.width = `${W}px`;
    inner.append(svg, tip);
    scroller.appendChild(inner);
    host.appendChild(scroller);
    // いちばん新しい月が見えるように
    scroller.scrollLeft = scroller.scrollWidth;
  }

  function renderMonthSide(md) {
    const side = $('month-side');
    side.replaceChildren();
    const unk = el('div', 'side-stat');
    unk.appendChild(el('span', 'side-label', '日にち不明'));
    unk.appendChild(el('span', 'side-num', `${md.unknown}杯`));
    if (md.unknownByYear.length) unk.appendChild(el('span', 'side-sub', md.unknownByYear.map(([y, n]) => `${y} ${n}杯`).join('・')));
    side.appendChild(unk);
    const ref = el('div', 'side-stat');
    ref.appendChild(el('span', 'side-label', 'おかわり'));
    ref.appendChild(el('span', 'side-num', `${md.refills}杯`));
    ref.appendChild(el('span', 'side-sub', '2回目以降の分。飲んだ日は記録していないので月には入れていません'));
    side.appendChild(ref);

    const table = $('month-table');
    table.replaceChildren();
    const head = el('tr');
    head.append(el('th', null, '月'), el('th', null, '杯数'));
    const thead = el('thead'); thead.appendChild(head);
    const tbody = el('tbody');
    md.months.forEach((mo) => {
      const tr = el('tr');
      tr.append(el('td', null, `${mo.y}年${mo.m}月`), el('td', null, `${mo.n}杯`));
      tbody.appendChild(tr);
    });
    md.unknownByYear.forEach(([y, n]) => {
      const tr = el('tr', 'unknown-row');
      tr.append(el('td', null, `${y}（日にち不明）`), el('td', null, `${n}杯`));
      tbody.appendChild(tr);
    });
    table.append(thead, tbody);
  }

  function renderTally(entries) {
    const host = $('stats-tally');
    host.replaceChildren();
    const total = entries.reduce((s, e) => s + countOf(e.item), 0);
    const fives = entries.filter((e) => clampRating(e.item.rating) === 5).length;
    [['これまで', `${total}`, '杯'], ['お酒の種類', `${entries.length}`, '種'], ['殿堂入り', `${fives}`, '杯']].forEach(([label, num, unit]) => {
      const d = el('div', 'tally-stat');
      d.appendChild(el('span', 'tally-label', label));
      const v = el('span', 'tally-num', num);
      v.appendChild(el('small', null, unit));
      d.appendChild(v);
      host.appendChild(d);
    });
  }

  // 殿堂入りの棚。瓶・グラス・缶の幅が違うので、幅を足しながら段に分ける
  function renderHall(entries) {
    const host = $('hall-shelf');
    const list = entries.filter((e) => clampRating(e.item.rating) === 5)
      .sort((a, b) => dateKey(a.item.date).localeCompare(dateKey(b.item.date)) || (a.item.createdAt || 0) - (b.item.createdAt || 0));
    $('hall-count').textContent = `${list.length}杯`;
    const small = window.matchMedia('(max-width: 480px)').matches;
    const pad = small ? 8 : 12;
    const gap = cssPx('--gap');
    const width = Math.max(120, host.clientWidth - pad * 2);
    const slotOf = { bottle: cssPx('--slot'), cocktail: cssPx('--glass-slot'), can: cssPx('--can-slot') };
    const rows = [];
    let row = [], used = 0;
    list.forEach((e) => {
      const w = slotOf[e.kind];
      if (row.length && used + gap + w > width) { rows.push(row); row = []; used = 0; }
      used += (row.length ? gap : 0) + w;
      row.push(e);
    });
    if (row.length) rows.push(row);
    if (!rows.length) rows.push([]);
    host.replaceChildren();
    rows.forEach((r) => {
      const shelf = el('div', 'shelf');
      if (!r.length) shelf.appendChild(el('p', 'shelf-empty', '★5をつけた一杯がここに並びます'));
      r.forEach(({ item, kind }) => shelf.appendChild(makeItem(item, kind)));
      host.appendChild(shelf);
    });
  }

  let hallWidth = 0;
  function renderStats() {
    if (!statsOpen()) return;
    const entries = allEntries();
    $('stats-sample').hidden = !entries.some((e) => e.item.sample);
    renderTally(entries);
    renderRanking(entries);
    renderTallyList($('base-list'), tallyBy(entries.filter((e) => e.kind === 'cocktail'), (e) => String(e.item.base || '').trim()), 'カクテルの記録がまだありません');
    renderTallyList($('type-list'), tallyBy(entries, (e) => kindGroupOf(e.item, e.kind)), 'まだ記録がありません');
    const md = monthData(entries);
    renderMonthChart(md);
    renderMonthSide(md);
    renderHall(entries);
    hallWidth = $('hall-shelf').clientWidth;
  }

  // ---------- 画面の切り替え：店内（#lobby）・棚（#shelf）・集計（#stats） ----------
  const VIEWS = {
    lobby:    { title: '店内', back: { label: '‹ 入口', to: 'entrance' }, jumps: [] },
    shelf:    { title: '酒棚・カウンター・冷蔵庫', back: { label: '‹ 店内', to: 'lobby' }, jumps: [{ label: '黒板メニュー', to: 'stats' }, { label: 'レジ', to: 'register' }] },
    stats:    { title: '黒板メニュー', back: { label: '‹ 店内', to: 'lobby' }, jumps: [{ label: 'カウンター席', to: 'shelf' }, { label: 'レジ', to: 'register' }] },
    register: { title: 'レジ', back: { label: '‹ 店内', to: 'lobby' }, jumps: [{ label: 'カウンター席', to: 'shelf' }, { label: '黒板メニュー', to: 'stats' }] },
    photos:   { title: 'コルク板', back: { label: '‹ 店内', to: 'lobby' }, jumps: [{ label: 'カウンター席', to: 'shelf' }] }
  };

  function currentView() {
    const h = location.hash.replace('#', '');
    return h === 'shelf' || h === 'stats' || h === 'register' || h === 'photos' ? h : 'lobby';
  }

  function go(view) {
    if (view === 'entrance') { document.dispatchEvent(new CustomEvent('marron:show-entrance')); return; }
    if (currentView() === view && location.hash === `#${view}`) return;
    location.hash = view;
  }

  let navMoved = false;
  function route() {
    const view = currentView();
    const v = VIEWS[view];
    document.body.dataset.view = view;
    $('lobby-view').hidden = view !== 'lobby';
    $('stats-view').hidden = view !== 'stats';
    $('register-view').hidden = view !== 'register';
    $('photos-view').hidden = view !== 'photos';
    $('nav-back').textContent = v.back.label;
    $('nav-back').setAttribute('aria-label', v.back.to === 'entrance' ? '入口に戻る' : '店内に戻る');
    $('nav-title').textContent = v.title;
    const jumps = $('nav-jumps');
    jumps.replaceChildren();
    v.jumps.forEach((j) => {
      const b = el('button', 'text-btn nav-jump', `${j.label} ›`);
      b.type = 'button';
      b.setAttribute('aria-label', `${j.label}へ`);
      b.addEventListener('click', () => go(j.to));
      jumps.appendChild(b);
    });
    if (view === 'stats') renderStats();
    else if (view === 'register') renderRegister();
    else if (view === 'photos') renderPhotos();
    else if (view === 'shelf') render();   // 隠れていた棚の幅を測り直す
    else renderLobby();
    if (navMoved) { navMoved = false; $('nav-back').focus({ preventScroll: true }); }
  }
  window.addEventListener('hashchange', () => { navMoved = true; route(); window.scrollTo(0, 0); });

  $('nav-back').addEventListener('click', () => go(VIEWS[currentView()].back.to));
  $('lobby-register').addEventListener('click', () => go('register'));
  $('lobby-cork').addEventListener('click', () => go('photos'));
  $('lobby-board').addEventListener('click', () => go('stats'));
  $('lobby-seats').addEventListener('click', () => go('shelf'));
  // 入口から入ったら店内へ
  document.addEventListener('marron:entered', () => { if (currentView() !== 'lobby' || location.hash) go('lobby'); });

  // 店内：黒板にはランキングの上位3つ（自分の記録がまだなければ「準備中」）、棚とカウンターには最近の瓶とグラス
  function renderLobby() {
    const entries = allEntries().filter((e) => !e.item.sample);
    const body = $('lobby-board-body');
    body.replaceChildren();
    if (!entries.length) {
      body.appendChild(el('span', 'lb-prep', '準備中'));
      body.appendChild(el('span', 'lb-sub', '最初の一杯を記録すると、ここにランキングが出ます'));
    } else {
      const top = entries.slice().sort((a, b) =>
        countOf(b.item) - countOf(a.item) ||
        clampRating(b.item.rating) - clampRating(a.item.rating) ||
        dateKey(b.item.date).localeCompare(dateKey(a.item.date))
      ).slice(0, 3);
      const ol = el('span', 'lb-rank');
      top.forEach(({ item }, i) => {
        const line = el('span', 'lb-line');
        line.appendChild(el('span', 'lb-no', String(i + 1)));
        line.appendChild(el('span', 'lb-name', item.name || '名前なし'));
        line.appendChild(el('span', 'lb-count', `×${countOf(item)}`));
        ol.appendChild(line);
      });
      body.appendChild(ol);
    }

    const bottles = data.bottles.slice(-4);
    const left = $('lobby-bottles-left'), right = $('lobby-bottles-right');
    left.replaceChildren(); right.replaceChildren();
    bottles.forEach((item, i) => {
      const s = el('span', 'mini-bottle');
      s.innerHTML = bottleSVG(item);
      left.appendChild(s);
    });
    // コルク板には最近の写真を3枚まで
    const face = $('lobby-cork-face');
    face.replaceChildren();
    const withPhoto = photoEntries().slice(0, 3);
    if (!withPhoto.length) {
      face.appendChild(el('span', 'cork-memo', 'PHOTOS'));
    }
    withPhoto.forEach(({ item }, i) => {
      const card = el('span', `mini-polaroid p${i}`);
      const im = document.createElement('img');
      im.src = photoSrc(item.photo);
      im.alt = '';
      im.loading = 'lazy';
      im.decoding = 'async';
      card.appendChild(im);
      face.appendChild(card);
    });

    const glasses = $('lobby-glasses');
    glasses.replaceChildren();
    data.cocktails.slice(-3).forEach((item) => {
      const s = el('span', 'mini-glass');
      s.innerHTML = glassSVG(item);
      glasses.appendChild(s);
    });
  }

  // ---------- コルク板：写真の一覧 ----------
  function photoEntries() {
    return allEntries().filter((e) => e.item.photo)
      .sort((a, b) => dateKey(b.item.date).localeCompare(dateKey(a.item.date)) || (b.item.createdAt || 0) - (a.item.createdAt || 0));
  }

  // 写真ごとに決まった傾き（並べ直しても同じ角度になるように）
  function tiltOf(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
    return ((Math.abs(h) % 9) - 4) * 0.9;
  }

  function renderPhotos() {
    if (currentView() !== 'photos') return;
    const list = photoEntries();
    $('photos-count').textContent = `${list.length}枚`;
    $('pin-bar').hidden = !(assets && canWrite && db);
    const wall = $('photo-wall');
    wall.replaceChildren();
    if (!list.length) {
      const li = el('li', 'cork-note');
      li.appendChild(el('span', 'pin'));
      li.appendChild(el('strong', null, 'まだ写真がありません'));
      li.appendChild(el('span', null, canWrite ? '記録の「写真」から1枚選ぶと、ここに貼られます' : '写真のある記録がここに貼られます'));
      wall.appendChild(li);
      return;
    }
    list.forEach(({ item, kind }) => {
      const li = el('li', 'photo-item');
      const b = el('button', 'polaroid');
      b.type = 'button';
      b.style.setProperty('--tilt', `${tiltOf(item._id || item.photo)}deg`);
      b.setAttribute('aria-label', `${item.name || '名前なし'}の写真。詳細を見る`);
      b.appendChild(el('span', 'pin'));
      const frame = el('span', 'polaroid-img');
      const im = document.createElement('img');
      im.src = photoSrc(item.photo);
      im.alt = '';
      im.loading = 'lazy';
      im.decoding = 'async';
      im.onerror = () => { frame.classList.add('missing'); };
      frame.appendChild(im);
      b.appendChild(frame);
      b.appendChild(el('span', 'polaroid-name', item.name || '名前なし'));
      if (item.date) b.appendChild(el('span', 'polaroid-date', shortDate(item.date)));
      b.addEventListener('click', () => openSheet(item, kind, b));
      if (item._id && item._id === pinned.id && Date.now() < pinned.until) {
        // 貼ったばかりの写真：上から落ちてきてピンで留まる
        const elapsed = PIN_MS - (pinned.until - Date.now());
        b.classList.add('just-pinned');
        b.style.setProperty('--elapsed', `${-Math.max(0, elapsed)}ms`);
        if (!pinned.scrolled) {
          pinned.scrolled = true;
          requestAnimationFrame(() => b.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
        }
      }
      li.appendChild(b);
      wall.appendChild(li);
    });
  }

  // ---------- コルク板から写真を貼る ----------
  const PIN_MS = 1300;
  const pinned = { id: null, until: 0, scrolled: false };
  function flashPin(id) { pinned.id = id; pinned.until = Date.now() + PIN_MS + 400; pinned.scrolled = false; }

  const pin = { file: null, url: '', target: null, busy: false };

  function pinCandidates() {
    return allEntries().filter((e) => e.item._id);
  }

  function pinRow(entry) {
    const { item, kind } = entry;
    const li = el('li');
    const b = el('button', 'pin-row');
    b.type = 'button';
    const thumb = el('span', item.photo ? 'pin-row-thumb has-photo' : `pin-row-thumb rank-art is-${kind}`);
    if (item.photo) {
      const im = document.createElement('img');
      im.src = photoSrc(item.photo); im.alt = ''; im.loading = 'lazy';
      thumb.appendChild(im);
    } else {
      thumb.innerHTML = ART[kind](item);
    }
    b.appendChild(thumb);
    const mid = el('span', 'pin-row-mid');
    mid.appendChild(el('span', 'pin-row-name', item.name || '名前なし'));
    mid.appendChild(el('span', 'pin-row-sub', [kind === 'cocktail' ? 'カクテル' : typeLabelOf(item, kind), shortDate(item.date), item.place].filter(Boolean).join('・')));
    b.appendChild(mid);
    if (item.photo) b.appendChild(el('span', 'pin-row-badge', '写真あり'));
    b.setAttribute('aria-label', `${item.name || '名前なし'}に貼る${item.photo ? '（写真あり。入れ替えの確認が出ます）' : ''}`);
    b.addEventListener('click', () => choosePinTarget(entry));
    li.appendChild(b);
    return li;
  }

  function renderPinLists() {
    const q = $('pin-q').value.trim().toLowerCase();
    const all = pinCandidates().filter(({ item }) => !q || `${item.name || ''} ${item.place || ''}`.toLowerCase().includes(q));
    const byNew = (a, b) => dateKey(b.item.date).localeCompare(dateKey(a.item.date)) || (b.item.createdAt || 0) - (a.item.createdAt || 0);
    const without = all.filter((e) => !e.item.photo).sort(byNew);
    const withPhoto = all.filter((e) => e.item.photo).sort(byNew);
    const host = $('pin-lists');
    host.replaceChildren();
    const group = (title, list) => {
      if (!list.length) return;
      const sec = el('section', 'pin-group');
      sec.appendChild(el('h4', null, `${title}（${list.length}）`));
      const ul = el('ul', 'pin-list');
      list.forEach((e) => ul.appendChild(pinRow(e)));
      sec.appendChild(ul);
      host.appendChild(sec);
    };
    group('写真のないお酒', without);
    group('写真があるお酒', withPhoto);
    if (!all.length) host.appendChild(el('p', 'photo-note', q ? `「${$('pin-q').value.trim()}」に合うお酒がありません。「新しく記録する」から始められます` : 'まだ記録がありません。「新しく記録する」から始められます'));
  }

  function openPin(file) {
    if (pin.url) URL.revokeObjectURL(pin.url);
    pin.file = file; pin.url = URL.createObjectURL(file); pin.target = null; pin.busy = false;
    $('pin-img').src = pin.url;
    $('pin-q').value = '';
    $('pin-error').hidden = true;
    $('pin-choose').hidden = false;
    $('pin-confirm').hidden = true;
    renderPinLists();
    $('pin-backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    $('pin-sheet').scrollTop = 0;
    $('pin-q').focus({ preventScroll: true });
  }

  function closePin(keepFile) {
    if ($('pin-backdrop').hidden) return;
    $('pin-backdrop').hidden = true;
    if (!keepFile && pin.url) URL.revokeObjectURL(pin.url);
    if (!keepFile) { pin.file = null; pin.url = ''; }
    pin.target = null;
    $('pin-file').value = '';
    if ($('sheet-backdrop').hidden && $('form-backdrop').hidden) document.body.style.overflow = '';
    $('pin-file').focus({ preventScroll: true });
  }

  function choosePinTarget(entry) {
    if (pin.busy) return;
    pin.target = entry;
    if (entry.item.photo) {
      $('pin-confirm-text').textContent = `「${entry.item.name || '名前なし'}」にはもう写真があります。写真を入れ替えますか？`;
      $('pin-old-img').src = photoSrc(entry.item.photo);
      $('pin-new-img').src = pin.url;
      $('pin-choose').hidden = true;
      $('pin-confirm').hidden = false;
      $('pin-confirm-no').focus();
    } else {
      attachPin();
    }
  }

  async function attachPin() {
    const entry = pin.target;
    if (!entry || pin.busy || !pin.file || !assets || !db) return;
    pin.busy = true;
    $('pin-error').hidden = true;
    $('pin-sheet').classList.add('busy');
    $('pin-note').textContent = '写真を貼っています…';
    const oldPhoto = entry.item.photo || null;
    let newPhoto = null;
    try {
      newPhoto = await uploadPhoto(pin.file);
      flashPin(entry.item._id);
      try {
        await withRetry(() => db.collection(COLL).doc(entry.item._id).update({ photo: newPhoto, updatedAt: Date.now() }));
      } catch (err) {
        assets.delete(newPhoto).catch(() => {});
        pinned.id = null;
        throw err;
      }
      if (oldPhoto && oldPhoto !== newPhoto) assets.delete(oldPhoto).catch((e) => console.warn('古い写真を消せませんでした', e));
      closePin();
      $('pin-note').textContent = `「${entry.item.name || '名前なし'}」に貼りました`;
      setTimeout(() => { $('pin-note').textContent = ''; }, 3000);
    } catch (err) {
      console.error('写真を貼れませんでした:', err);
      $('pin-note').textContent = '';
      $('pin-error').textContent = err && err.photo ? photoErrorText(err) : errorText(err);
      $('pin-error').hidden = false;
      $('pin-choose').hidden = false;
      $('pin-confirm').hidden = true;
    } finally {
      pin.busy = false;
      $('pin-sheet').classList.remove('busy');
    }
  }

  $('pin-file').addEventListener('change', () => {
    const f = $('pin-file').files && $('pin-file').files[0];
    if (f) openPin(f);
  });
  $('pin-q').addEventListener('input', renderPinLists);
  $('pin-close').addEventListener('click', () => closePin());
  $('pin-backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget && !pin.busy) closePin(); });
  $('pin-confirm-no').addEventListener('click', () => {
    pin.target = null;
    $('pin-confirm').hidden = true;
    $('pin-choose').hidden = false;
    $('pin-q').focus({ preventScroll: true });
  });
  $('pin-confirm-yes').addEventListener('click', attachPin);
  $('pin-new').addEventListener('click', () => {
    const file = pin.file;
    closePin(true);
    openForm(null);
    presetPhoto(file);
  });

  // ---------- レジ：お店ごとの記録と使ったお金 ----------
  const NO_PLACE = '場所なし';
  let openShop = null;   // 開いているお店の名前

  function lineItem(label, value, cls) {
    const li = el('li', `rc-line${cls ? ` ${cls}` : ''}`);
    li.appendChild(el('span', 'rc-label', label));
    li.appendChild(el('span', 'leader'));
    li.appendChild(el('span', 'rc-value', value));
    return li;
  }

  function renderRegister() {
    if (currentView() !== 'register') return;
    const entries = allEntries();
    $('register-sample').hidden = !entries.some((e) => e.item.sample);

    const priced = entries.filter((e) => priceOf(e.item) != null);
    const unpriced = entries.length - priced.length;
    const total = priced.reduce((s, e) => s + priceOf(e.item) * countOf(e.item), 0);
    const cups = priced.reduce((s, e) => s + countOf(e.item), 0);

    const d = new Date();
    $('rc-meta').textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}　記録 ${entries.length}件`;
    $('rc-total').textContent = yen(total);
    $('rc-total-note').textContent = priced.length
      ? `値段が入っている ${priced.length}件・${cups}杯ぶん${unpriced ? `。値段が空欄の ${unpriced}件は入れていません` : ''}`
      : (entries.length ? '値段が入っている記録がまだありません。記録の「1杯の値段」を入れると計算します' : 'まだ記録がありません');

    // 月ごと（1杯目だけ。おかわり分と日にち不明は別の行）
    const months = new Map();
    let unknown = 0, refills = 0;
    priced.forEach(({ item }) => {
      const p = priceOf(item);
      refills += p * (countOf(item) - 1);
      const m = /^(\d{4})-(\d{1,2})-\d{1,2}$/.exec(String(item.date || ''));
      if (m) {
        const k = `${m[1]}-${m[2].padStart(2, '0')}`;
        months.set(k, (months.get(k) || 0) + p);
      } else unknown += p;
    });
    const ml = $('rc-months');
    ml.replaceChildren();
    [...months.keys()].sort().forEach((k) => {
      const [y, mo] = k.split('-');
      ml.appendChild(lineItem(`${y}年${Number(mo)}月`, yen(months.get(k))));
    });
    if (unknown) ml.appendChild(lineItem('日にち不明', yen(unknown), 'sub'));
    if (refills) ml.appendChild(lineItem('おかわり分（2回目以降）', yen(refills), 'sub'));
    if (!ml.children.length) ml.appendChild(el('li', 'rc-empty', '—'));

    // お店ごと
    const shops = new Map();
    entries.forEach((e) => {
      const name = String(e.item.place || '').trim() || NO_PLACE;
      if (!shops.has(name)) shops.set(name, { name, cups: 0, amount: 0, priced: 0, list: [] });
      const s = shops.get(name);
      const n = countOf(e.item), p = priceOf(e.item);
      s.cups += n;
      if (p != null) { s.amount += p * n; s.priced += 1; }
      s.list.push(e);
    });
    const list = [...shops.values()].sort((a, b) =>
      b.amount - a.amount || b.cups - a.cups ||
      (a.name === NO_PLACE) - (b.name === NO_PLACE) || a.name.localeCompare(b.name, 'ja'));
    if (openShop && !shops.has(openShop)) openShop = null;

    const host = $('rc-shops');
    host.replaceChildren();
    if (!list.length) host.appendChild(el('li', 'rc-empty', 'まだ記録がありません'));
    list.forEach((s, i) => {
      const li = el('li', 'rc-shop');
      const btn = el('button', 'rc-shop-btn');
      btn.type = 'button';
      const open = s.name === openShop;
      btn.setAttribute('aria-expanded', String(open));
      const panelId = `rc-shop-panel-${i}`;
      btn.setAttribute('aria-controls', panelId);
      btn.appendChild(el('span', 'rc-shop-name', s.name));
      btn.appendChild(el('span', 'rc-shop-cups', `${s.cups}杯`));
      btn.appendChild(el('span', 'rc-shop-amount', s.priced ? yen(s.amount) : '—'));
      btn.appendChild(el('span', 'rc-chevron'));
      btn.addEventListener('click', () => {
        openShop = open ? null : s.name;
        renderRegister();
        const again = $('rc-shops').querySelector(`[aria-controls="${panelId}"]`);
        if (again) again.focus({ preventScroll: true });
      });
      li.appendChild(btn);

      const panel = el('ul', 'rc-drinks');
      panel.id = panelId;
      panel.hidden = !open;
      if (open) {
        s.list.slice().sort((a, b) => dateKey(a.item.date).localeCompare(dateKey(b.item.date)))
          .forEach(({ item, kind }) => {
            const row = el('li');
            const b = el('button', 'rc-drink');
            b.type = 'button';
            const art = el('span', `rank-art is-${kind}`);
            art.innerHTML = ART[kind](item);
            b.appendChild(art);
            const mid = el('span', 'rc-drink-mid');
            mid.appendChild(el('span', 'rc-drink-name', item.name || '名前なし'));
            const p = priceOf(item), n = countOf(item);
            mid.appendChild(el('span', 'rc-drink-sub', p != null ? `${yen(p)} × ${n}回` : `${n}回・値段なし`));
            b.appendChild(mid);
            b.appendChild(el('span', 'rc-drink-amount', p != null ? yen(p * n) : '—'));
            b.setAttribute('aria-label', `${item.name || '名前なし'}、${n}回、${p != null ? yen(p * n) : '値段なし'}。詳細を見る`);
            b.addEventListener('click', () => openSheet(item, kind, b));
            row.appendChild(b);
            panel.appendChild(row);
          });
        if (s.priced < s.list.length) panel.appendChild(el('li', 'rc-note rc-unpriced', `値段が空欄の ${s.list.length - s.priced}件は金額に入れていません`));
      }
      li.appendChild(panel);
      host.appendChild(li);
    });
  }

  // ---------- 読み込み ----------
  async function load() {
    renderGuide();
    await loadSamples();
    if (!dbDocs) applyData();
    connect();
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
    resizeTimer = setTimeout(() => {
      if (statsOpen()) { if ($('hall-shelf').clientWidth !== hallWidth) renderStats(); return; }
      if (currentView() === 'shelf' && perRowsNow() !== lastLayout) render();
    }, 120);
  });

  route();
  load();
})();
