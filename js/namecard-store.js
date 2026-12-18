/* ネームカードの保存（拾い表 pickup.html とネームカード namecard.html の両方が読み込む）
 * localStorage キー mycad.namecard.v1
 *   layout  … 用紙上の配置（mm）。全シート共通。取付場所なしのとき使う
 *   layoutP … 取付場所ありのときの配置（カードの上の隙間に取付場所を書く。font2 = 取付場所の文字の大きさ）
 *   place   … 取付場所を入れるか（true で layoutP を使う）
 *   sheets … { [シートid]: {id, pj:拾い表の物件id(白紙シートは ''), label, cards:[文字], places:[取付場所], edited, fg, bg, pages, updated} }
 *            places[i] は cards[i] の取付場所（「LDK　入口横」= 拾い表の 場所＋全角スペース＋位置）
 *            拾い表の物件のシートは id = 物件id
 *   last   … 最後に開いたシート
 * 拾い表の「書き出し」JSON には namecards としてこのまま入る。
 */
(() => {
  const KEY = 'mycad.namecard.v1';
  const PAPER = { w: 182, h: 257, name: 'B5縦' };   // JIS B5
  /* 初期値はパナソニックのネームカード印刷ツール（フリー各1枚）を画面の定規で測った概算。
   * 余白は 5列×15段 が用紙の中央に来る値（左 (182-146)/2=18、上 (257-249)/2=4）
   * 12/17 試し刷りで幅を 24→26mm に（ピッチ 30mm のまま、カードの間を 6→4mm に詰める） */
  const LAYOUT_DEF = { w: 26, h: 11, cols: 5, rows: 15, px: 30, py: 17, ml: 18, mt: 4, font: 4, bold: false };
  const LAYOUT_V = 2;   // 初期値を変えたら上げる。前の初期値のまま保存されていた寸法は新しい初期値に置き換える
  const OLD_DEFS = { 1: { w: 24, ml: 19 } };
  /* 取付場所あり（12/18）: 列と段を1つずつ減らし、カードの間を広げる。
   * 横: 左右の余白 18mm のまま 4列 → ピッチ (146-26)/3 = 40mm
   * 縦: 14段・ピッチ 18mm（隙間 7mm）。最上段の上にも取付場所の隙間を取り、全体（隙間7+13×18+11=252mm）を用紙の上下中央に → 上余白 2.5+7 = 9.5mm */
  const LAYOUT_P_DEF = { w: 26, h: 11, cols: 4, rows: 14, px: 40, py: 18, ml: 18, mt: 9.5, font: 4, bold: false, font2: 4.5 };
  /* 取付場所ありの配置も同じ仕組み（12/18 取付場所の文字 3→4.5mm） */
  const LAYOUT_P_V = 2;
  const OLD_P_DEFS = { 1: { font2: 3 } };
  const FG = [['black', '黒', '#000000'], ['white', '白', '#ffffff'], ['gray', 'グレー', '#7f7f7f'], ['beige', 'ベージュ', '#c9b48a']];
  const BG = [['white', '白', '#ffffff'], ['gray', 'グレー', '#a6a6a6'], ['beige', 'ベージュ', '#e8dcc3'], ['rikyu', '利休', '#8c8763'], ['dark', '濃グレー', '#4d4d4d']];

  function norm(d) {
    d = d && typeof d === 'object' ? d : {};
    const sheets = {};
    if (d.sheets && typeof d.sheets === 'object') for (const [k, s] of Object.entries(d.sheets)) {
      if (!s || typeof s !== 'object') continue;
      sheets[k] = { id: k, pj: s.pj || '', label: s.label || '', cards: Array.isArray(s.cards) ? s.cards.map(v => String(v ?? '')) : [],
        places: Array.isArray(s.places) ? s.places.map(v => String(v ?? '')) : [], edited: !!s.edited, fg: s.fg || 'black', bg: s.bg || 'white', pages: +s.pages || 1, updated: s.updated || 0 };
    }
    const readL = (src, def) => {
      const o = { ...def };
      if (src && typeof src === 'object') for (const k of Object.keys(def)) {
        const v = src[k];
        if (k === 'bold') o.bold = !!v; else if (Number.isFinite(+v) && +v >= 0 && v !== '' && v !== null) o[k] = +v;
      }
      return o;
    };
    const layout = readL(d.layout, LAYOUT_DEF), layoutP = readL(d.layoutP, LAYOUT_P_DEF);
    const lv = (d.layout && +d.layout.lv) || 1;
    for (let v = lv; v < LAYOUT_V; v++) {
      const o = OLD_DEFS[v];
      if (o && Object.keys(o).every(k => layout[k] === o[k])) for (const k of Object.keys(o)) layout[k] = LAYOUT_DEF[k];
    }
    layout.lv = LAYOUT_V;
    const lvP = (d.layoutP && +d.layoutP.lv) || 1;
    for (let v = lvP; v < LAYOUT_P_V; v++) {
      const o = OLD_P_DEFS[v];
      if (o && Object.keys(o).every(k => layoutP[k] === o[k])) for (const k of Object.keys(o)) layoutP[k] = LAYOUT_P_DEF[k];
    }
    layoutP.lv = LAYOUT_P_V;
    return { v: 1, layout, layoutP, place: d.place === undefined ? true : !!d.place, sheets, last: d.last || '' };
  }
  function load() { try { return norm(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return norm(null); } }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(norm(d))); }

  /* 2文字の名前は間に全角スペースを1つ（「縁側」→「縁　側」）。3文字以上・1文字・空白入りはそのまま */
  function space2(s) {
    s = String(s ?? '').trim();
    const a = Array.from(s);
    return a.length === 2 && !/\s/.test(s) ? a[0] + '\u3000' + a[1] : s;
  }
  /* 拾い表の物件 → カード。p.sw の行順・r.sws の順で、スイッチ1個につき1枚。名前は r.names[k]（空なら空白カード） */
  function cardsFromProject(p) {
    const out = [];
    (p && p.sw || []).forEach(r => (r.sws || []).forEach((id, k) => out.push(space2((r.names || [])[k]))));
    return out;
  }
  /* 取付場所 = 拾い表の「場所」と「位置」を全角スペースでつなぐ（片方だけならそれだけ） */
  const placeOf = r => [r.room, r.pos].map(v => String(v ?? '').trim()).filter(Boolean).join('\u3000');
  function placesFromProject(p) {
    const out = [];
    (p && p.sw || []).forEach(r => (r.sws || []).forEach(() => out.push(placeOf(r))));
    return out;
  }
  const pjLabel = p => (p.name || '名称未設定') + '様邸' + (p.phase ? '　' + p.phase : '');

  /* 物件 p のシートを拾い表の内容で置き換えたデータを返す（保存はしない） */
  function reflect(d, p) {
    const old = d.sheets[p.id];
    d.sheets[p.id] = { ...(old || { fg: 'black', bg: 'white' }), id: p.id, pj: p.id, label: pjLabel(p),
      cards: cardsFromProject(p), places: placesFromProject(p), edited: false, pages: 1, updated: Date.now() };
    d.last = p.id;
    return d;
  }

  window.MyCADNameCard = { KEY, PAPER, LAYOUT_DEF, LAYOUT_P_DEF, FG, BG, norm, load, save, space2, cardsFromProject, placesFromProject, placeOf, pjLabel, reflect };
})();
