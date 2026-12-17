/* ネームカードの保存（拾い表 pickup.html とネームカード namecard.html の両方が読み込む）
 * localStorage キー mycad.namecard.v1
 *   layout … 用紙上の配置（mm）。全シート共通
 *   sheets … { [シートid]: {id, pj:拾い表の物件id(白紙シートは ''), label, cards:[文字], edited, fg, bg, pages, updated} }
 *            拾い表の物件のシートは id = 物件id
 *   last   … 最後に開いたシート
 * 拾い表の「書き出し」JSON には namecards としてこのまま入る。
 */
(() => {
  const KEY = 'mycad.namecard.v1';
  const PAPER = { w: 182, h: 257, name: 'B5縦' };   // JIS B5
  /* 初期値はパナソニックのネームカード印刷ツール（フリー各1枚）を画面の定規で測った概算。
   * 余白は 5列×15段 が用紙の中央に来る値（左 (182-144)/2=19、上 (257-249)/2=4） */
  const LAYOUT_DEF = { w: 24, h: 11, cols: 5, rows: 15, px: 30, py: 17, ml: 19, mt: 4, font: 4, bold: false };
  const FG = [['black', '黒', '#000000'], ['white', '白', '#ffffff'], ['gray', 'グレー', '#7f7f7f'], ['beige', 'ベージュ', '#c9b48a']];
  const BG = [['white', '白', '#ffffff'], ['gray', 'グレー', '#a6a6a6'], ['beige', 'ベージュ', '#e8dcc3'], ['rikyu', '利休', '#8c8763'], ['dark', '濃グレー', '#4d4d4d']];

  function norm(d) {
    d = d && typeof d === 'object' ? d : {};
    const sheets = {};
    if (d.sheets && typeof d.sheets === 'object') for (const [k, s] of Object.entries(d.sheets)) {
      if (!s || typeof s !== 'object') continue;
      sheets[k] = { id: k, pj: s.pj || '', label: s.label || '', cards: Array.isArray(s.cards) ? s.cards.map(v => String(v ?? '')) : [],
        edited: !!s.edited, fg: s.fg || 'black', bg: s.bg || 'white', pages: +s.pages || 1, updated: s.updated || 0 };
    }
    const layout = { ...LAYOUT_DEF };
    if (d.layout && typeof d.layout === 'object') for (const k of Object.keys(LAYOUT_DEF)) {
      const v = d.layout[k];
      if (k === 'bold') layout.bold = !!v; else if (Number.isFinite(+v) && +v >= 0 && v !== '' && v !== null) layout[k] = +v;
    }
    return { v: 1, layout, sheets, last: d.last || '' };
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
  const pjLabel = p => (p.name || '名称未設定') + '様邸' + (p.phase ? '　' + p.phase : '');

  /* 物件 p のシートを拾い表の内容で置き換えたデータを返す（保存はしない） */
  function reflect(d, p) {
    const old = d.sheets[p.id];
    d.sheets[p.id] = { ...(old || { fg: 'black', bg: 'white' }), id: p.id, pj: p.id, label: pjLabel(p),
      cards: cardsFromProject(p), edited: false, pages: 1, updated: Date.now() };
    d.last = p.id;
    return d;
  }

  window.MyCADNameCard = { KEY, PAPER, LAYOUT_DEF, FG, BG, norm, load, save, space2, cardsFromProject, pjLabel, reflect };
})();
