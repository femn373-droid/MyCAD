'use strict';
/*
 * MyCAD — 電気工事用 2D 配線図エディタ
 * 座標は実寸 mm（y は下向き）。用紙上の寸法 = 実寸 / 縮尺。
 */
(() => {
const $ = s => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d'), wrap = $('#canvasWrap');
const SYM = window.SYMBOLS;
const fillTextSafe = window.fillTextSafe;

const PAPER = { A4: [297, 210], A3: [420, 297], A2: [594, 420] };
const WIRE_TYPES = { ceiling: '天井隠ぺい', floor: '床隠ぺい', exposed: '露出', under: '地中埋設' };
const WIRE_DASH = { ceiling: [], floor: [2, 1], exposed: [0.3, 0.8], under: [3, 0.8, 0.4, 0.8] };
// 電線の種類と太さの候補（どちらも自由入力もできる）。SV・CVT の太さは sq（太さは文字で持つ：'2.0' を 2 にしない）
const CABLES = { VVF: ['1.6', '2.0', '2.6'], IV: ['1.6', '2.0'], SV: ['8', '14', '22'], CVT: ['8', '14', '22'] };
const SQ_CABLES = ['SV', 'CVT', 'CV', 'CE', 'EM-CE'];
const sizeLabel = (cable, z) => (z && /^\d+(\.\d+)?$/.test(z) && SQ_CABLES.includes(cable) ? z + 'sq' : z || '');
const cableName = e => (e.cable ? e.cable + sizeLabel(e.cable, e.csize) : '');
const markText = e => (e.cable ? `${cableName(e)}-${e.count || 2}C` : '');   // 図面への表記（例：VVF2.0-3C）
const MARK_DIRS = { along: '配線に沿う', horiz: '横書き' };
const MARK_SIZE = 2;   // 表記の文字の大きさ（用紙 mm）
// 回路番号：100V は○、200V は◎で囲む。文字の大きさは用紙 mm
const VOLTS = { 100: '100V ○', 200: '200V ◎' };
const CIRC_SIZE = 2;
// 文字の基準点：縦(t/m/b)＋横(l/c/r)。b は文字の並ぶ線（今までの「左下」と同じ）
const TEXT_ANCHORS = [['tl', '左上'], ['tc', '上'], ['tr', '右上'], ['ml', '左'], ['mc', '中央'], ['mr', '右'], ['bl', '左下'], ['bc', '下'], ['br', '右下']];
const ANCH_H = { l: 0, c: 0.5, r: 1 }, ANCH_V = { t: -0.88, m: -0.44, b: 0 };
// 'wall' は v0.1 の「壁（太線）」との互換のため、太線として残す
// 配線省略の矢印の形
// 矢印の形（配線省略・線の矢印で共通）
const ARROWS = { half: '片矢印（塗り）', hook: '片矢印（レ形）', tri: '三角', north: '方位記号風' };
const ARROW_AT = { none: 'なし', end: '終点', start: '始点', both: '両端' };
const LINE_STYLES = { thin: '細線', wall: '太線', dash: '破線', chain: '一点鎖線' };
const LINE_W = { thin: 0.18, wall: 0.5, dash: 0.18, chain: 0.18 };
const LINE_DASH = { thin: [], wall: [], dash: [2, 1], chain: [4, 1, 0.5, 1] };
const CENTER_DASH = [5, 1, 0.6, 1];
// 色の一覧（白い紙で見やすい色だけ）
const PALETTE = [
  ['#1a1a1a', '黒'], ['#8a8a8a', '灰'],
  ['#d32f2f', '赤'], ['#a31545', 'えんじ'], ['#e64a19', '朱'], ['#ef6c00', '橙'],
  ['#0b57d0', '青'], ['#1a237e', '紺'], ['#2f7fd6', '明るい青'], ['#00838f', '青緑'],
  ['#1b7f3a', '緑'], ['#1b5e20', '深緑'], ['#558b2f', '若草'],
  ['#d81b60', 'ピンク'], ['#7b1fa2', '紫'], ['#795548', '茶'], ['#4e342e', 'こげ茶'],
];
const COLOR_ALIAS = { '#000000': '#1a1a1a', '#757575': '#8a8a8a', '#e8710a': '#ef6c00', '#8e24aa': '#7b1fa2' };
const DEFAULT_LAYERS = [
  { id: 'under', name: '下絵', visible: true, locked: true, color: '#8a8a8a' },
  { id: 'arch', name: '建物', visible: true, locked: false, color: '#1a1a1a' },
  // 建物の子（色が空なら親の色）。並びは奥から：壁 → 柱 → 建具（建具の白抜きが壁の上に来るように）
  { id: 'wall', name: '壁', parent: 'arch', visible: true, locked: false, color: '' },
  { id: 'column', name: '柱', parent: 'arch', visible: true, locked: false, color: '' },
  { id: 'opening', name: '建具', parent: 'arch', visible: true, locked: false, color: '' },
  { id: 'elec', name: '電気', visible: true, locked: false, color: '#0b57d0' },
  // 電気の子。配線をいちばん奥に（記号が配線の上に来るように）。名前は記号の一覧の見出しに合わせる
  { id: 'wire', name: '配線', parent: 'elec', visible: true, locked: false, color: '' },
  { id: 'light', name: '照明器具', parent: 'elec', visible: true, locked: false, color: '' },
  { id: 'device', name: '配線器具', parent: 'elec', visible: true, locked: false, color: '' },
  { id: 'panel', name: '盤・計器', parent: 'elec', visible: true, locked: false, color: '' },
  { id: 'safety', name: '防災・換気・空調', parent: 'elec', visible: true, locked: false, color: '' },
  { id: 'dim', name: '寸法', visible: true, locked: false, color: '#1b7f3a' },
  { id: 'note', name: '文字', visible: true, locked: false, color: '#1a1a1a' },
];
// 記号の一覧の見出し → 初期の子レイヤー
const GROUP_LAYER = { '配線器具': 'device', '照明': 'light', '盤・計器': 'panel', '防災・換気・空調': 'safety' };
// 図形の種類で決まる初期の置き先（描く先が「自動」のとき、古い図面を開いたとき）。細い線などは建物のまま
function autoLayer(e) {
  switch (e.type) {
    case 'wire': return 'wire';
    case 'wall': return 'wall';
    case 'line': return e.style === 'wall' ? 'wall' : 'arch';   // 旧形式の壁（太線）は壁へ
    case 'dim': return 'dim';
    case 'text': return 'note';
    case 'sym': {
      const d = SYM[e.kind];
      if (!d) return null;
      if (d.cat === 'arch') return d.column ? 'column' : 'opening';
      return GROUP_LAYER[d.group] || 'elec';
    }
  }
  return null;
}
const HILITE = '#ff6d00';
const SNAP_NAMES = { end: '端点', center: '中心', int: '交点', face: '面', mid: '中点', near: '線上', grid: 'グリッド', ortho: '直交', angle: '15°刻み', angle2: '15°刻み・終点へ' };
const HINTS = {
  select: 'クリックで選択／Shift＋クリック:選択に足す・外す／Shift＋何もない所をドラッグ:範囲選択／ドラッグで移動（移動中にShiftで水平・垂直に固定）／何もない所をドラッグ:画面移動／Delete:削除 R:回転 F:反転',
  moving: '移動中：Shift を押している間は水平・垂直に固定／Ctrl を押している間はスナップ無効',
  boxing: '範囲選択：四角にすっぽり入った図形を選択に足します',
  wall: 'クリックで連続壁／数値+Enterで長さ指定／右クリック・Escで終了／厚さは描く方向に向かって左・右',
  line: 'クリックで連続線／数値+Enterで長さ指定／右クリック・Escで終了／Shift:水平垂直',
  wire: 'クリックで経由点／ダブルクリック・Enter・右クリックで確定／記号の中心に吸着',
  wireA: '始点（記号の中心など）をクリック',
  wireB: '終点をクリック（始点と終点を先に決めて、あとから曲げる場所を決めます）',
  wireOmit: '配線省略：左クリックした最後の点に矢印を付けて止めます（その先は省略、データ上は終点につながったまま）／右クリック・Enter で確定／Backspace:1つ戻す',
  wireBend: '左クリックで曲げる場所を追加（直前の点と終点から 15°刻み）／右クリック・Enter で確定／Shift:90°刻み／Ctrl:自由／Backspace:1つ戻す',
  dim: '1点目 → 2点目 → 寸法線の位置をクリック',
  text: 'クリックした位置に文字を配置',
  symPick: '取り付ける壁をクリック（壁以外の場所をクリックするとその場に配置）／R:回転 F:反転',
  symLocked: '壁に沿って配置：クリックで配置／カーソルのある側が部屋側／右クリック・Escで壁を選び直す',
  symFree: 'クリックで配置／壁に近づけると吸着（カーソル側が部屋側）／R:回転 F:反転',
  paper: 'ドラッグで用紙枠（印刷範囲）を移動',
  erase: '消したい図形をクリック → 確認して削除（ロックしたレイヤーは対象外）',
};
const T_DRAW = ['wall', 'line', 'wire', 'dim', 'text'];
const PRI = { end: 0, center: 0, face: 0, int: 1, mid: 2, near: 3, grid: 4 };

const clone = o => JSON.parse(JSON.stringify(o));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const deg = r => r * 180 / Math.PI;
const rad = d => d * Math.PI / 180;
const normDeg = d => ((Math.round(d * 1000) / 1000) % 360 + 360) % 360;
const today = () => { const d = new Date(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function distToSeg(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = l2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const q = { x: a.x + t * dx, y: a.y + t * dy };
  return { d: dist(p, q), q };
}
function segInter(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  const u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / den;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { x: a.x + t * rx, y: a.y + t * ry };
}
function lineInter(p, d, q, e) {   // 無限直線どうしの交点
  const den = d.x * e.y - d.y * e.x;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den;
  return { x: p.x + d.x * t, y: p.y + d.y * t };
}

/* ---------- 図面データ ---------- */
// 配線器具の大きさ（図面設定の倍率）。他の記号は 1
// 図面設定の倍率：配線器具（devSize）、照明・防災・換気・空調（fixSize。ベースライト・エアコンは除く）
function groupK(d, D = doc) {
  if (!d) return 1;
  if (d.group === '配線器具') return D.devSize || 1;
  if ((d.group === '照明' || d.group === '防災・換気・空調') && !d.noScale) return D.fixSize || 1;
  return 1;
}
// 記号ごとの倍率（e.mag）をかけた大きさ
const symK = (d, e, D = doc) => groupK(d, D) * ((e && e.mag) || 1);
function newDoc() {
  return {
    app: 'MyCAD', version: 2,
    meta: { title: '', author: '', date: today() },
    scale: 50, grid: 910, snapDiv: 2, showCenter: true, centerColor: '#2f7fd6', printColor: true, devSize: 0.7, fixSize: 0.7, showCirc: true, layerV: 2,
    paper: { size: 'A3', landscape: true, x: 0, y: 0 },
    layers: clone(DEFAULT_LAYERS),
    entities: [], nextId: 1,
  };
}
function normalize(d) {
  const out = Object.assign(newDoc(), d);
  out.meta = Object.assign(newDoc().meta, d.meta || {});
  out.paper = Object.assign(newDoc().paper, d.paper || {});
  out.layers = normLayers(d.layers);
  out.entities = Array.isArray(d.entities) ? d.entities : [];
  out.nextId = Math.max(out.nextId || 1, ...out.entities.map(e => (e.id || 0) + 1), 1);
  for (const e of out.entities) if (e.id == null) e.id = out.nextId++;   // 番号のない図形に番号を振る
  out.version = 2;
  // 子レイヤーができる前の図面：電気・建物に置いてあるものを、種類ごとの子レイヤーへ振り分ける
  if (!(d.layerV >= 2)) {
    for (const e of out.entities) {
      if (e.layer !== 'elec' && e.layer !== 'arch') continue;
      const to = autoLayer(e);
      if (to && to !== e.layer && out.layers.some(L => L.id === to && L.parent === e.layer)) e.layer = to;
    }
  }
  out.layerV = 2;
  // 大きさを変える前の図面：壁付きの記号を新しい大きさの位置へ寄せ直す
  if (d.devSize == null || d.fixSize == null) refitSyms(out, { devSize: d.devSize ?? 1, fixSize: d.fixSize ?? 1 });
  return out;
}
// レイヤー：保存された順番（重なり順）・追加したレイヤー・親子関係を保ち、初期の 5 つが足りなければ補う
function normLayers(src) {
  const list = [], seen = new Set();
  for (const x of Array.isArray(src) ? src : []) {
    if (!x || typeof x.id !== 'string' || !x.id || seen.has(x.id)) continue;
    seen.add(x.id);
    const base = DEFAULT_LAYERS.find(L => L.id === x.id) || { name: x.id, visible: true, locked: false, color: '' };
    const L = Object.assign({}, base, x);
    if (typeof L.name !== 'string' || !L.name) L.name = base.name || x.id;
    list.push(L);
  }
  for (const L of DEFAULT_LAYERS) if (!seen.has(L.id)) list.push(Object.assign({}, L));
  // 親がない・自分の子孫を親にしている（輪）ものは、親なしにする
  const ids = new Set(list.map(L => L.id));
  for (const L of list) {
    if (L.parent == null) { delete L.parent; continue; }
    let p = L.parent, n = 0, ok = ids.has(p);
    while (ok && p != null && n++ < 50) { if (p === L.id) ok = false; else p = (list.find(x => x.id === p) || {}).parent; }
    if (!ok || n >= 50) delete L.parent;
  }
  return list;
}
// 倍率が old（{devSize, fixSize}）→ 今の値に変わったとき、壁に付いている記号を新しい位置へ寄せる
function refitSyms(D, old) {
  const walls = D.entities.filter(e => e.type === 'wall');
  for (const e of D.entities) {
    const def = e.type === 'sym' && SYM[e.kind];
    if (def) refitOne(e, symK(def, e, old), symK(def, e, D), D, walls);
  }
}
// 1 つの記号：壁の面からの距離が倍率 from のときの位置なら、倍率 to の位置へ動かす
function refitOne(e, from, to, D, walls) {
  const def = SYM[e.kind], S = D.scale || 50;
  if (!def || !def.wall || def.unit !== 'paper' || Math.abs(to - from) < 1e-9) return;
  const old = (def.wallOff || 0) * from * S, nw = (def.wallOff || 0) * to * S;
  if (Math.abs(nw - old) < 1e-9) return;
  for (const wE of walls || D.entities.filter(x => x.type === 'wall')) {
    const w = wallSeg(wE);
    if (!w) continue;
    const tt = (e.x - w.a.x) * w.u.x + (e.y - w.a.y) * w.u.y;
    if (tt < -1 || tt > w.len + 1) continue;
    const nd = (e.x - w.a.x) * -w.u.y + (e.y - w.a.y) * w.u.x;   // 右側が正
    const face = nd >= 0 ? w.tr : w.tl, sg = nd >= 0 ? 1 : -1;
    if (Math.abs(Math.abs(nd) - face - old) > 3) continue;
    const mv = (nw - old) * sg;
    e.x += -w.u.y * mv; e.y += w.u.x * mv;
    return;
  }
}

let doc = newDoc();
const view = { ox: 0, oy: 0, z: 0.05 };
let dpr = window.devicePixelRatio || 1;
const st = {
  tool: 'select', pts: [], raw: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, snap: null,
  mouse: null, mouseIn: false,
  ortho: false, osnap: true, gsnap: true, shift: false, ctrl: false, space: false,
  input: '', sel: null, sels: [], drag: null, pan: null, rdown: null,
  place: { kind: null, rot: 0, rotUser: 0, flip: false, label: '', w: 0,
    lockId: null, hover: null, attached: false, d1: undefined, d2: undefined, t1: null, t1Wall: null, span: null },
  placePick: true, colFit: true, colSize: 120,
  openMode: 'size', openOff: 0,   // 建具の幅の決め方：size=寸法指定 / ends=両端を指定 / fit=柱・壁の間に合わせる
  lineStyle: 'thin', wireType: 'ceiling', wallL: 60, wallR: 60, color: '', drawLayer: '', wireR: 4, wireCount: 2,
  wireMode: 'ends', wireEnd: null,
  wireOmit: false, wireArrow: 'half',
  lineArrowAt: 'none', lineArrow: 'hook',   // 線の矢印：付ける端と形   // 配線省略：最後に左クリックした点で矢印を付けて止める   // 配線の描き方：ends=始点・終点を先に決めて曲げる場所を追加 / seq=順にたどる
  wallMark: false, entry: false,
  textSize: 3,   // 文字の大きさ（用紙上の mm＝印刷したときの文字の高さ）
  textAnchor: 'bl',   // 文字の基準点（置くときにクリックした点が文字のどこに来るか）
  wireCable: 'VVF', wireSize: '1.6', wireMark: false, wireMarkDir: 'along',   // 電線の種類・太さ、図面への表記
  wireCirc: '', wireVolt: '100',   // 回路番号と電圧（続けて引く配線に引き継ぐ）
  hl: [],          // ハイライトするレイヤー（画面だけ。保存しない）
  layerSel: null,  // レイヤー一覧で選んでいるレイヤー
  layerPreview: null,   // レイヤー削除の確認中：中身を目立たせるレイヤー id の一覧
};
const undoStack = [], redoStack = [];
let fileHandle = null;

const paperSize = () => { const [w, h] = PAPER[doc.paper.size] || PAPER.A3; return doc.paper.landscape ? [w, h] : [h, w]; };
const layerById = id => doc.layers.find(l => l.id === id);
const layerOf = e => layerById(e.layer);
// レイヤーとその親・祖先（自分が先頭）
function layerChain(id) {
  const out = [];
  let L = layerById(id);
  while (L && out.length < 50 && !out.includes(L)) { out.push(L); L = L.parent != null ? layerById(L.parent) : null; }
  return out;
}
const kidsOf = id => doc.layers.filter(L => (L.parent ?? null) === id);
// 子孫を含むレイヤーの id（自分も含む）
function subtreeIds(id) {
  const out = [id];
  for (let i = 0; i < out.length; i++) for (const k of kidsOf(out[i])) if (!out.includes(k.id)) out.push(k.id);
  return out;
}
// 親を隠す・ロックすると子にも効く。色は自分 → 親 → … の順に、最初に決まっている色
const layerShown = id => layerChain(id).every(L => L.visible);
const layerLocked = id => layerChain(id).some(L => L.locked);
const layerColor = id => { for (const L of layerChain(id)) if (L.color) return L.color; return ''; };
const isVisible = e => !layerById(e.layer) || layerShown(e.layer);
const isEditable = e => !layerById(e.layer) || (layerShown(e.layer) && !layerLocked(e.layer));
// id がレイヤー root の下（root 自身を含む）にあるか
const underLayer = (id, root) => layerChain(id).some(L => L.id === root);
// 一覧の順：親のすぐ後に子を、兄弟は配列の順に
function layerOrder() {
  const out = [], walk = pid => { for (const L of kidsOf(pid)) if (!out.includes(L)) { out.push(L); walk(L.id); } };
  walk(null);
  for (const L of doc.layers) if (!out.includes(L)) out.push(L);   // 念のため（壊れた親子）
  return out;
}
const layerDepth = id => layerChain(id).length - 1;
const layerPath = id => layerChain(id).map(L => L.name).reverse().join(' / ');
// 選べるレイヤーの一覧 { id: 表示名 }（親にも置ける）
function layerOptions(exclude) {
  const o = {}, ex = exclude || [];
  for (const L of layerOrder()) if (!ex.includes(L.id)) o[L.id] = layerPath(L.id);
  return o;
}
// 描く順（奥から手前）：子を先に、親に直接置いたもの（建物の細い線など）はその子たちより手前に
function drawOrder() {
  const out = [], walk = pid => { for (const L of kidsOf(pid)) if (!out.includes(L)) { walk(L.id); out.push(L); } };
  walk(null);
  for (const L of doc.layers) if (!out.includes(L)) out.push(L);
  return out;
}
const byId = id => doc.entities.find(e => e.id === id);
// 選択：st.sels が選んでいる図形の id すべて。st.sel は最後に選んだ 1 つ（1 つだけ選んでいるときの編集・つまみ用）
const selList = () => st.sels.map(byId).filter(Boolean);
const selEnt = () => (st.sels.length === 1 && st.sel != null ? byId(st.sel) : null);
function selectOnly(id) { st.sel = id ?? null; st.sels = id != null ? [id] : []; st.vsel = null; }
function selectMany(ids) {
  st.sels = [...new Set(ids)];
  st.sel = st.sels.length ? st.sels[st.sels.length - 1] : null;
  st.vsel = null;
}
const toWorld = (sx, sy) => ({ x: (sx - view.ox) / view.z, y: (sy - view.oy) / view.z });
const toScreen = p => ({ x: p.x * view.z + view.ox, y: p.y * view.z + view.oy });
const snapStep = () => doc.grid / (doc.snapDiv || 2);
const gridRound = p => { const g = snapStep(); return { x: Math.round(p.x / g) * g, y: Math.round(p.y / g) * g }; };

/* ---------- 元に戻す ---------- */
function pushUndo() {
  undoStack.push(JSON.stringify(doc));
  if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(JSON.stringify(doc));
  doc = JSON.parse(undoStack.pop());
  afterDocLoad(false);
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(JSON.stringify(doc));
  doc = JSON.parse(redoStack.pop());
  afterDocLoad(false);
}
function changed() { scheduleAutosave(); refreshProps(); refreshTally(); render(); }
function addEntity(e) {
  e.id = doc.nextId++;
  if (st.drawLayer && layerById(st.drawLayer)) e.layer = st.drawLayer;   // 描く先で選んだレイヤーが優先
  else { const a = autoLayer(e); if (a && layerById(a)) e.layer = a; }   // 自動：種類ごとの初期レイヤーへ
  if (st.color && !e.color) e.color = st.color;
  doc.entities.push(e);
  return e;
}

/* ---------- 形状の補助 ---------- */
function segsOf(e) {
  if (e.type === 'line' || e.type === 'wall') return [[{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]];
  if (e.type === 'wire') {
    const r = [];
    const P = visPts(e);
    for (let i = 0; i < P.length - 1; i++) r.push([P[i], P[i + 1]]);
    return r;
  }
  return [];
}
// 配線省略：e.cut は留め地点の番号。見た目は pts[0..cut] まで（その先はデータ上だけつながっている）
const isOmitted = e => e.type === 'wire' && e.cut != null && e.cut >= 1 && e.cut < e.pts.length;
const visPts = e => (isOmitted(e) ? e.pts.slice(0, e.cut + 1) : e.pts);
const polyLen = P => { let L = 0; for (let i = 0; i < P.length - 1; i++) L += dist(P[i], P[i + 1]); return L; };
// 点列の上で、始点から長さ s の所（線分の番号 i、線分上の位置 t、線分の長さ l、向き u）
function polyAt(P, s) {
  let acc = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const l = dist(P[i], P[i + 1]);
    if (s <= acc + l || i === P.length - 2) {
      const u = l > 1e-9 ? { x: (P[i + 1].x - P[i].x) / l, y: (P[i + 1].y - P[i].y) / l } : { x: 1, y: 0 };
      return { i, t: Math.max(0, Math.min(l, s - acc)), l, u, acc };
    }
    acc += l;
  }
  return null;
}
// 点 p にいちばん近い点列上の位置（始点からの長さ）
function polyProject(P, p) {
  let acc = 0, bd = Infinity, bs = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const r = distToSeg(p, P[i], P[i + 1]);
    if (r.d < bd) { bd = r.d; bs = acc + dist(P[i], r.q); }
    acc += dist(P[i], P[i + 1]);
  }
  return bs;
}
/* 条数の斜線の位置。e.tick（見える配線の始点からの長さ・実寸）があればそこ、なければいちばん長い線分の中央。
 * 斜線が角からはみ出さないよう、線分の中に収める。2本以下（斜線なし）でも表記の位置に使う */
function tickGeom(e, S) {
  const P = visPts(e);
  if (P.length < 2) return null;
  const n = e.count || 2, sp = 0.8 * S, h = 1.3 * S;
  const half = n >= 3 ? (n - 1) / 2 * sp + h * 0.5 : 0;
  let A;
  if (e.tick != null) A = polyAt(P, e.tick);
  else {
    let acc = 0, bl = -1;
    for (let i = 0; i < P.length - 1; i++) {
      const l = dist(P[i], P[i + 1]);
      if (l > bl) { bl = l; A = { i, l, acc }; }
      acc += l;
    }
    const a = P[A.i], b = P[A.i + 1];
    A.u = A.l > 1e-9 ? { x: (b.x - a.x) / A.l, y: (b.y - a.y) / A.l } : { x: 1, y: 0 };
    A.t = A.l / 2;
  }
  if (!A || A.l < 1e-6) return null;
  const t = A.l >= 2 * half ? Math.max(half, Math.min(A.l - half, A.t)) : A.l / 2;
  const a = P[A.i], u = A.u, m = { x: a.x + u.x * t, y: a.y + u.y * t };
  const th = rad(60), d = { x: u.x * Math.cos(th) - u.y * Math.sin(th), y: u.x * Math.sin(th) + u.y * Math.cos(th) };
  const strokes = [];
  if (n >= 3) for (let k = 0; k < n; k++) {
    const o = (k - (n - 1) / 2) * sp, cx = m.x + u.x * o, cy = m.y + u.y * o;
    strokes.push([{ x: cx - d.x * h, y: cy - d.y * h }, { x: cx + d.x * h, y: cy + d.y * h }]);
  }
  return { m, u, d, n, h, strokes, s: A.acc + t, ext: n >= 3 ? h * Math.sin(th) : 0.3 * S };
}
// 図面への表記（例：VVF2.0-3C）の位置。斜線のそば、配線の「上」側。e.mo は手で動かしたずれ（用紙 mm・画面の向き）
function markSpot(e) {
  const text = e.mark ? markText(e) : '';
  if (!text) return null;
  const S = doc.scale, G = tickGeom(e, S);
  if (!G) return null;
  const size = MARK_SIZE * S, w = textWidth(text, size);
  let a = Math.atan2(G.u.y, G.u.x);   // 逆さにしない：-90°以上 90°未満（縦の配線は下から上へ読む向き）
  if (a >= Math.PI / 2 - 1e-6) a -= Math.PI; else if (a < -Math.PI / 2 - 1e-6) a += Math.PI;
  const up = { x: Math.sin(a), y: -Math.cos(a) };   // 沿わせた文字の上の向き
  const horiz = e.markDir === 'horiz';
  const need = horiz ? Math.abs(up.x) * w / 2 + Math.abs(up.y) * size / 2 : size / 2;
  const off = G.ext + 0.6 * S + need, o = e.mo || { x: 0, y: 0 };
  const bx = G.m.x + up.x * off, by = G.m.y + up.y * off;
  return { text, size, w, ang: horiz ? 0 : a, bx, by, x: bx + o.x * S, y: by + o.y * S };
}
function drawMark(c, e) {
  const M = markSpot(e);
  if (!M) return;
  c.save();
  c.translate(M.x, M.y); c.rotate(M.ang);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  fillTextSafe(c, M.text, 0, 0, M.size);
  c.restore();
}
// 回路番号の位置。斜線（なければいちばん長い区間の中央）のそば、表記と反対の側（配線の「下」）。
// e.co は手で動かしたずれ（用紙 mm・画面の向き）
function circSpot(e) {
  const text = e.circ != null ? String(e.circ).trim() : '';
  if (!text || !doc.showCirc) return null;
  const S = doc.scale, G = tickGeom(e, S);
  if (!G) return null;
  const size = CIRC_SIZE * S, w = textWidth(text, size);
  const dbl = String(e.volt) === '200';
  const r = Math.max(size * 0.78, w / 2 + 0.45 * S), R = dbl ? r + 0.45 * S : r;   // ○の半径（◎は外側の円）
  let a = Math.atan2(G.u.y, G.u.x);
  if (a >= Math.PI / 2 - 1e-6) a -= Math.PI; else if (a < -Math.PI / 2 - 1e-6) a += Math.PI;
  const dn = { x: -Math.sin(a), y: Math.cos(a) };   // 配線の「下」の向き（表記の反対）
  const off = G.ext + 0.6 * S + R, o = e.co || { x: 0, y: 0 };
  const bx = G.m.x + dn.x * off, by = G.m.y + dn.y * off;
  return { text, size, r, R, dbl, bx, by, x: bx + o.x * S, y: by + o.y * S };
}
function drawCirc(c, e, g) {
  const C = circSpot(e);
  if (!C) return;
  c.save();
  c.setLineDash([]); c.lineWidth = g.L(0.18);
  c.fillStyle = g.bg; c.beginPath(); c.arc(C.x, C.y, C.R, 0, Math.PI * 2); c.fill();   // 下の線を隠して読みやすく
  c.fillStyle = c.strokeStyle;
  c.beginPath(); c.arc(C.x, C.y, C.r, 0, Math.PI * 2); c.stroke();
  if (C.dbl) { c.beginPath(); c.arc(C.x, C.y, C.R, 0, Math.PI * 2); c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  fillTextSafe(c, C.text, C.x, C.y + C.size * 0.04, C.size);
  c.restore();
}
// 文字の基準点の、文字の並ぶ線の左端からのずれ（文字の向きの実寸）
function textOff(e) {
  const a = e.anchor || 'bl', s = (e.size || 3) * doc.scale;
  return { ax: textWidth(e.text, s) * ANCH_H[a[1]], ay: s * ANCH_V[a[0]] };
}
// 文字の 9 点のうち k の点（実寸の座標）
function textPt(e, k) {
  const a = e.anchor || 'bl', s = (e.size || 3) * doc.scale, w = textWidth(e.text, s);
  const lx = w * (ANCH_H[k[1]] - ANCH_H[a[1]]), ly = s * (ANCH_V[k[0]] - ANCH_V[a[0]]);
  const r = rad(e.rot || 0), cs = Math.cos(r), sn = Math.sin(r);
  return { x: e.x + lx * cs - ly * sn, y: e.y + lx * sn + ly * cs };
}
function keyPts(e) {
  switch (e.type) {
    case 'line': case 'wall': case 'dim': return [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }];
    case 'wire': return e.pts;
    default: return [];
  }
}
function setVertex(e, i, p) {
  if (e.type === 'wire') { e.pts[i] = { x: p.x, y: p.y }; return; }
  if (i === 0) { e.x1 = p.x; e.y1 = p.y; } else { e.x2 = p.x; e.y2 = p.y; }
}
function translateFrom(e, o, dx, dy) {
  switch (e.type) {
    case 'line': case 'wall': case 'dim':
      e.x1 = o.x1 + dx; e.y1 = o.y1 + dy; e.x2 = o.x2 + dx; e.y2 = o.y2 + dy; break;
    case 'wire': e.pts = o.pts.map(p => ({ x: p.x + dx, y: p.y + dy })); break;
    default: e.x = o.x + dx; e.y = o.y + dy;
  }
}
function toLocal(e, p) {
  const r = rad(e.rot || 0), c = Math.cos(r), s = Math.sin(r);
  const dx = p.x - e.x, dy = p.y - e.y;
  const l = { x: c * dx + s * dy, y: -s * dx + c * dy };
  if (e.flip) l.x = -l.x;
  return l;
}
function dimGeom(e) {
  const a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 };
  const len = dist(a, b);
  if (len < 1e-9) return null;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -u.y, y: u.x };
  const o = e.off || 0;
  return { a, b, len, u, n, o,
    q1: { x: a.x + n.x * o, y: a.y + n.y * o }, q2: { x: b.x + n.x * o, y: b.y + n.y * o } };
}
function dimOffset(a, b, p) {
  const len = dist(a, b);
  if (len < 1e-9) return 0;
  const n = { x: -(b.y - a.y) / len, y: (b.x - a.x) / len };
  return (p.x - a.x) * n.x + (p.y - a.y) * n.y;
}
const measureCtx = document.createElement('canvas').getContext('2d');
function textWidth(text, size) {
  measureCtx.font = '100px "Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif';
  return measureCtx.measureText(text).width * size / 100;
}

/* ---------- 壁 ---------- */
// 壁の「右」は描く方向に対して右（y 下向きの座標で n = (-u.y, u.x) の側）
function wallSeg(e) {
  const a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 }, len = dist(a, b);
  if (len < 1e-6) return null;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const isWall = e.type === 'wall';
  return { id: e.id, e, a, b, len, u, tl: isWall ? (e.tl || 0) : 0, tr: isWall ? (e.tr || 0) : 0 };
}
// 壁を優先し、近くに壁がなければ線（旧形式の壁や細線）に取り付ける
function nearestWall(p, px) {
  return nearestWallOf(p, px, 'wall') || nearestWallOf(p, px, 'line');
}
function nearestWallOf(p, px, type) {
  let best = null, bd = Infinity;
  for (const e of doc.entities) {
    if (e.type !== type || !isVisible(e)) continue;
    if (type === 'line' && !underLayer(e.layer, 'arch')) continue;   // 文字レイヤーの引出線などには付けない
    const w = wallSeg(e);
    if (!w) continue;
    const d = distToSeg(p, w.a, w.b).d - Math.max(w.tl, w.tr);
    if (d <= px / view.z && d < bd) { bd = d; best = w; }
  }
  return best;
}
// 壁上の位置を決める：端点・中点・他の壁との交点 → グリッド → カーソルの投影
function attachTo(w, raw) {
  const { a, u, len } = w;
  const tol = 12 / view.z;
  let t = (raw.x - a.x) * u.x + (raw.y - a.y) * u.y;
  let type = 'near';
  const cands = [[0, 'end'], [len, 'end'], [len / 2, 'mid']];
  for (const [s0, s1] of wallStops(w)) for (const f of [s0, s1]) if (f > 1e-6 && f < len - 1e-6) cands.push([f, 'face']);
  for (const e of doc.entities) {
    if (e.id === w.id || (e.type !== 'wall' && e.type !== 'line') || !isVisible(e)) continue;
    const q = segInter(w.a, w.b, { x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 });
    if (q) cands.push([(q.x - a.x) * u.x + (q.y - a.y) * u.y, 'int']);
  }
  let hit = null;
  if (st.osnap && !st.ctrl) for (const [ct, ty] of cands) if (Math.abs(ct - t) < tol && (!hit || PRI[ty] < PRI[hit[1]] || Math.abs(ct - t) < Math.abs(hit[0] - t))) hit = [ct, ty];
  if (hit) { t = hit[0]; type = hit[1]; }
  else if (st.gsnap && !st.ctrl) {
    const g = gridRound(raw);
    t = (g.x - a.x) * u.x + (g.y - a.y) * u.y; type = 'grid';
  }
  t = Math.max(0, Math.min(len, t));
  const q = { x: a.x + u.x * t, y: a.y + u.y * t };
  const nR = { x: -u.y, y: u.x };
  const side = (raw.x - q.x) * nR.x + (raw.y - q.y) * nR.y >= 0 ? 1 : -1;
  const n = { x: nR.x * side, y: nR.y * side };
  return { q, n, t, type, rot: Math.atan2(-n.x, n.y),
    d2: side > 0 ? w.tr : w.tl, d1: side > 0 ? w.tl : w.tr };
}
// 壁に沿って、開口を置けない区間（交わる壁・柱）を壁芯上の位置 t の範囲で返す
function wallStops(w) {
  const { a, u, len } = w, T = Math.max(w.tl, w.tr, 1);
  const out = [];
  const tOf = q => (q.x - a.x) * u.x + (q.y - a.y) * u.y;
  for (const e of doc.entities) {
    if (e.id === w.id || !isVisible(e)) continue;
    if (e.type === 'wall') {
      const o = wallSeg(e);
      if (!o) continue;
      const X = lineInter(a, u, o.a, o.u);
      if (!X) continue;
      const so = (X.x - o.a.x) * o.u.x + (X.y - o.a.y) * o.u.y, tx = tOf(X);
      const To = Math.max(o.tl, o.tr, 1);
      if (so < -T - 1 || so > o.len + T + 1 || tx < -To - 1 || tx > len + To + 1) continue;
      const nR = { x: -o.u.y, y: o.u.x };
      const fl = lineInter(a, u, { x: o.a.x - nR.x * o.tl, y: o.a.y - nR.y * o.tl }, o.u);
      const fr = lineInter(a, u, { x: o.a.x + nR.x * o.tr, y: o.a.y + nR.y * o.tr }, o.u);
      if (!fl || !fr) continue;
      const t0 = tOf(fl), t1 = tOf(fr);
      out.push([Math.min(t0, t1), Math.max(t0, t1)]);
    } else if (e.type === 'sym' && SYM[e.kind] && SYM[e.kind].column) {
      const cw = e.w || 120, d1 = e.d1 ?? cw / 2, d2 = e.d2 ?? cw / 2;
      const r = rad(e.rot || 0), c = Math.cos(r), sn = Math.sin(r), f = e.flip ? -1 : 1;
      const pts = [[-cw / 2, -d1], [cw / 2, -d1], [cw / 2, d2], [-cw / 2, d2]].map(([x, y]) => {
        x *= f; return { x: e.x + c * x - sn * y, y: e.y + sn * x + c * y };
      });
      const ts = pts.map(tOf);
      const ns = pts.map(q => (q.x - a.x) * -u.y + (q.y - a.y) * u.x);
      if (Math.max(...ns) < -w.tl - 1 || Math.min(...ns) > w.tr + 1) continue;   // 壁の厚みと重ならない柱は無視
      if (Math.max(...ts) < -1 || Math.min(...ts) > len + 1) continue;
      out.push([Math.min(...ts), Math.max(...ts)]);
    }
  }
  return out;
}
// 位置 t を含む、柱・壁に挟まれたすき間 [lo, hi]
function wallGap(w, t) {
  let lo = 0, hi = w.len;
  for (const [s0, s1] of wallStops(w)) {
    if (s1 <= t + 1e-6) lo = Math.max(lo, s1);
    else if (s0 >= t - 1e-6) hi = Math.min(hi, s0);
    else return null;   // 柱や壁の中
  }
  return hi - lo > 1 ? [lo, hi] : null;
}
// 壁の輪郭（4点）。端がほかの壁 1 本とつながっていれば留め（マイター）で角を作る
function wallPoly(e, walls) {
  const w = wallSeg(e);
  if (!w) return null;
  const { a, b, u, tl, tr } = w;
  const nR = { x: -u.y, y: u.x };
  const off = (p, k) => ({ x: p.x + nR.x * k, y: p.y + nR.y * k });
  let A = a, B = b;
  let aL = off(a, -tl), aR = off(a, tr), bL = off(b, -tl), bR = off(b, tr);
  const same = (p, q) => Math.abs(p.x - q.x) < 0.5 && Math.abs(p.y - q.y) < 0.5;
  const fix = (P, atEnd) => {
    const others = walls.filter(o => o !== e && (same({ x: o.x1, y: o.y1 }, P) || same({ x: o.x2, y: o.y2 }, P)));
    if (!others.length) return null;
    if (others.length === 1) {
      const o = wallSeg(others[0]);
      if (!o) return null;
      // e は P に「入ってくる」向き、o は P から「出ていく」向きにそろえる
      const da = atEnd ? u : { x: -u.x, y: -u.y };
      const ra = atEnd ? tr : tl, la = atEnd ? tl : tr;
      const leaves = same(o.a, P);
      const db = leaves ? o.u : { x: -o.u.x, y: -o.u.y };
      const rb = leaves ? o.tr : o.tl, lb = leaves ? o.tl : o.tr;
      const na = { x: -da.y, y: da.x }, nb = { x: -db.y, y: db.x };
      const R = lineInter({ x: P.x + na.x * ra, y: P.y + na.y * ra }, da, { x: P.x + nb.x * rb, y: P.y + nb.y * rb }, db);
      const L = lineInter({ x: P.x - na.x * la, y: P.y - na.y * la }, da, { x: P.x - nb.x * lb, y: P.y - nb.y * lb }, db);
      const lim = 6 * Math.max(ra, la, rb, lb, 1);
      if (!R || !L || dist(R, P) > lim || dist(L, P) > lim) return null;
      return atEnd ? { L, R } : { L: R, R: L };
    }
    const ext = Math.max(...others.map(o => Math.max(o.tl || 0, o.tr || 0)));
    return { ext };
  };
  const fa = fix(a, false), fb = fix(b, true);
  if (fa && fa.ext) { A = { x: a.x - u.x * fa.ext, y: a.y - u.y * fa.ext }; aL = off(A, -tl); aR = off(A, tr); }
  else if (fa) { aL = fa.L; aR = fa.R; }
  if (fb && fb.ext) { B = { x: b.x + u.x * fb.ext, y: b.y + u.y * fb.ext }; bL = off(B, -tl); bR = off(B, tr); }
  else if (fb) { bL = fb.L; bR = fb.R; }
  return [aL, bL, bR, aR];
}
const allWalls = () => doc.entities.filter(e => e.type === 'wall' && isVisible(e));

/* ---------- スナップ ---------- */
function snapAt(p, opt = {}) {
  const tol = 12 / view.z;
  let best = null;
  const take = (q, type, ang) => {
    const d = dist(p, q);
    if (d > tol) return;
    if (!best || PRI[type] < PRI[best.type] || (PRI[type] === PRI[best.type] && d < best.d)) {
      best = { x: q.x, y: q.y, type, d, ang };
    }
  };
  if (st.osnap) {
    const near = [];
    for (const e of doc.entities) {
      if (!isVisible(e) || e.id === opt.exclude || (opt.excludes && opt.excludes.includes(e.id))) continue;
      if (e.type === 'sym') { for (const q of e.kind === 'set' ? setCenters(e) : [{ x: e.x, y: e.y }]) take(q, 'center'); continue; }
      for (const q of e.type === 'wire' ? visPts(e) : keyPts(e)) take(q, 'end');
      for (const [a, b] of segsOf(e)) {
        take({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 'mid');
        if (distToSeg(p, a, b).d <= tol) near.push([a, b]);
      }
    }
    for (let i = 0; i < near.length; i++)
      for (let j = i + 1; j < near.length; j++) {
        const q = segInter(near[i][0], near[i][1], near[j][0], near[j][1]);
        if (q) take(q, 'int');
      }
  }
  if (best) return best;
  if (st.gsnap) return Object.assign(gridRound(p), { type: 'grid' });
  return { x: p.x, y: p.y, type: null };
}
function basePoint() {
  if ((st.tool === 'line' || st.tool === 'wall' || st.tool === 'wire') && st.pts.length) return st.pts[st.pts.length - 1];
  if (st.tool === 'dim' && st.pts.length === 1) return st.pts[0];
  if (st.drag && st.drag.type === 'move') return st.drag.start;
  return null;
}
function updateCursor() {
  if (st.tool === 'sym') { placeCursor(placeDef()); return; }
  let s = st.ctrl ? { x: st.raw.x, y: st.raw.y, type: null } : snapAt(st.raw, { exclude: st.drag && st.drag.id, excludes: st.drag && st.drag.group && st.drag.group.map(x => x.id) });
  const b = basePoint();
  if (st.tool === 'wire' && st.wireEnd && b && !st.ctrl) { st.snap = bendSnap(b, st.wireEnd, st.raw); st.cur = { x: st.snap.x, y: st.snap.y }; return; }
  if ((st.ortho || st.shift) && b) {
    const dx = s.x - b.x, dy = s.y - b.y;
    s = Math.abs(dx) >= Math.abs(dy) ? { x: s.x, y: b.y, type: 'ortho' } : { x: b.x, y: s.y, type: 'ortho' };
  }
  st.snap = s;
  st.cur = { x: s.x, y: s.y };
}
// 配線の曲げ地点：直前の点 q からの向きを 15°刻み（Shift・直交モードは 90°）にそろえる。
// 終点 b からの向きも刻みに乗る点（2本の線の交点）がカーソルの近くにあれば、そこに吸着する
function bendSnap(q, b, c) {
  const step = (st.ortho || st.shift ? 90 : 15) * Math.PI / 180;
  const dir = a => ({ x: Math.cos(a), y: Math.sin(a) });
  const aq = Math.round(Math.atan2(c.y - q.y, c.x - q.x) / step) * step;
  const ab = Math.round(Math.atan2(c.y - b.y, c.x - b.x) / step) * step;
  let best = null;
  for (const dq of [-1, 0, 1]) for (const db of [-1, 0, 1]) {
    const u = dir(aq + dq * step), v = dir(ab + db * step);
    const den = u.x * v.y - u.y * v.x;
    if (Math.abs(den) < 1e-9) continue;
    const wx = b.x - q.x, wy = b.y - q.y;
    const t = (wx * v.y - wy * v.x) / den, s = (wx * u.y - wy * u.x) / den;
    if (t < 1e-6 || s < 1e-6) continue;
    const p = { x: q.x + u.x * t, y: q.y + u.y * t }, d = dist(p, c);
    if (!best || d < best.d) best = { x: p.x, y: p.y, d, ga: aq + dq * step, gb: ab + db * step };
  }
  if (best && best.d <= 30 / view.z) return { x: best.x, y: best.y, type: 'angle2', ga: best.ga, gb: best.gb };
  const u = dir(aq), t = Math.max(0, (c.x - q.x) * u.x + (c.y - q.y) * u.y);
  return { x: q.x + u.x * t, y: q.y + u.y * t, type: 'angle', ga: aq, gb: ab };
}
// 記号を置く位置：壁に取り付けるか、自由に置くか
function placeCursor(def) {
  const P = st.place;
  P.hover = null;
  let w = null;
  if (def.wall) {
    if (P.lockId != null) {
      const e = byId(P.lockId);
      w = e && wallSeg(e);
      if (!w) P.lockId = null;
    } else if (st.placePick) P.hover = nearestWall(st.raw, 10);
    else if (!st.ctrl) w = nearestWall(st.raw, 20);
  }
  P.span = null;
  if (w && P.t1 != null && P.t1Wall !== w.id) P.t1 = null;
  if (w) {
    const A = attachTo(w, st.raw);
    const off = symOffset(def, A);
    st.cur = { x: A.q.x + A.n.x * off, y: A.q.y + A.n.y * off };
    st.snap = { x: A.q.x, y: A.q.y, type: A.type };
    P.rot = normDeg(deg(A.rot) + P.rotUser);
    P.attached = true; P.d1 = A.d1; P.d2 = A.d2;
    // 両端指定・柱間合わせ：幅と中心を決め直す
    const mode = openMode(def);
    let rng = null;
    if (mode === 'ends' && P.t1 != null) rng = [Math.min(P.t1, A.t), Math.max(P.t1, A.t)];
    else if (mode === 'fit') {
      const tr = (st.raw.x - w.a.x) * w.u.x + (st.raw.y - w.a.y) * w.u.y;
      rng = wallGap(w, Math.max(0, Math.min(w.len, tr)));
    }
    if (rng) {
      const o = st.openOff || 0, width = rng[1] - rng[0] - 2 * o, tc = (rng[0] + rng[1]) / 2;
      const q = { x: w.a.x + w.u.x * tc, y: w.a.y + w.u.y * tc };
      st.cur = { x: q.x + A.n.x * off, y: q.y + A.n.y * off };
      P.span = { w: width, ok: width >= 50, q0: { x: w.a.x + w.u.x * (rng[0] + o), y: w.a.y + w.u.y * (rng[0] + o) },
        q1: { x: w.a.x + w.u.x * (rng[1] - o), y: w.a.y + w.u.y * (rng[1] - o) } };
      if (mode === 'fit') st.snap = { x: q.x, y: q.y, type: 'mid' };
    }
    P.wallT = A.t; P.wallId = w.id;
  } else {
    P.t1 = null;
    const s = st.ctrl ? { x: st.raw.x, y: st.raw.y, type: null } : snapAt(st.raw, {});
    st.snap = s; st.cur = { x: s.x, y: s.y };
    P.rot = normDeg(P.rotUser);
    P.attached = false; P.d1 = P.d2 = undefined;
  }
}
// 配置する記号のデータを組み立てる（プレビューと確定で共用）
function buildSym(p) {
  const P = st.place, d = SYM[P.kind];
  const e = { type: 'sym', layer: d.cat === 'arch' ? 'arch' : 'elec', kind: P.kind, x: p.x, y: p.y,
    rot: P.rot, flip: P.flip, label: P.label };
  if (d.wallMark && st.wallMark) e.wallMark = true;
  if (P.count > 1 && d.group === '配線器具') {   // 同じ器具をいくつかまとめて置く
    e.kind = 'set';
    e.items = Array.from({ length: P.count }, () => ({ kind: P.kind, label: P.label || '' }));
    delete e.label;
    return e;
  }
  if (isOpening(d) && st.entry) e.entry = true;
  if ((P.kind === 'slide' || P.kind === 'window') && P.panes && P.panes !== 2) e.panes = P.panes;
  if (d.column) {
    if (P.attached && st.colFit && P.d1 + P.d2 > 0) {
      e.fit = true; e.d1 = P.d1; e.d2 = P.d2; e.w = P.d1 + P.d2;
    } else { e.w = st.colSize; e.d1 = e.d2 = st.colSize / 2; }
  } else {
    if (d.w) e.w = P.w || d.w;
    if (P.span && P.span.ok) e.w = Math.round(P.span.w);
    if (d.unit === 'world' && P.attached) { e.d1 = P.d1; e.d2 = P.d2; }
  }
  return e;
}

/* ---------- 描画 ---------- */
function makeEnv(px, screen) {
  const S = doc.scale;
  return {
    S, px, screen, bg: '#fff', mono: !screen && !doc.printColor,
    L: w => Math.max(w * S, 1 / px),        // 用紙mm → 実寸座標での線幅
    Lp: w => Math.max(w, 1 / (px * S)),     // 用紙mm座標系での線幅
  };
}
function colorFor(e, g) {
  if (g.mono) return '#000';
  if (e.color) return e.color;
  return layerColor(e.layer) || '#1a1a1a';
}

function drawDoc(c, g) {
  // レイヤー内の重なり順：壁 → 旧形式の太線 → 配線 → 記号（建具の白抜き）→ 線 → 寸法 → 文字
  const rank = e => e.type === 'line' ? (e.style === 'wall' ? 0 : 3)
    : ({ wire: 1, sym: 2, dim: 4, text: 5 }[e.type] ?? 6);
  const known = new Set(doc.layers.map(L => L.id));
  const groups = drawOrder().map(L => [L, doc.entities.filter(e => e.layer === L.id)]);
  groups.unshift([null, doc.entities.filter(e => !known.has(e.layer))]);   // レイヤーのない図形（念のため）
  for (const [L, ents] of groups) {
    if (L && !layerShown(L.id)) continue;
    c.save();
    if (g.screen && L && layerFaded(L.id)) c.globalAlpha = 0.18;   // ハイライト中・削除の確認中：ほかのレイヤーは薄く
    drawWalls(c, ents.filter(e => e.type === 'wall'), g);
    const rest = ents.filter(e => e.type !== 'wall').map((e, i) => [rank(e), i, e]);
    rest.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, , e] of rest) drawEntity(c, e, g, colorFor(e, g));
    c.restore();
  }
  drawFrame(c, g);
}
// 画面で薄く表示するレイヤーか（ハイライトしたレイヤー・削除の確認中の中身以外）
function layerFaded(id) {
  if (st.layerPreview) return !st.layerPreview.includes(id);
  if (st.hl.length) return !layerChain(id).some(L => st.hl.includes(L.id));
  return false;
}
// 壁はまとめて描く：輪郭を太めに描いてから中を白で塗り、重なった部分の線を消す
function drawWalls(c, walls, g, colorOverride) {
  if (!walls.length) return;
  const polys = walls.map(e => [e, wallPoly(e, allWalls())]).filter(x => x[1]);
  const path = P => { c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < P.length; i++) c.lineTo(P[i].x, P[i].y); c.closePath(); };
  c.save();
  c.lineJoin = 'round'; c.setLineDash([]);   // 留めの角でとがりが出ないよう丸める
  c.lineWidth = g.L(0.3) * 2;
  for (const [e, P] of polys) { c.strokeStyle = colorOverride || colorFor(e, g); path(P); c.stroke(); }
  c.fillStyle = g.bg;
  for (const [, P] of polys) { path(P); c.fill(); }
  if (doc.showCenter) {
    c.lineWidth = g.L(0.1); c.lineCap = 'butt';
    c.setLineDash(CENTER_DASH.map(v => v * g.S));
    for (const [e] of polys) {
      c.strokeStyle = colorOverride || (g.mono ? '#000' : doc.centerColor || colorFor(e, g));
      c.beginPath(); c.moveTo(e.x1, e.y1); c.lineTo(e.x2, e.y2); c.stroke();
    }
  }
  c.restore();
}
function drawEntity(c, e, g, col) {
  c.save();
  c.strokeStyle = col; c.fillStyle = col; c.setLineDash([]);
  c.lineCap = 'round'; c.lineJoin = 'round';
  switch (e.type) {
    case 'wall': {   // 選択表示用（通常は drawWalls で描く）
      const P = wallPoly(e, allWalls());
      if (P) {
        c.lineWidth = g.L(0.35); c.lineJoin = 'miter';
        c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < 4; i++) c.lineTo(P[i].x, P[i].y); c.closePath(); c.stroke();
      }
      break;
    }
    case 'line': {
      const s = e.style || 'thin';
      c.lineWidth = g.L(LINE_W[s] || 0.18);
      c.setLineDash((LINE_DASH[s] || []).map(v => v * g.S));
      if ((LINE_DASH[s] || []).length) c.lineCap = 'butt';
      let a = { x: e.x1, y: e.y1 }, b = { x: e.x2, y: e.y2 };
      const at = e.arrowAt || 'none', heads = [];
      if (at !== 'none') {   // 矢印：塗りの矢印は付け根まで線を縮める
        const k = e.arrow || 'hook', len = dist(a, b);
        const A2 = (at === 'end' || at === 'both') ? arrowGeom(a, b, k, g.S) : null;
        const A1 = (at === 'start' || at === 'both') ? arrowGeom(b, a, k, g.S) : null;
        const room = (A1 ? A1.cutLen : 0) + (A2 ? A2.cutLen : 0);
        if (A2) { heads.push(A2); if (len > room * 1.2) b = A2.base; }
        if (A1) { heads.push(A1); if (len > room * 1.2) a = A1.base; }
      }
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      for (const A of heads) drawArrow(c, A, g, null, Math.min(LINE_W[s] || 0.18, 0.25));
      break;
    }
    case 'wire': drawWire(c, e, g); break;
    case 'sym': drawSym(c, e, g, col); break;
    case 'dim': drawDim(c, e, g); break;
    case 'text': {
      const { ax, ay } = textOff(e);
      c.translate(e.x, e.y); c.rotate(rad(e.rot || 0));
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      fillTextSafe(c, e.text, -ax, -ay, (e.size || 3) * g.S);
      break;
    }
  }
  c.restore();
}
// 中継点の角を丸めた経路（r は実寸）。角の両側の線分に収まるよう半径を自動で小さくする
function wirePath(c, pts, r) {
  c.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], n = pts[i + 1];
    const l1 = dist(a, b), l2 = dist(b, n);
    if (r <= 0 || l1 < 1e-6 || l2 < 1e-6) { c.lineTo(b.x, b.y); continue; }
    const u1 = { x: (a.x - b.x) / l1, y: (a.y - b.y) / l1 }, u2 = { x: (n.x - b.x) / l2, y: (n.y - b.y) / l2 };
    const th = Math.acos(Math.max(-1, Math.min(1, u1.x * u2.x + u1.y * u2.y)));   // 角の内角
    if (th < 1e-3 || Math.PI - th < 1e-3) { c.lineTo(b.x, b.y); continue; }
    const maxT = Math.min(l1, l2) / 2;
    const rr = Math.min(r, maxT * Math.tan(th / 2));
    c.arcTo(b.x, b.y, n.x, n.y, rr);
  }
  const z = pts[pts.length - 1];
  c.lineTo(z.x, z.y);
}
// 先に描いた配線と交差する点（後から描いた配線をそこで切る）。端点どうしのつながりは除く
function wireGaps(e, S) {
  const idx = e.id != null ? doc.entities.indexOf(e) : doc.entities.length;
  const near = 2 * S, out = [];
  for (let k = 0; k < idx; k++) {
    const o = doc.entities[k];
    if (o.type !== 'wire' || o === e || !isVisible(o) || o.pts.length < 2) continue;
    const E = visPts(e), O = visPts(o);
    const ends = [E[0], E[E.length - 1], O[0], O[O.length - 1]];
    for (let i = 0; i < E.length - 1; i++)
      for (let j = 0; j < O.length - 1; j++) {
        const q = segInter(E[i], E[i + 1], O[j], O[j + 1]);
        if (q && ends.every(p => dist(p, q) > near)) out.push(q);
      }
  }
  return out;
}
function drawWire(c, e, g) {
  const S = g.S;
  if (e.pts.length < 2) return;
  const gaps = wireGaps(e, S);
  if (gaps.length) {
    c.save();
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of visPts(e)) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
    const m = 10 * S, R = 1.2 * S;
    c.beginPath();
    c.rect(x0 - m, y0 - m, x1 - x0 + 2 * m, y1 - y0 + 2 * m);
    for (const q of gaps) { c.moveTo(q.x + R, q.y); c.arc(q.x, q.y, R, 0, Math.PI * 2); }
    c.clip('evenodd');
    drawWireBody(c, e, g);
    c.restore();
  } else drawWireBody(c, e, g);
  drawMark(c, e);   // 表記は交差の切れ目で欠けないよう、切り抜きの外で
  drawCirc(c, e, g);
}
function drawWireBody(c, e, g) {
  const S = g.S;
  const omit = isOmitted(e);
  const P = visPts(e);
  if (P.length < 2) return;
  let A = null, line = P;
  if (omit) {   // 矢印の付け根で線を止める
    A = arrowGeom(P[P.length - 2], P[P.length - 1], e.arrow || 'half', S);
    if (A && dist(P[P.length - 2], P[P.length - 1]) > A.cutLen * 1.2) line = [...P.slice(0, -1), A.base];
  }
  c.lineWidth = g.L(0.3);
  c.setLineDash((WIRE_DASH[e.wtype] || []).map(v => v * S));
  c.beginPath();
  wirePath(c, line, (e.r ?? 4) * S);
  c.stroke();
  c.setLineDash([]);
  if (A) drawArrow(c, A, g, e.omitText);
  const G = tickGeom(e, S);
  if (G && G.strokes.length) {  // 電線本数：3本以上は斜線で表す
    c.lineWidth = g.L(0.25);
    c.beginPath();
    for (const [a, b] of G.strokes) { c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
    c.stroke();
  }
}
// 配線省略の矢印。a→t の向きで、先端が留め地点 t。寸法は用紙上の mm
function arrowGeom(a, t, kind, S) {
  const l = dist(a, t);
  if (l < 1e-6) return null;
  const u = { x: (t.x - a.x) / l, y: (t.y - a.y) / l }, n = { x: -u.y, y: u.x };
  const at = (k, w) => ({ x: t.x - u.x * k * S + n.x * w * S, y: t.y - u.y * k * S + n.y * w * S });
  if (kind === 'north') {   // 方位記号のような細長い矢印：片側を塗り、片側は輪郭だけ。根元に切り欠き
    const L = 4.2, W = 1.3;
    return { kind, t, u, n, S, L, left: at(L, W), right: at(L, -W), notch: at(L * 0.72, 0), base: at(L * 0.72, 0), cutLen: L };
  }
  if (kind === 'hook') {   // 出入り口の印と同じ「レ」の形：線は先端まで、片側にだけ短いはね
    const L = 2.4, W = 1.5;
    return { kind, t, u, n, S, L, left: at(L, W), base: t, cutLen: 0 };
  }
  const L = 3.0, W = kind === 'half' ? 1.3 : 1.1;
  return { kind, t, u, n, S, L, left: at(L, W), right: at(L, -W), base: at(L, 0), cutLen: L };
}
function drawArrow(c, A, g, text, lw) {
  const { t } = A;
  c.save();
  c.setLineDash([]); c.lineJoin = 'miter';
  c.lineWidth = g.L(lw || 0.25);
  if (A.kind === 'north') {
    c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(A.left.x, A.left.y); c.lineTo(A.notch.x, A.notch.y); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(A.right.x, A.right.y); c.lineTo(A.notch.x, A.notch.y); c.closePath();
    c.save(); c.fillStyle = g.bg || '#fff'; c.fill(); c.restore(); c.stroke();
  } else if (A.kind === 'hook') {
    c.lineJoin = 'round';
    c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(A.left.x, A.left.y); c.stroke();
  } else if (A.kind === 'half') {
    c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(A.left.x, A.left.y); c.lineTo(A.base.x, A.base.y); c.closePath(); c.fill(); c.stroke();
  } else {
    c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(A.left.x, A.left.y); c.lineTo(A.right.x, A.right.y); c.closePath(); c.fill(); c.stroke();
  }
  if (text) {   // 行き先の傍記（例：分電盤へ）。矢印の先に置く
    const sz = 2.5 * A.S, gap = 1.0 * A.S, u = A.u;
    let x = t.x + u.x * gap, y = t.y + u.y * gap;
    if (Math.abs(u.x) >= Math.abs(u.y)) {
      c.textAlign = u.x > 0 ? 'left' : 'right'; c.textBaseline = 'middle';
    } else {
      c.textAlign = 'center'; c.textBaseline = u.y > 0 ? 'top' : 'bottom';
    }
    fillTextSafe(c, text, x, y, sz);
  }
  c.restore();
}
/* ---------- 器具セット ---------- */
const isDevice = k => SYM[k] && SYM[k].group === '配線器具' && !SYM[k].hidden;
const placeDef = () => (st.place.count > 1 && isDevice(st.place.kind) ? SYM.set : SYM[st.place.kind]);
const devR = k => (k === 'switch' ? 0.9 : 2);          // 記号の半径（用紙mm）
const devHalf = k => (SYM[k] && SYM[k].wallOff) || 2.1; // 壁の面から中心まで
// 並べ方：stack=壁から直角に縦に積む（スイッチは 3 個まで 1 列、4 個からは 2 列）、row=壁に沿って横に並べる
function setLayout(e) {
  const items = (e.items || []).filter(it => SYM[it.kind]);
  const allSw = items.length > 0 && items.every(it => it.kind === 'switch');
  const arr = e.arr === 'stack' || e.arr === 'row' ? e.arr : (allSw ? 'stack' : 'row');
  const cells = [];
  if (!items.length) return { arr, cells };
  if (arr === 'stack') {
    const n = items.length, per = n <= 3 ? n : Math.ceil(n / 2), cols = Math.ceil(n / per);
    const hs = Math.max(...items.map(it => devHalf(it.kind)));
    const R = Math.max(...items.map(it => devR(it.kind)));
    const pitch = 2 * R + (allSw ? 0.25 : 0.1);   // スイッチ同士のすき間 0.25mm（12/18 0.5→0.25）
    items.forEach((it, i) => {
      const cI = Math.floor(i / per), r = i % per;
      cells.push({ it, x: (cI - (cols - 1) / 2) * pitch, y: hs + r * pitch, side: cI === 0 && cols > 1 ? -1 : 1, wallRow: r === 0 });
    });
  } else {
    const gap = k => (k === 'switch' ? 0.25 : 0.05);
    const ws = items.map(it => 2 * devR(it.kind) + gap(it.kind));
    let x = -ws.reduce((a, b) => a + b, 0) / 2;
    items.forEach((it, i) => { cells.push({ it, x: x + ws[i] / 2, y: devHalf(it.kind), side: 0, wallRow: true }); x += ws[i]; });
  }
  return { arr, cells };
}
function setBox(e) {   // 用紙mm（倍率をかける前）でのローカル範囲
  const { cells } = setLayout(e);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const c of cells) {
    const r = devR(c.it.kind);
    x0 = Math.min(x0, c.x - r); x1 = Math.max(x1, c.x + r); y0 = Math.min(y0, c.y - r); y1 = Math.max(y1, c.y + r);
  }
  return cells.length ? { x0, x1, y0, y1 } : { x0: -1, x1: 1, y0: 0, y1: 2 };
}
// ボックスの大きさ（何個用か）。スイッチは 3 個で 1 個分、ほかの器具は 1 個ずつ
function setGangs(e) {
  if (e.kind !== 'set') return 1;
  if (+e.box > 0) return +e.box;
  const items = e.items || [];
  const sw = items.filter(it => it.kind === 'switch').length;
  return Math.max(1, Math.ceil(sw / 3) + items.length - sw);
}
function setCenters(e) {   // セットの中の各器具の中心（実寸座標）
  const m = symK(SYM.set, e) * doc.scale, r = rad(e.rot || 0), cs = Math.cos(r), sn = Math.sin(r);
  return setLayout(e).cells.map(cl => {
    const x = (e.flip ? -cl.x : cl.x) * m, y = cl.y * m;
    return { x: e.x + x * cs - y * sn, y: e.y + x * sn + y * cs };
  });
}
// 傍記の位置（実寸座標）。記号ごと（セットは器具ごと）に lo（用紙mm、画面の向き）だけずらせる
function labelSpots(e) {
  const d = SYM[e.kind], S = doc.scale, out = [];
  if (!d) return out;
  const r = rad(e.rot || 0), cs = Math.cos(r), sn = Math.sin(r);
  const put = (text, lx, ly, size, ref) => {   // lx, ly は記号の向きの用紙mm
    const bx = e.x + (lx * cs - ly * sn) * S, by = e.y + (lx * sn + ly * cs) * S;
    const o = ref.lo || { x: 0, y: 0 };
    out.push({ text, size: size * S, bx, by, x: bx + o.x * S, y: by + o.y * S, ref });
  };
  const k = symK(d, e);
  if (e.kind !== 'set') {
    if (!e.label || !d.labelPos) return out;
    const lk = (d.labelSize || 2) * (1 - k) / 2;   // 文字を小さくした分、記号に寄せる
    put(e.label, d.labelPos.x * k, d.labelPos.y * k + (d.labelPos.y > 0 ? lk : d.labelPos.y < 0 ? -lk : 0),
      (d.labelSize || 2) * (1 + k) / 2, e);
    return out;
  }
  const { arr, cells } = setLayout(e), size = 2 * (1 + k) / 2;
  // 横並びの傍記は、重ならないように左右へ広げる
  if (arr === 'row') {
    const labs = cells.filter(cl => cl.it.label && SYM[cl.it.kind].labelPos);
    labs.forEach(cl => { cl.lw = textWidth(cl.it.label, size) / k; cl.lx = cl.x; });
    for (let i = 1; i < labs.length; i++) {
      const a = labs[i - 1], b = labs[i], need = a.lx + a.lw / 2 + 0.6 + b.lw / 2;
      if (b.lx < need) b.lx = need;
    }
    if (labs.length) {
      const sh = (labs.reduce((t, cl) => t + cl.x, 0) - labs.reduce((t, cl) => t + cl.lx, 0)) / labs.length;
      labs.forEach(cl => { cl.lx += sh; });
    }
  }
  for (const cell of cells) {
    const dk = SYM[cell.it.kind], lab = cell.it.label;
    if (!lab || !dk.labelPos) continue;
    let lx, ly;
    if (arr === 'stack') {   // 横に添える
      const tw = textWidth(lab, size) / k;
      const sd = cell.side || 1;
      lx = cell.x + sd * (devR(cell.it.kind) + 0.6 + tw / 2); ly = cell.y;
    } else { lx = cell.lx ?? cell.x; ly = cell.y + dk.labelPos.y - (1 - k) * 0.8; }   // 単体と同じく下に
    if (e.flip) lx = -lx;
    put(lab, lx * k, ly * k, size, cell.it);
  }
  return out;
}
const hasLabelOffset = e => labelSpots(e).some(L => L.ref.lo);
function drawLabels(c, e, col) {   // 傍記は常に正立させる
  c.save(); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const L of labelSpots(e)) fillTextSafe(c, L.text, L.x, L.y, L.size);
  c.restore();
}
// 点 p にある電線の表記（斜めの文字も、文字の向きの枠で判定）
function markHit(p, tol) {
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (e.type !== 'wire' || !e.mark || !isEditable(e)) continue;
    const M = markSpot(e);
    if (!M) continue;
    const dx = p.x - M.x, dy = p.y - M.y, cs = Math.cos(M.ang), sn = Math.sin(M.ang);
    const lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs;
    if (Math.abs(lx) <= M.w / 2 + tol && Math.abs(ly) <= M.size * 0.6 + tol) return { e, M };
  }
  return null;
}
// 点 p にある回路番号（○の中）
function circHit(p, tol) {
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (e.type !== 'wire' || !e.circ || !isEditable(e)) continue;
    const C = circSpot(e);
    if (C && Math.hypot(p.x - C.x, p.y - C.y) <= C.R + tol) return { e, C };
  }
  return null;
}
// 点 p にある条数の斜線
function tickHit(p, tol) {
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (e.type !== 'wire' || (e.count || 2) < 3 || !isEditable(e)) continue;
    const G = tickGeom(e, doc.scale);
    if (G && G.strokes.some(([a, b]) => distToSeg(p, a, b).d <= tol)) return { e, G };
  }
  return null;
}
// 点 p にある傍記（文字の枠の中）
function labelHit(p, tol) {
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (e.type !== 'sym' || !isEditable(e)) continue;
    for (const L of labelSpots(e)) {
      const hw = textWidth(L.text, L.size) / 2 + tol, hh = L.size * 0.6 + tol;
      if (Math.abs(p.x - L.x) <= hw && Math.abs(p.y - L.y) <= hh) return { e, L };
    }
  }
  return null;
}
function drawSet(c, e, g, col) {
  const k = symK(SYM.set, e), S = g.S, { arr, cells } = setLayout(e);
  c.save();
  c.translate(e.x, e.y); c.rotate(rad(e.rot || 0)); if (e.flip) c.scale(-1, 1);
  c.scale(S * k, S * k);
  for (const cell of cells) {
    const dk = SYM[cell.it.kind];
    c.save(); c.translate(cell.x, cell.y);
    window.drawSymbolShape(c, { kind: cell.it.kind, rot: e.rot, flip: e.flip, wallMark: !!(e.wallMark && dk.wallMark && cell.wallRow) },
      { fg: col, bg: g.bg, Lw: w => g.Lp(w) / k, P: 1 });
    c.restore();
  }
  c.restore();
  drawLabels(c, e, col);
}
function drawSym(c, e, g, col) {
  const d = SYM[e.kind];
  if (!d) return;
  if (e.kind === 'set') { drawSet(c, e, g, col); return; }
  c.save();
  c.translate(e.x, e.y);
  c.rotate(rad(e.rot || 0));
  if (e.flip) c.scale(-1, 1);
  const k = symK(d, e);
  if (d.unit === 'paper') {
    c.scale(g.S * k, g.S * k);
    window.drawSymbolShape(c, e, { fg: col, bg: g.bg, Lw: w => g.Lp(w) / k, P: 1 });
  } else {
    window.drawSymbolShape(c, e, { fg: col, bg: g.bg, Lw: g.L, P: g.S * k, pad: g.L(0.3) * 1.6 });
  }
  c.restore();
  drawLabels(c, e, col);
  if (g.screen && e.url) {   // 資料が紐づいている印
    c.save();
    c.fillStyle = '#e8710a';
    c.beginPath(); c.arc(e.x + 2.6 * g.S, e.y - 2.6 * g.S, Math.max(0.6 * g.S, 2 / g.px), 0, Math.PI * 2); c.fill();
    c.restore();
  }
}
function drawDim(c, e, g) {
  const G = dimGeom(e);
  if (!G) return;
  const S = g.S, { a, b, u, n, o, q1, q2 } = G;
  const sg = o >= 0 ? 1 : -1, gap = 1 * S, ext = 1.5 * S;
  c.lineWidth = g.L(0.13);
  c.beginPath();
  if (Math.abs(o) > gap) {
    c.moveTo(a.x + n.x * gap * sg, a.y + n.y * gap * sg); c.lineTo(q1.x + n.x * ext * sg, q1.y + n.y * ext * sg);
    c.moveTo(b.x + n.x * gap * sg, b.y + n.y * gap * sg); c.lineTo(q2.x + n.x * ext * sg, q2.y + n.y * ext * sg);
  }
  c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y);
  const t = 0.9 * S, dx = (u.x + n.x) * t, dy = (u.y + n.y) * t;
  for (const q of [q1, q2]) { c.moveTo(q.x - dx, q.y - dy); c.lineTo(q.x + dx, q.y + dy); }
  c.stroke();
  const txt = e.text || String(Math.round(G.len));
  let ang = Math.atan2(u.y, u.x);
  // 文字は下または右から読める向きにそろえる
  while (ang >= Math.PI / 2 - 1e-6) ang -= Math.PI;
  while (ang < -Math.PI / 2 - 1e-6) ang += Math.PI;
  c.save();
  c.translate((q1.x + q2.x) / 2, (q1.y + q2.y) / 2); c.rotate(ang);
  c.textAlign = 'center'; c.textBaseline = 'bottom';
  fillTextSafe(c, txt, 0, -0.5 * S, 2.5 * S);
  c.restore();
}
function drawFrame(c, g) {
  const [pw, ph] = paperSize(), S = g.S;
  const col = g.screen ? '#555' : '#000';
  c.save();
  c.translate(doc.paper.x, doc.paper.y); c.scale(S, S);
  c.strokeStyle = col; c.setLineDash([]);
  const m = 10;
  c.lineWidth = g.Lp(0.5); c.strokeRect(m, m, pw - 2 * m, ph - 2 * m);
  // 表題欄
  const tw = 110, th = 21, rh = 7, bx = pw - m - tw, by = ph - m - th;
  c.fillStyle = '#fff'; c.fillRect(bx, by, tw, th);
  c.lineWidth = g.Lp(0.35); c.strokeRect(bx, by, tw, th);
  c.lineWidth = g.Lp(0.18); c.beginPath();
  c.moveTo(bx, by + rh); c.lineTo(bx + tw, by + rh);
  c.moveTo(bx, by + rh * 2); c.lineTo(bx + tw, by + rh * 2);
  c.moveTo(bx + 16, by); c.lineTo(bx + 16, by + th);
  c.moveTo(bx + 58, by + rh); c.lineTo(bx + 58, by + th);
  c.moveTo(bx + 74, by + rh); c.lineTo(bx + 74, by + th);
  c.stroke();
  c.fillStyle = col; c.textBaseline = 'middle'; c.textAlign = 'center';
  const lab = (t, x, row) => fillTextSafe(c, t, x, by + rh * row + rh / 2, 2.6);
  lab('件名', bx + 8, 0); lab('縮尺', bx + 8, 1); lab('日付', bx + 8, 2);
  lab('用紙', bx + 66, 1); lab('作成', bx + 66, 2);
  c.textAlign = 'left';
  const val = (t, x, row, size) => fillTextSafe(c, t, x, by + rh * row + rh / 2, size || 3.2);
  val(doc.meta.title || '', bx + 19, 0, 3.6);
  val('1/' + doc.scale, bx + 19, 1); val(doc.meta.date || '', bx + 19, 2);
  val(doc.paper.size, bx + 77, 1); val(doc.meta.author || '', bx + 77, 2);
  c.restore();
}
function drawGrid(c) {
  const g = doc.grid, W = cv.clientWidth, H = cv.clientHeight;
  const tl = toWorld(0, 0), br = toWorld(W, H);
  const set = (step, color) => {
    if (step * view.z < 7) return;
    c.strokeStyle = color; c.lineWidth = 1 / view.z;
    c.beginPath();
    for (let x = Math.floor(tl.x / step) * step; x <= br.x; x += step) { c.moveTo(x, tl.y); c.lineTo(x, br.y); }
    for (let y = Math.floor(tl.y / step) * step; y <= br.y; y += step) { c.moveTo(tl.x, y); c.lineTo(br.x, y); }
    c.stroke();
  };
  set(g / Math.max(2, doc.snapDiv || 2), 'rgba(60,90,140,.07)');   // 細かい線はスナップ間隔に合わせる
  set(g, 'rgba(60,90,140,.16)');
}
function drawPreview(c, g) {
  const p = st.cur, col = '#e8710a';
  c.save();
  c.globalAlpha = 0.8; c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round';
  switch (st.tool) {
    case 'wall':
      if (st.pts.length) {
        const a = st.pts[st.pts.length - 1];
        const tmp = { type: 'wall', x1: a.x, y1: a.y, x2: p.x, y2: p.y, tl: st.wallL, tr: st.wallR };
        const P = wallPoly(tmp, []);
        if (P) {
          c.lineWidth = g.L(0.3);
          c.beginPath(); c.moveTo(P[0].x, P[0].y); for (let i = 1; i < 4; i++) c.lineTo(P[i].x, P[i].y); c.closePath(); c.stroke();
          c.setLineDash(CENTER_DASH.map(v => v * g.S)); c.lineWidth = g.L(0.1);
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(p.x, p.y); c.stroke();
        }
      }
      break;
    case 'line':
      if (st.pts.length) {
        const a = st.pts[st.pts.length - 1];
        drawEntity(c, { type: 'line', style: st.lineStyle, arrowAt: st.lineArrowAt, arrow: st.lineArrow, x1: a.x, y1: a.y, x2: p.x, y2: p.y }, g, col);
      }
      break;
    case 'wire':
      if (st.pts.length) {
        const B = st.wireEnd;
        if (B && omitDrawing()) {   // 配線省略：最後に左クリックした点で矢印。カーソルの所は次の曲げ候補として薄く出す
          const cut = st.pts.length - 1;
          if (cut >= 1) drawWire(c, { ...wireDefaults(), pts: [...st.pts, B], cut, arrow: st.wireArrow }, g);
          c.save(); c.strokeStyle = HILITE; c.globalAlpha = 0.6; c.lineWidth = 1.2 / g.px; c.setLineDash([6 / g.px, 4 / g.px]);
          const q = st.pts[st.pts.length - 1];
          c.beginPath(); c.moveTo(q.x, q.y);
          if (dist(p, B) > 1e-6) c.lineTo(p.x, p.y);
          c.lineTo(B.x, B.y); c.stroke();
          c.restore();
        } else {
          const pts = B ? (dist(p, B) > 1e-6 ? [...st.pts, p, B] : [...st.pts, B]) : [...st.pts, p];
          drawWire(c, { ...wireDefaults(), pts }, g);
        }
        c.save(); c.strokeStyle = HILITE; c.lineWidth = 1.5 / g.px;
        if (B && st.snap && (st.snap.type === 'angle' || st.snap.type === 'angle2')) {   // 15°刻みのガイド線
          const q = st.pts[st.pts.length - 1], L = 4000 / g.px;
          c.save(); c.globalAlpha = 0.85; c.lineWidth = 1.2 / g.px; c.setLineDash([6 / g.px, 4 / g.px]);
          for (const [o, a] of [[q, st.snap.ga], [B, st.snap.gb]]) {
            c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(o.x + Math.cos(a) * L, o.y + Math.sin(a) * L); c.stroke();
          }
          c.restore();
        }
        for (const q of B ? [st.pts[0], B] : [st.pts[0]]) { c.beginPath(); c.arc(q.x, q.y, 6 / g.px, 0, Math.PI * 2); c.stroke(); }
        c.restore();
      }
      break;
    case 'text':   // 置く大きさの目安
      if (st.mouseIn) {
        const { ax, ay } = textOff({ text: '文字', size: st.textSize, anchor: st.textAnchor });
        c.translate(p.x, p.y); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.globalAlpha = 0.5;
        fillTextSafe(c, '文字', -ax, -ay, st.textSize * g.S);
      }
      break;
    case 'dim':
      if (st.pts.length === 1) {
        c.lineWidth = g.L(0.13);
        c.beginPath(); c.moveTo(st.pts[0].x, st.pts[0].y); c.lineTo(p.x, p.y); c.stroke();
      } else if (st.pts.length === 2) {
        const [a, b] = st.pts;
        drawDim(c, { x1: a.x, y1: a.y, x2: b.x, y2: b.y, off: dimOffset(a, b, p) }, g);
      }
      break;
    case 'sym': {
      // 取り付け先の壁を強調
      const lockE = st.place.lockId != null ? byId(st.place.lockId) : null;
      const hl = lockE || (st.place.hover && st.place.hover.e);
      if (hl) {
        c.save();
        c.globalAlpha = lockE ? 0.35 : 0.2; c.strokeStyle = HILITE; c.lineCap = 'butt';
        c.lineWidth = Math.max((hl.tl || 0) + (hl.tr || 0), 0) + 8 / g.px;
        const nR = (() => { const w = wallSeg(hl); return w ? { x: -w.u.y, y: w.u.x } : { x: 0, y: 0 }; })();
        const sh = ((hl.tr || 0) - (hl.tl || 0)) / 2;
        c.beginPath();
        c.moveTo(hl.x1 + nR.x * sh, hl.y1 + nR.y * sh); c.lineTo(hl.x2 + nR.x * sh, hl.y2 + nR.y * sh);
        c.stroke();
        c.restore();
      }
      const P = st.place, mode = openMode(SYM[P.kind]);
      if (mode !== 'size' && P.attached) {
        if (P.span) {   // 開口の範囲を示す
          c.save(); c.strokeStyle = HILITE; c.lineWidth = 2 / g.px;
          const n = { x: -(P.span.q1.y - P.span.q0.y), y: P.span.q1.x - P.span.q0.x }, nl = Math.hypot(n.x, n.y) || 1;
          const k = 10 / g.px / nl;
          for (const q of [P.span.q0, P.span.q1]) { c.beginPath(); c.moveTo(q.x - n.x * k, q.y - n.y * k); c.lineTo(q.x + n.x * k, q.y + n.y * k); c.stroke(); }
          c.restore();
          if (P.span.ok) drawSym(c, buildSym(p), g, col);
        }
        break;
      }
      drawSym(c, buildSym(p), g, col);
      break;
    }
  }
  c.restore();
}
function drawSnapMarker() {
  const s = st.snap;
  if (!s || !st.mouse) return;
  const p = toScreen(s), r = 6;
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(p.x - 14, p.y); ctx.lineTo(p.x + 14, p.y); ctx.moveTo(p.x, p.y - 14); ctx.lineTo(p.x, p.y + 14);
  ctx.stroke();
  ctx.strokeStyle = '#e8710a'; ctx.lineWidth = 1.6; ctx.beginPath();
  switch (s.type) {
    case 'end': case 'face': ctx.rect(p.x - r, p.y - r, r * 2, r * 2); break;
    case 'center': ctx.arc(p.x, p.y, r, 0, Math.PI * 2); break;
    case 'int': ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y + r); ctx.moveTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r); break;
    case 'mid': ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r, p.y + r * 0.8); ctx.lineTo(p.x - r, p.y + r * 0.8); ctx.closePath(); break;
    case 'near': ctx.moveTo(p.x - r, p.y - r); ctx.lineTo(p.x + r, p.y - r); ctx.lineTo(p.x - r, p.y + r); ctx.lineTo(p.x + r, p.y + r); ctx.closePath(); break;
    case 'grid': ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); break;
  }
  ctx.stroke();
  const b = basePoint();
  if (b && st.tool !== 'select') {
    const len = dist(b, s);
    const label = st.input ? `長さ: ${st.input}▌` : `${Math.round(len)} mm`;
    ctx.font = '12px "Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif';
    const w = ctx.measureText(label).width + 10;
    const mx = st.mouse.x + 16, my = st.mouse.y + 18;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = '#e8710a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(mx, my - 13, w, 19); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a3b00'; ctx.textBaseline = 'middle';
    ctx.fillText(label, mx + 5, my - 3);
  }
  ctx.restore();
}
function drawGrips(e) {
  ctx.save();
  ctx.fillStyle = '#fff'; ctx.strokeStyle = HILITE; ctx.lineWidth = 1.5;
  keyPts(e).forEach((q, i) => {
    const p = toScreen(q);
    ctx.fillStyle = i === st.vsel ? HILITE : '#fff';
    ctx.beginPath(); ctx.rect(p.x - 4, p.y - 4, 8, 8); ctx.fill(); ctx.stroke();
  });
  ctx.restore();
}

let rafPending = false;
function render() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => { rafPending = false; renderNow(); });
}
function renderNow() {
  const W = cv.clientWidth, H = cv.clientHeight;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#e6e9ee'; ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * view.z, 0, 0, dpr * view.z, dpr * view.ox, dpr * view.oy);
  const g = makeEnv(view.z, true), [pw, ph] = paperSize(), S = doc.scale;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10 * dpr;
  ctx.fillStyle = '#fff'; ctx.fillRect(doc.paper.x, doc.paper.y, pw * S, ph * S);
  ctx.restore();
  drawGrid(ctx);
  drawDoc(ctx, g);
  const e = selEnt();
  if (st.layerPreview) {   // レイヤー削除の確認中：中身を目立たせる
    ctx.save(); ctx.globalAlpha = 0.9;
    for (const x of doc.entities) if (st.layerPreview.includes(x.layer)) drawEntity(ctx, x, g, '#d32f2f');
    ctx.restore();
  }
  if (e && isVisible(e)) { ctx.save(); ctx.globalAlpha = 0.9; drawEntity(ctx, e, g, st.tool === 'erase' ? '#d32f2f' : HILITE); ctx.restore(); }
  else if (st.sels.length > 1) {   // 複数選択
    ctx.save(); ctx.globalAlpha = 0.9;
    for (const x of selList()) if (isVisible(x)) drawEntity(ctx, x, g, HILITE);
    ctx.restore();
  }
  if (e && e.type === 'wire' && e.co && st.tool === 'select') {   // 動かした回路番号：元の位置から点線（画面だけ）
    const C = circSpot(e);
    if (C) { ctx.save(); ctx.strokeStyle = HILITE; ctx.lineWidth = 1 / view.z; ctx.setLineDash([3 / view.z, 3 / view.z]); ctx.beginPath(); ctx.moveTo(C.bx, C.by); ctx.lineTo(C.x, C.y); ctx.stroke(); ctx.restore(); }
  }
  if (st.drag && st.drag.type === 'box') {   // 範囲選択の四角
    const a = st.drag.a, b = st.drag.b;
    ctx.save(); ctx.strokeStyle = '#0b57d0'; ctx.fillStyle = 'rgba(11,87,208,.08)'; ctx.lineWidth = 1 / view.z; ctx.setLineDash([5 / view.z, 3 / view.z]);
    ctx.beginPath(); ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y)); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (st.tool === 'erase' && !e && st.mouseIn) {
    const h = hitTest(st.raw, 8 / view.z);
    if (h) { ctx.save(); ctx.globalAlpha = 0.6; drawEntity(ctx, h, g, '#d32f2f'); ctx.restore(); }
  }
  if (e && isOmitted(e) && isVisible(e)) {   // 省略した配線の先：画面だけ薄い点線で（印刷されない）
    ctx.save(); ctx.strokeStyle = HILITE; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.2 / view.z; ctx.setLineDash([6 / view.z, 4 / view.z]);
    ctx.beginPath(); ctx.moveTo(e.pts[e.cut].x, e.pts[e.cut].y);
    for (let i = e.cut + 1; i < e.pts.length; i++) ctx.lineTo(e.pts[i].x, e.pts[i].y);
    ctx.stroke(); ctx.restore();
  }
  if (e && e.type === 'sym' && isVisible(e) && st.tool === 'select') {   // 動かした傍記：元の位置から点線（画面だけ）
    ctx.save(); ctx.strokeStyle = HILITE; ctx.lineWidth = 1 / view.z; ctx.setLineDash([3 / view.z, 3 / view.z]);
    for (const L of labelSpots(e)) if (L.ref.lo) { ctx.beginPath(); ctx.moveTo(L.bx, L.by); ctx.lineTo(L.x, L.y); ctx.stroke(); }
    ctx.restore();
  }
  drawPreview(ctx, g);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (e && isVisible(e) && st.tool !== 'erase') drawGrips(e);
  if (st.mouseIn && !st.pan) drawSnapMarker();
}

/* ---------- 表示操作 ---------- */
function resize() {
  dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(wrap.clientWidth * dpr));
  cv.height = Math.max(1, Math.round(wrap.clientHeight * dpr));
  render();
}
function fit() {
  const [pw, ph] = paperSize(), S = doc.scale;
  const W = cv.clientWidth, H = cv.clientHeight;
  const z = Math.min(W / (pw * S), H / (ph * S)) * 0.92;
  view.z = z;
  view.ox = W / 2 - (doc.paper.x + pw * S / 2) * z;
  view.oy = H / 2 - (doc.paper.y + ph * S / 2) * z;
  render();
}
function zoomAt(sx, sy, f) {
  const w = toWorld(sx, sy);
  view.z = Math.min(20, Math.max(0.002, view.z * f));
  view.ox = sx - w.x * view.z;
  view.oy = sy - w.y * view.z;
  st.raw = toWorld(sx, sy);
  updateCursor();
  render();
}
function panBy(dx, dy) {
  view.ox += dx; view.oy += dy;
  if (st.mouse) { st.raw = toWorld(st.mouse.x, st.mouse.y); updateCursor(); }
  render();
}

/* ---------- 当たり判定 ---------- */
const isOpening = d => d.cat === 'arch' && !d.column;   // 建具（出入り口の印を付けられる）
const openMode = d => (d && isOpening(d) ? st.openMode : 'size');
// 壁に付けたとき、壁芯から記号の基準点までの距離
function symOffset(def, A, e) {
  if (def.unit === 'paper') return A.d2 + (def.wallOff || 0) * symK(def, e) * doc.scale;
  return def.faceMount ? A.d2 : 0;
}
function symExtents(e) {   // 実寸記号のローカル範囲
  const d = SYM[e.kind], m = doc.scale * symK(d, e);
  const w = e.w || d.w, d1 = e.d1 ?? m, d2 = e.d2 ?? m;
  if (e.kind === 'door') return { x0: -w / 2, x1: w / 2, y0: -d1, y1: d2 + w };
  if (e.kind === 'slideIn') return { x0: -w / 2, x1: w * 1.5, y0: -d1, y1: d2 };
  if (e.kind === 'slideOut') return { x0: -w / 2 - 0.05 * w, x1: w * 1.55, y0: -d1, y1: d2 + 1.2 * m };
  if (e.kind === 'baselight') return { x0: -w / 2, x1: w / 2, y0: -m, y1: m };
  if (e.kind === 'aircon') return { x0: -w / 2, x1: w / 2, y0: 0, y1: 3.8 * m };
  if (e.kind === 'vent') return { x0: -1.0 * m, x1: 1.0 * m, y0: -d1 - 2.6 * m, y1: d2 + 4.4 * m };
  return { x0: -w / 2, x1: w / 2, y0: -d1, y1: d2 };
}
function entDist(e, p) {
  switch (e.type) {
    case 'line': case 'wire': {
      let m = Infinity;
      for (const [a, b] of segsOf(e)) m = Math.min(m, distToSeg(p, a, b).d);
      return m;
    }
    case 'wall': {
      const w = wallSeg(e);
      return w ? Math.max(0, distToSeg(p, w.a, w.b).d - Math.max(w.tl, w.tr)) : Infinity;
    }
    case 'dim': { const G = dimGeom(e); return G ? distToSeg(p, G.q1, G.q2).d : Infinity; }
    case 'sym': {
      const d = SYM[e.kind]; if (!d) return Infinity;
      const l = toLocal(e, p);
      if (e.kind === 'set') {
        const b = setBox(e), m = symK(d, e) * doc.scale;
        const dx = Math.max(b.x0 * m - l.x, 0, l.x - b.x1 * m), dy = Math.max(b.y0 * m - l.y, 0, l.y - b.y1 * m);
        return Math.hypot(dx, dy);
      }
      if (d.unit === 'paper') return Math.max(0, Math.hypot(l.x, l.y) - (d.hit || 2) * symK(d, e) * doc.scale);
      const b = symExtents(e);
      const dx = Math.max(b.x0 - l.x, 0, l.x - b.x1), dy = Math.max(b.y0 - l.y, 0, l.y - b.y1);
      return Math.hypot(dx, dy);
    }
    case 'text': {
      const s = (e.size || 3) * doc.scale, l = toLocal(e, p), { ax, ay } = textOff(e);
      l.x += ax; l.y += ay;
      const dx = Math.max(-l.x, 0, l.x - textWidth(e.text, s)), dy = Math.max(-s - l.y, 0, l.y - s * 0.25);
      return Math.hypot(dx, dy);   // 文字の枠からの距離（小さい文字もつかみやすく）
    }
  }
  return Infinity;
}
function hitTest(p, tol) {
  // 記号や文字を壁より優先して拾う
  const rank = e => (e.type === 'sym' || e.type === 'text' ? 0 : e.type === 'wall' ? 2 : 1);
  let best = null, bk = null;
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (!isEditable(e)) continue;
    const d = entDist(e, p);
    if (d > tol) continue;
    const k = [rank(e), d];
    if (!bk || k[0] < bk[0] || (k[0] === bk[0] && k[1] < bk[1])) { bk = k; best = e; }
  }
  return best;
}
function vertexHit(e, p, tol) {
  const pts = keyPts(e);
  for (let i = 0; i < pts.length; i++) if (dist(pts[i], p) <= tol) return i;
  return null;
}

/* ---------- 道具 ---------- */
function setTool(t, kind) {
  const wasSym = st.tool === 'sym';
  st.tool = t; st.pts = []; st.wireEnd = null; st.input = '';
  if (t === 'sym') {
    const d = SYM[kind];
    const keepLock = wasSym && d.wall ? st.place.lockId : null;   // 同じ壁に続けて別の記号を付けられる
    Object.assign(st.place, { kind, rotUser: 0, rot: 0, flip: false, label: d.label || '', w: d.w || 0, lockId: keepLock, hover: null, t1: null, span: null, count: 1, panes: 2 });
  } else st.place.lockId = null;
  if (t !== 'select') selectOnly(null);
  showTab('props');
  updateToolUI(); refreshProps(); updateCursor(); updateStatus(); render();
}
function toolClick(p) {
  switch (st.tool) {
    case 'wall': case 'line':
      if (st.pts.length) {
        const a = st.pts[st.pts.length - 1];
        if (dist(a, p) > 1e-6) {
          pushUndo();
          if (st.tool === 'wall') addEntity({ type: 'wall', layer: 'arch', x1: a.x, y1: a.y, x2: p.x, y2: p.y, tl: st.wallL, tr: st.wallR });
          else {
            const ln = { type: 'line', layer: 'arch', style: st.lineStyle, x1: a.x, y1: a.y, x2: p.x, y2: p.y };
            if (st.lineArrowAt !== 'none') { ln.arrowAt = st.lineArrowAt; ln.arrow = st.lineArrow; }
            addEntity(ln);
          }
          changed();
        }
      }
      st.pts = [{ x: p.x, y: p.y }];
      break;
    case 'wire': {
      if (st.wireMode === 'ends') {
        if (!st.pts.length) st.pts.push({ x: p.x, y: p.y });
        else if (!st.wireEnd) { if (dist(st.pts[0], p) > 1e-6) st.wireEnd = { x: p.x, y: p.y }; }
        else {
          const last = st.pts[st.pts.length - 1];
          if (dist(last, p) > 1e-6 && dist(st.wireEnd, p) > 1e-6) st.pts.push({ x: p.x, y: p.y });
        }
        break;
      }
      const last = st.pts[st.pts.length - 1];
      if (!last || dist(last, p) > 1e-6) st.pts.push({ x: p.x, y: p.y });
      // 記号の中心で終われば自動で確定（始点以外）
      if (st.pts.length >= 2 && st.snap && st.snap.type === 'center') { finishWire(); return; }
      break;
    }
    case 'dim':
      if (st.pts.length < 2) {
        if (st.pts.length === 1 && dist(st.pts[0], p) < 1e-6) break;
        st.pts.push({ x: p.x, y: p.y });
      } else {
        const [a, b] = st.pts;
        pushUndo();
        addEntity({ type: 'dim', layer: 'dim', x1: a.x, y1: a.y, x2: b.x, y2: b.y, off: dimOffset(a, b, p) });
        st.pts = [];
        changed();
      }
      break;
    case 'text': {
      const t = prompt('文字を入力してください', '');
      if (t) { pushUndo(); const te = { type: 'text', layer: 'note', x: p.x, y: p.y, text: t, size: st.textSize, rot: 0 };
        if (st.textAnchor !== 'bl') te.anchor = st.textAnchor;
        addEntity(te); changed(); }
      break;
    }
    case 'sym': {
      const P = st.place, d = SYM[P.kind];
      if (d.wall && st.placePick && P.lockId == null && P.hover) {   // まず取り付ける壁を選ぶ
        P.lockId = P.hover.id;
        refreshProps();
        break;
      }
      const mode = openMode(d);
      if (mode !== 'size') {
        if (!P.attached) { toast('建具を付ける壁の上でクリックしてください'); break; }
        if (mode === 'ends' && P.t1 == null) {   // 1点目
          P.t1 = P.wallT; P.t1Wall = P.wallId;
          break;
        }
        if (!P.span || !P.span.ok) { toast(mode === 'fit' ? '柱や壁に挟まれた区間が見つかりません' : '幅が狭すぎます'); P.t1 = null; break; }
      }
      pushUndo();
      addEntity(buildSym(p));
      P.t1 = null;
      changed();
      break;
    }
  }
  updateCursor(); updateStatus(); render();
}
// 描く設定から作る配線（電線の種類・太さ・表記を含む）
function wireDefaults() {
  const e = { type: 'wire', wtype: st.wireType, count: st.wireCount, r: st.wireR };
  if (st.wireCable) { e.cable = st.wireCable; if (st.wireSize) e.csize = st.wireSize; }
  if (st.wireMark) { e.mark = true; if (st.wireMarkDir === 'horiz') e.markDir = 'horiz'; }
  if (st.wireCirc) { e.circ = st.wireCirc; if (st.wireVolt === '200') e.volt = '200'; }
  return e;
}
// 点 p が中心にある記号（器具セットは中の各器具の中心）
function symAtCenter(p) {
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    if (e.type !== 'sym' || !isVisible(e)) continue;
    for (const q of e.kind === 'set' ? setCenters(e) : [{ x: e.x, y: e.y }]) if (dist(q, p) < 1e-3) return e;
  }
  return null;
}
const omitDrawing = () => st.tool === 'wire' && st.wireMode === 'ends' && st.wireOmit;
function finishWire() {
  if (omitDrawing() && st.wireEnd && st.pts.length < 2) {   // 留め地点がまだない
    toast('配線省略：矢印で止める場所を左クリックしてから、右クリックで確定してください');
    return;
  }
  const omit = omitDrawing() && st.wireEnd;
  const all = st.wireMode === 'ends' ? (st.wireEnd ? [...st.pts, st.wireEnd] : []) : st.pts;
  st.wireEnd = null;
  const pts = all.filter((p, i, a) => i === 0 || dist(p, a[i - 1]) > 1e-6);
  if (pts.length >= 2) {
    pushUndo();
    const e = { ...wireDefaults(), layer: 'elec', pts };
    if (omit && pts.length >= 3) { e.cut = pts.length - 2; e.arrow = st.wireArrow; }
    const src = symAtCenter(pts[0]);   // 始点が記号の中心なら、その記号の色で引く（引いた時だけ。後で記号の色を変えても配線はそのまま）
    if (src && src.color) e.color = src.color;
    addEntity(e);
    changed();
  }
  st.pts = [];
  render();
}
function finishOrCancel() {
  if (st.tool === 'wire' && st.pts.length) finishWire();
  else if (st.pts.length) { st.pts = []; st.wireEnd = null; }
  else if (st.tool === 'sym' && st.place.t1 != null) { st.place.t1 = null; updateCursor(); }
  else if (st.tool === 'sym' && st.place.lockId != null) { st.place.lockId = null; refreshProps(); updateCursor(); }
  else if (st.tool !== 'select') { setTool('select'); return; }
  else { selectOnly(null); refreshProps(); }
  st.input = '';
  updateStatus(); render();
}
function escape() {
  if (st.input) st.input = '';
  else if (st.pts.length) { st.pts = []; st.wireEnd = null; }
  else if (st.tool === 'sym' && st.place.t1 != null) { st.place.t1 = null; updateCursor(); }
  else if (st.tool === 'sym' && st.place.lockId != null) { st.place.lockId = null; refreshProps(); updateCursor(); }
  else if (st.tool !== 'select') { setTool('select'); return; }
  else { selectOnly(null); refreshProps(); }
  updateStatus(); render();
}
function applyInput() {
  const len = parseFloat(st.input);
  st.input = '';
  const b = basePoint();
  if (!(len > 0) || !b) { updateStatus(); render(); return; }
  const v = { x: st.cur.x - b.x, y: st.cur.y - b.y }, l = Math.hypot(v.x, v.y);
  const dir = l > 1e-9 ? { x: v.x / l, y: v.y / l } : { x: 1, y: 0 };
  toolClick({ x: b.x + dir.x * len, y: b.y + dir.y * len });
}
function deleteSel() {
  if (st.sels.length > 1) {   // まとめて削除（ロックしたレイヤーのものは残す）
    const del = new Set(selList().filter(isEditable));
    if (!del.size) return;
    pushUndo();
    doc.entities = doc.entities.filter(x => !del.has(x));
    selectOnly(null);
    changed();
    return;
  }
  const e = selEnt();
  if (!e || !isEditable(e)) return;
  if (e.type === 'wire' && st.vsel != null && e.pts.length > 2 && st.vsel > 0 && st.vsel < e.pts.length - 1) {
    pushUndo(); e.pts.splice(st.vsel, 1);   // 中継点だけ消す
    if (e.cut != null && st.vsel <= e.cut) { e.cut--; if (e.cut < 1) { delete e.cut; delete e.arrow; delete e.omitText; } }
    st.vsel = null; changed(); return;
  }
  pushUndo();
  doc.entities = doc.entities.filter(x => x !== e);
  selectOnly(null);
  changed();
}
function rotateOrFlip(kind) {
  if (st.tool === 'sym') {
    if (kind === 'rot') st.place.rotUser = normDeg(st.place.rotUser + 90);
    else st.place.flip = !st.place.flip;
    updateCursor(); render(); return;
  }
  if (st.sels.length > 1) { if (kind === 'rot') rotateGroup(selList().filter(isEditable)); return; }
  const e = selEnt();
  if (!e || !isEditable(e) || (e.type !== 'sym' && e.type !== 'text')) return;
  pushUndo();
  if (kind === 'rot') e.rot = normDeg((e.rot || 0) + 90);
  else if (e.type === 'sym') e.flip = !e.flip;
  changed();
}

// まとめて 90°回す。中心は全体の外形の中央（グリッドに合わせ、グリッド上の点がグリッドに乗ったままになるように）
function rotateGroup(list) {
  const boxes = list.map(entBox).filter(Boolean);
  if (!boxes.length) return;
  const c = gridRound({ x: (Math.min(...boxes.map(b => b.x0)) + Math.max(...boxes.map(b => b.x1))) / 2,
    y: (Math.min(...boxes.map(b => b.y0)) + Math.max(...boxes.map(b => b.y1))) / 2 });
  const R = (x, y) => ({ x: c.x - (y - c.y), y: c.y + (x - c.x) });   // 画面で時計回りに 90°
  const V = o => (o ? { x: -o.y, y: o.x } : o);   // 画面の向きのずれ（傍記・表記など）も回す
  pushUndo();
  for (const e of list) {
    switch (e.type) {
      case 'line': case 'wall': case 'dim': {
        const a = R(e.x1, e.y1), b = R(e.x2, e.y2);
        e.x1 = a.x; e.y1 = a.y; e.x2 = b.x; e.y2 = b.y; break;
      }
      case 'wire':
        e.pts = e.pts.map(p => R(p.x, p.y));
        if (e.mo) e.mo = V(e.mo);
        if (e.co) e.co = V(e.co);
        break;
      default: {
        const q = R(e.x, e.y);
        e.x = q.x; e.y = q.y; e.rot = normDeg((e.rot || 0) + 90);
        if (e.lo) e.lo = V(e.lo);
        for (const it of e.items || []) if (it.lo) it.lo = V(it.lo);
      }
    }
  }
  changed();
}

/* ---------- マウス ---------- */
function screenPos(ev) { const r = cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }
function startPan(s) { st.pan = { sx: s.x, sy: s.y, ox: view.ox, oy: view.oy }; cv.classList.add('panning'); }
cv.addEventListener('mousemove', ev => {
  const s = screenPos(ev);
  st.mouse = s; st.mouseIn = true;
  if (st.rdown && !st.pan && Math.hypot(s.x - st.rdown.x, s.y - st.rdown.y) > 4) startPan(st.rdown);
  if (st.pan) {
    view.ox = st.pan.ox + s.x - st.pan.sx; view.oy = st.pan.oy + s.y - st.pan.sy;
    render(); return;
  }
  st.raw = toWorld(s.x, s.y); st.shift = ev.shiftKey; st.ctrl = ev.ctrlKey || ev.metaKey;
  updateCursor();
  if (st.drag) dragMove();
  updateStatus(); render();
});
cv.addEventListener('mouseleave', () => { st.mouseIn = false; render(); });
cv.addEventListener('mousedown', ev => {
  cv.focus();
  const s = screenPos(ev);
  if (ev.button === 1 || (ev.button === 0 && st.space)) { startPan(s); ev.preventDefault(); return; }
  if (ev.button === 2) { st.rdown = s; return; }   // 右ドラッグで画面移動、動かさなければ確定・取消
  if (ev.button !== 0) return;
  st.raw = toWorld(s.x, s.y); st.shift = ev.shiftKey; st.ctrl = ev.ctrlKey || ev.metaKey;
  updateCursor();
  if (st.tool === 'select') selectPress(s);
  else if (st.tool === 'erase') erasePress();
  else if (st.tool === 'paper') {
    st.drag = { type: 'paper', start: { ...st.raw }, orig: { x: doc.paper.x, y: doc.paper.y }, before: JSON.stringify(doc), moved: false };
  } else toolClick(st.cur);
});
window.addEventListener('mouseup', ev => {
  if (ev.button === 2 && st.rdown) {
    const panned = !!st.pan;
    st.rdown = null;
    if (panned) { st.pan = null; cv.classList.remove('panning'); } else finishOrCancel();
    return;
  }
  if (st.pan) { st.pan = null; cv.classList.remove('panning'); return; }
  if (st.drag) {
    const d = st.drag;
    st.drag = null;
    if (d.type === 'box') finishBox(d);
    else if (d.collapse != null && !d.moved) selectOnly(d.collapse);   // 複数選択の 1 つをクリックしただけ → それだけを選ぶ
    if (d.moved) changed(); else refreshProps();
    updateCursor(); updateStatus(); render();
  }
});
cv.addEventListener('dblclick', () => {
  if (st.tool === 'wire') { finishWire(); return; }
  const e = selEnt();
  if (st.tool === 'select' && e && e.type === 'wire' && isEditable(e)) {   // 中継点を追加
    const tol = 8 / view.z;
    if (vertexHit(e, st.raw, tol) != null) return;
    let bi = -1, bd = Infinity, bq = null;
    for (let i = 0; i < e.pts.length - 1; i++) {
      const r = distToSeg(st.raw, e.pts[i], e.pts[i + 1]);
      if (r.d < bd) { bd = r.d; bi = i; bq = r.q; }
    }
    if (bi >= 0 && bd <= tol) {
      const q = st.snap && st.snap.type ? { x: st.cur.x, y: st.cur.y } : bq;
      pushUndo(); e.pts.splice(bi + 1, 0, { x: q.x, y: q.y }); st.vsel = bi + 1;
      if (e.cut != null && bi + 1 <= e.cut) e.cut++;
      changed();
    }
    return;
  }
  if (st.tool === 'select' && e && e.type === 'text' && isEditable(e)) {
    const t = prompt('文字', e.text);
    if (t != null && t.trim() && t !== e.text) { pushUndo(); e.text = t; changed(); }
  }
});
cv.addEventListener('contextmenu', ev => ev.preventDefault());
cv.addEventListener('wheel', ev => {
  ev.preventDefault();
  const s = screenPos(ev);
  zoomAt(s.x, s.y, Math.exp(-ev.deltaY * 0.0015));
}, { passive: false });

function selectPress(screen) {
  const tol = 8 / view.z, cur = selEnt();
  if (st.shift) {   // Shift：クリックで選択に足す・外す、何もない所のドラッグで範囲選択
    const h = hitTest(st.raw, tol);
    if (h) {
      const ids = st.sels.includes(h.id) ? st.sels.filter(id => id !== h.id) : [...st.sels, h.id];
      selectMany(ids);
      showTab('props');
    } else st.drag = { type: 'box', a: { ...st.raw }, b: { ...st.raw }, sx: screen.x, sy: screen.y };
    refreshProps(); render(); return;
  }
  if (cur && isEditable(cur)) {
    const vi = vertexHit(cur, st.raw, tol);
    if (vi != null) { st.vsel = vi; st.drag = { type: 'vertex', id: cur.id, vi, before: JSON.stringify(doc), moved: false }; render(); return; }
  }
  const lh = labelHit(st.raw, 2 / view.z);
  if (lh) {   // 傍記をつかんだら、傍記だけを動かす
    selectOnly(lh.e.id); showTab('props');
    st.drag = { type: 'label', id: lh.e.id, ref: lh.L.ref, start: { ...st.raw }, orig: { ...(lh.L.ref.lo || { x: 0, y: 0 }) }, before: JSON.stringify(doc), moved: false };
    refreshProps(); render(); return;
  }
  const mh = markHit(st.raw, 2 / view.z);
  if (mh) {   // 電線の表記をつかんだら、表記だけを動かす
    selectOnly(mh.e.id); showTab('props');
    st.drag = { type: 'label', key: 'mo', id: mh.e.id, ref: mh.e, start: { ...st.raw }, orig: { ...(mh.e.mo || { x: 0, y: 0 }) }, before: JSON.stringify(doc), moved: false };
    refreshProps(); render(); return;
  }
  const ch = circHit(st.raw, 1 / view.z);
  if (ch) {   // 回路番号をつかんだら、回路番号だけを動かす
    selectOnly(ch.e.id); showTab('props');
    st.drag = { type: 'label', key: 'co', id: ch.e.id, ref: ch.e, start: { ...st.raw }, orig: { ...(ch.e.co || { x: 0, y: 0 }) }, before: JSON.stringify(doc), moved: false };
    refreshProps(); render(); return;
  }
  const th = tickHit(st.raw, Math.max(4 / view.z, 0.3 * doc.scale));
  if (th) {   // 条数の斜線をつかんだら、配線に沿って斜線だけを動かす
    selectOnly(th.e.id); showTab('props');
    st.drag = { type: 'tick', id: th.e.id, s0: th.G.s, g0: polyProject(visPts(th.e), st.raw), before: JSON.stringify(doc), moved: false };
    refreshProps(); render(); return;
  }
  const h = hitTest(st.raw, tol);
  if (h && st.sels.length > 1 && st.sels.includes(h.id)) {   // 選んでいるものをまとめて動かす
    const s = snapAt(st.raw, { exclude: h.id });
    const group = selList().filter(isEditable).map(x => ({ id: x.id, orig: clone(x) }));
    st.drag = { type: 'move', id: h.id, group, collapse: h.id, start: { x: s.x, y: s.y }, before: JSON.stringify(doc), moved: false };
    showTab('props'); render(); return;
  }
  selectOnly(h ? h.id : null);
  if (h) showTab('props');
  if (h && h.type === 'text') {   // 文字：つかんだ所にいちばん近い角か中心を、吸着点に合わせて動かす
    let ref = null;
    for (const k of ['tl', 'tr', 'bl', 'br', 'mc']) { const q = textPt(h, k); if (!ref || dist(q, st.raw) < dist(ref, st.raw)) ref = q; }
    st.drag = { type: 'move', id: h.id, text: true, ref, grab: { ...st.raw }, start: ref, orig: clone(h), before: JSON.stringify(doc), moved: false };
  } else if (h) {
    const s = snapAt(st.raw, { exclude: h.id });
    st.drag = { type: 'move', id: h.id, start: { x: s.x, y: s.y }, orig: clone(h), before: JSON.stringify(doc), moved: false };
  } else startPan(screen);   // 何もない所をドラッグ → 画面移動
  refreshProps(); render();
}
// 図形の外形（実寸の四角）。範囲選択で、四角にすっぽり入るかを見る
function entBox(e) {
  let P = [];
  const S = doc.scale;
  switch (e.type) {
    case 'wall': P = wallPoly(e, allWalls()) || keyPts(e); break;
    case 'line': P = keyPts(e); break;
    case 'dim': { const G = dimGeom(e); P = G ? [G.a, G.b, G.q1, G.q2] : keyPts(e); break; }
    case 'wire': P = visPts(e); break;
    case 'text': P = ['tl', 'tr', 'bl', 'br'].map(k => textPt(e, k)); break;
    case 'sym': {
      const d = SYM[e.kind];
      if (!d) break;
      const r = rad(e.rot || 0), cs = Math.cos(r), sn = Math.sin(r), f = e.flip ? -1 : 1;
      const W = (x, y) => ({ x: e.x + (x * f) * cs - y * sn, y: e.y + (x * f) * sn + y * cs });
      if (e.kind === 'set') { const b = setBox(e), m = symK(d, e) * S; P = [W(b.x0 * m, b.y0 * m), W(b.x1 * m, b.y0 * m), W(b.x0 * m, b.y1 * m), W(b.x1 * m, b.y1 * m)]; }
      else if (d.unit === 'paper') { const R = (d.hit || 2) * symK(d, e) * S; P = [{ x: e.x - R, y: e.y - R }, { x: e.x + R, y: e.y + R }]; }
      else { const b = symExtents(e); P = [W(b.x0, b.y0), W(b.x1, b.y0), W(b.x0, b.y1), W(b.x1, b.y1)]; }
      break;
    }
  }
  if (!P.length) return null;
  return { x0: Math.min(...P.map(q => q.x)), y0: Math.min(...P.map(q => q.y)), x1: Math.max(...P.map(q => q.x)), y1: Math.max(...P.map(q => q.y)) };
}
// 範囲選択の確定：四角にすっぽり入った図形を選択に足す
function finishBox(d) {
  if (Math.hypot(st.mouse.x - d.sx, st.mouse.y - d.sy) < 4) return;   // ほとんど動かしていない
  const x0 = Math.min(d.a.x, d.b.x), x1 = Math.max(d.a.x, d.b.x), y0 = Math.min(d.a.y, d.b.y), y1 = Math.max(d.a.y, d.b.y);
  const hit = doc.entities.filter(e => {
    if (!isEditable(e)) return false;
    const b = entBox(e);
    return b && b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
  }).map(e => e.id);
  selectMany([...st.sels, ...hit]);
  if (st.sels.length) showTab('props');
}
function erasePress() {
  const h = hitTest(st.raw, 8 / view.z);
  if (!h) return;
  selectOnly(h.id); renderNow();
  setTimeout(() => {   // 赤く表示してから確認する
    if (confirm(`この${entName(h)}を削除しますか？`)) {
      pushUndo(); doc.entities = doc.entities.filter(x => x !== h); changed();
    }
    selectOnly(null); render();
  }, 30);
}
function entName(e) {
  if (e.type === 'sym') return (SYM[e.kind] || {}).name || '記号';
  return { wall: '壁', line: '線', wire: '配線', dim: '寸法', text: '文字' }[e.type] || '図形';
}
function markMoved(d) {
  if (d.moved) return;
  undoStack.push(d.before); if (undoStack.length > 200) undoStack.shift();
  redoStack.length = 0;
  d.moved = true;
}
function dragMove() {
  const d = st.drag, e = d.id != null ? byId(d.id) : null;
  if (d.type === 'box') { d.b = { ...st.raw }; return; }
  if (d.type === 'move' && d.group) {   // まとめて移動（壁への吸着はしない）
    const dx = st.cur.x - d.start.x, dy = st.cur.y - d.start.y;
    if (!d.moved && !dx && !dy) return;
    markMoved(d);
    for (const it of d.group) { const x = byId(it.id); if (x) translateFrom(x, it.orig, dx, dy); }
    return;
  }
  if (d.type === 'move' && e) {
    const def = e.type === 'sym' && SYM[e.kind];
    if (def && def.wall && !st.ctrl) {   // 壁付きの記号は壁に沿って動かす
      const w = nearestWall(st.raw, 20);
      if (w) {
        const A = attachTo(w, st.raw);
        const off = symOffset(def, A, e);
        const nx = A.q.x + A.n.x * off, ny = A.q.y + A.n.y * off;
        if (!d.moved && Math.abs(nx - e.x) < 1e-6 && Math.abs(ny - e.y) < 1e-6) return;
        markMoved(d);
        e.x = nx; e.y = ny; e.rot = normDeg(deg(A.rot));
        if (def.unit === 'world' && (!def.column || e.fit)) {
          e.d1 = A.d1; e.d2 = A.d2;
          if (def.column && A.d1 + A.d2 > 0) e.w = A.d1 + A.d2;
        }
        st.snap = { x: A.q.x, y: A.q.y, type: A.type };
        return;
      }
    }
    let to = st.cur;
    if (d.text) {   // 文字：つかんだ角（中心）を、マウスに付いていく位置で吸着させる
      const v = { x: d.ref.x + st.raw.x - d.grab.x, y: d.ref.y + st.raw.y - d.grab.y };
      to = st.ctrl ? { ...v, type: null } : snapAt(v, { exclude: e.id });
      st.snap = to.type ? to : null;
    }
    const dx = to.x - d.start.x, dy = to.y - d.start.y;
    if (!d.moved && !dx && !dy) return;
    markMoved(d); translateFrom(e, d.orig, dx, dy);
  } else if (d.type === 'label' && e) {   // 用紙上で 0.1mm 刻み
    const S = doc.scale, q = v => Math.round(v * 10) / 10;
    const x = q(d.orig.x + (st.raw.x - d.start.x) / S), y = q(d.orig.y + (st.raw.y - d.start.y) / S);
    const key = d.key || 'lo', o = d.ref[key] || { x: 0, y: 0 };
    if (o.x === x && o.y === y) return;
    markMoved(d);
    if (!x && !y) delete d.ref[key]; else d.ref[key] = { x, y };
  } else if (d.type === 'tick' && e) {   // 斜線を配線に沿って（見える配線の始点からの長さ）
    const P = visPts(e), L = polyLen(P);
    const v = Math.round(Math.max(0, Math.min(L, d.s0 + polyProject(P, st.raw) - d.g0)));
    if (e.tick === v) return;
    markMoved(d); e.tick = v;
  } else if (d.type === 'vertex' && e) {
    const p = keyPts(e)[d.vi];
    if (!d.moved && p.x === st.cur.x && p.y === st.cur.y) return;
    markMoved(d); setVertex(e, d.vi, st.cur);
  } else if (d.type === 'paper') {
    const g = doc.grid / 2;
    const dx = Math.round((st.raw.x - d.start.x) / g) * g, dy = Math.round((st.raw.y - d.start.y) / g) * g;
    if (!d.moved && !dx && !dy) return;
    markMoved(d); doc.paper.x = d.orig.x + dx; doc.paper.y = d.orig.y + dy;
  }
}

/* ---------- キーボード ---------- */
window.addEventListener('keydown', ev => {
  const tag = (ev.target.tagName || '').toLowerCase();
  if (['input', 'select', 'textarea'].includes(tag)) return;
  const k = ev.key, lk = k.toLowerCase();
  if (k === 'Control' || k === 'Meta') { st.ctrl = true; updateCursor(); render(); return; }
  if (ev.ctrlKey || ev.metaKey) {
    if (lk === 'z' && !ev.shiftKey) undo();
    else if (lk === 'y' || (lk === 'z' && ev.shiftKey)) redo();
    else if (lk === 's') save(ev.shiftKey);
    else if (lk === 'o') openFile();
    else if (lk === 'p') printDoc();
    else return;
    ev.preventDefault(); return;
  }
  if (k === ' ') { st.space = true; ev.preventDefault(); return; }
  if (k === 'Shift') { st.shift = true; updateCursor(); render(); return; }
  const arrows = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  if (arrows[k]) { const step = ev.shiftKey ? 300 : 80; panBy(arrows[k][0] * step, arrows[k][1] * step); ev.preventDefault(); return; }
  if (/^[0-9.]$/.test(k) && ['line', 'wall', 'wire', 'dim'].includes(st.tool) && basePoint()) {
    st.input += k; updateStatus(); render(); return;
  }
  if (k === 'Backspace' && st.input) { st.input = st.input.slice(0, -1); updateStatus(); render(); ev.preventDefault(); return; }
  if (k === 'Enter') { if (st.input) applyInput(); else finishOrCancel(); ev.preventDefault(); return; }
  if (k === 'Escape') { const dc = document.querySelector('.dlg button:last-child'); if (dc) dc.click(); else escape(); return; }
  if (k === 'Backspace' && st.tool === 'wire' && st.pts.length) {   // 描いている配線を1つ戻す
    if (st.pts.length > 1) st.pts.pop(); else if (st.wireEnd) st.wireEnd = null; else st.pts = [];
    updateCursor(); updateStatus(); render(); ev.preventDefault(); return;
  }
  if (k === 'Delete' || k === 'Backspace') { deleteSel(); ev.preventDefault(); return; }
  if (k === 'F3') { toggle('osnap'); ev.preventDefault(); return; }
  if (k === 'F8') { toggle('ortho'); ev.preventDefault(); return; }
  if (k === 'F9') { toggle('gsnap'); ev.preventDefault(); return; }
  if (k === 'Home') { fit(); return; }
  if (lk === 'r') { rotateOrFlip('rot'); return; }
  if (lk === 'f') { rotateOrFlip('flip'); return; }
  const map = { v: 'select', k: 'wall', l: 'line', w: 'wire', d: 'dim', t: 'text', p: 'paper', e: 'erase' };
  if (map[lk]) setTool(map[lk]);
});
window.addEventListener('keyup', ev => {
  if (ev.key === ' ') st.space = false;
  if (ev.key === 'Shift') { st.shift = false; updateCursor(); render(); }
  if (ev.key === 'Control' || ev.key === 'Meta') { st.ctrl = false; updateCursor(); render(); }
});
window.addEventListener('blur', () => { st.ctrl = st.shift = st.space = false; });

/* ---------- UI ---------- */
function toggle(name) {
  st[name] = !st[name];
  updateToolUI(); updateCursor(); render();
}
function updateToolUI() {
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === st.tool));
  document.querySelectorAll('.pal button').forEach(b => b.classList.toggle('active', st.tool === 'sym' && b.dataset.kind === st.place.kind));
  const activeGroup = st.tool === 'sym' && SYM[st.place.kind] ? (SYM[st.place.kind].group || (SYM[st.place.kind].cat === 'arch' ? '建物' : '電気')) : null;
  document.querySelectorAll('#palette .pal-hdr').forEach(b => b.classList.toggle('has-active', b.dataset.group === activeGroup && b.getAttribute('aria-expanded') === 'false'));
  $('#osnapBtn').classList.toggle('on', st.osnap);
  $('#gsnapBtn').classList.toggle('on', st.gsnap);
  $('#orthoBtn').classList.toggle('on', st.ortho);
}
function hintFor() {
  if (st.drag && st.drag.type === 'move') return HINTS.moving;
  if (st.drag && st.drag.type === 'box') return HINTS.boxing;
  if (st.tool === 'wire' && st.wireMode === 'ends') return !st.pts.length ? HINTS.wireA : !st.wireEnd ? HINTS.wireB : st.wireOmit ? HINTS.wireOmit : HINTS.wireBend;
  if (st.tool !== 'sym') return HINTS[st.tool] || '';
  const d = SYM[st.place.kind];
  if (!d.wall) return HINTS.symFree + '／Ctrl押下中はスナップ無効';
  const mode = openMode(d);
  if (mode === 'ends' && (st.place.lockId != null || !st.placePick))
    return st.place.t1 == null ? '建具の片端（柱の面など）をクリック／オフセットはプロパティで指定' : 'もう片端をクリック（カーソルのある側が部屋側）／右クリック・Escで1点目を取り消し';
  if (mode === 'fit' && (st.place.lockId != null || !st.placePick))
    return '柱・壁に挟まれた区間にカーソルを合わせてクリック（カーソルのある側が部屋側）';
  if (st.place.lockId != null) return HINTS.symLocked;
  return st.placePick ? HINTS.symPick : HINTS.symFree;
}
function updateStatus() {
  $('#stCoord').textContent = `X ${Math.round(st.cur.x - doc.paper.x)}  Y ${Math.round(st.cur.y - doc.paper.y)}`;
  $('#stSnap').textContent = st.snap && st.snap.type ? `[${SNAP_NAMES[st.snap.type]}]` : '';
  $('#stInput').textContent = st.input ? `長さ入力: ${st.input}` : '';
  $('#stHint').textContent = hintFor();
}
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'checked') n.checked = !!v;
    else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids) if (c != null) n.append(c);
  return n;
}
function row(label, input) { return el('label', { class: 'prop' }, el('span', {}, label), input); }
function selectBox(options, value, onChange) {
  const s = el('select', { onchange: () => onChange(s.value) });
  for (const [v, t] of Object.entries(options)) s.append(el('option', { value: v }, t));
  s.value = value;
  return s;
}
function textBox(value, onChange, attrs) {
  const i = el('input', Object.assign({ type: 'text' }, attrs || {}));
  i.value = value == null ? '' : value;
  i.addEventListener('change', () => onChange(i.value));
  return i;
}
// 文字の大きさ：よく使う大きさのプルダウン＋数値入力（用紙上の mm）
const TEXT_SIZES = [2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10];
function sizeBox(value, onChange) {
  const wrap = el('span', { class: 'sizebox' });
  const sel = el('select', {});
  const num = el('input', { type: 'number', min: 0.5, step: 0.5, title: '用紙上の mm（印刷したときの文字の高さ）' });
  for (const v of TEXT_SIZES) sel.append(el('option', { value: String(v) }, v + ' mm' + (v === 3 ? '（標準）' : '')));
  sel.append(el('option', { value: '' }, 'その他'));
  const show = v => { num.value = v; sel.value = TEXT_SIZES.includes(v) ? String(v) : ''; };
  show(value);
  sel.addEventListener('change', () => { if (sel.value) { show(+sel.value); onChange(+sel.value); } else num.focus(); });
  num.addEventListener('change', () => { const v = parseFloat(num.value); if (!isNaN(v) && v > 0) { show(v); onChange(v); } else show(value); });
  wrap.append(sel, num, el('span', { class: 'unit' }, 'mm'));
  return wrap;
}
function numBox(value, onChange, attrs) {
  const i = el('input', Object.assign({ type: 'number' }, attrs || {}));
  i.value = value == null ? '' : value;
  i.addEventListener('change', () => { const v = parseFloat(i.value); if (!isNaN(v)) onChange(v); });
  return i;
}
// 傍記の選択：候補をすべて並べるプルダウン（入力中の文字で絞り込まない）＋自由入力
function labelBox(value, labels, onChange) {
  const OTHER = '\u0000other';
  const list = [...(labels || [])];
  if (value && !list.includes(value)) list.push(value);
  const s = el('select', {});
  s.append(el('option', { value: '' }, '（なし）'));
  for (const l of list) s.append(el('option', { value: l }, l));
  s.append(el('option', { value: OTHER }, 'その他（入力）…'));
  s.value = value || '';
  s.addEventListener('change', () => {
    if (s.value !== OTHER) { onChange(s.value); return; }
    const t = prompt('傍記を入力してください', value || '');
    if (t == null) { s.value = value || ''; return; }
    onChange(t.trim());
    refreshProps();
  });
  return s;
}
// 候補のプルダウン＋「その他（入力）」。o.none: 空の選択肢の名前（null で出さない）、o.ask: 入力のときの説明、o.fmt: 表示名
function pickBox(value, list, onChange, o = {}) {
  const OTHER = '\u0000other';
  list = [...(list || [])];
  if (value && !list.includes(value)) list.push(value);
  const s = el('select', {});
  if (o.none !== null) s.append(el('option', { value: '' }, o.none || '（なし）'));
  for (const l of list) s.append(el('option', { value: l }, o.fmt ? o.fmt(l) : l));
  s.append(el('option', { value: OTHER }, 'その他（入力）…'));
  s.value = value || '';
  s.addEventListener('change', () => {
    if (s.value !== OTHER) { onChange(s.value); return; }
    const t = prompt(o.ask || '入力してください', value || '');
    if (t == null || !t.trim()) { s.value = value || ''; return; }
    onChange(t.trim());
    refreshProps();
  });
  return s;
}
// 電線の種類を変えたときの太さ：候補にない太さなら、その種類のいちばん細いものに
const sizeFor = (cable, z) => (!CABLES[cable] || CABLES[cable].includes(z) ? z : CABLES[cable][0]);
// 電線の種類・太さ・表記の欄。get(k) / put(obj) で描く設定とプロパティの両方に使う
function cableRows(box, get, put, sel) {
  const cable = get('cable');
  box.append(row('電線', pickBox(cable, Object.keys(CABLES), v => put(v ? { cable: v, csize: sizeFor(v, get('csize')) } : { cable: undefined, csize: undefined }),
    { none: '（指定しない）', ask: '電線の種類を入力してください（例：EM-EEF、CV）' })));
  if (cable) box.append(row('太さ', pickBox(get('csize'), CABLES[cable] || [], v => put({ csize: v || undefined }),
    { none: '（なし）', ask: '太さを入力してください（例：5.5、3.5sq）', fmt: z => sizeLabel(cable, z) + (/^\d+(\.\d+)?$/.test(z) && !SQ_CABLES.includes(cable) ? ' mm' : '') })));
  box.append(row('表記する', el('input', { type: 'checkbox', checked: !!get('mark'), disabled: !cable, title: cable ? '条数の斜線のそばに電線の種類と太さを書く' : '電線を選ぶと表記できます',
    onchange: ev => put({ mark: ev.target.checked || undefined }) })));
  if (cable && get('mark')) {
    box.append(row('表記の向き', selectBox(MARK_DIRS, get('markDir') || 'along', v => put({ markDir: v === 'along' ? undefined : v }))));
    if (sel) box.append(el('div', { class: 'empty' }, `図面に「${markText(sel)}」と表記します。文字をドラッグで表記だけ動かせます`));
  }
}
// 文字の基準点（3×3 のボタン）
function anchorGrid(value, onChange) {
  const g = el('div', { class: 'anchorgrid', role: 'radiogroup' });
  for (const [k, n] of TEXT_ANCHORS) g.append(el('button', { type: 'button', class: k === value ? 'on' : '', title: n + (k === 'bl' ? '（標準）' : ''), 'aria-label': n,
    onclick: ev => { ev.preventDefault(); onChange(k); } }));
  return g;
}
// 色のプルダウン（左に色見本）。layerName を渡すと先頭に「レイヤー色」（値は ''）を置く
function colorDrop(value, onChange, layerName) {
  value = (value || '').toLowerCase();
  if (COLOR_ALIAS[value]) value = COLOR_ALIAS[value];
  const wrap = el('span', { class: 'cdrop' });
  const sw = el('span', { class: 'swatch' });
  const sel = el('select', {});
  const pick = el('input', { type: 'color', class: 'cpick', tabindex: '-1' });
  if (layerName != null) sel.append(el('option', { value: '' }, layerName === '親の色' ? '親の色' : `レイヤー色（${layerName}）`));
  for (const [v, n] of PALETTE) { const o = el('option', { value: v }, n); o.style.color = v; sel.append(o); }
  if (value && !PALETTE.some(([v]) => v === value)) { const o = el('option', { value }, 'その他 ' + value); o.style.color = value; sel.append(o); }
  sel.append(el('option', { value: '*' }, 'その他の色…'));
  sel.value = value;
  const paint = v => { sw.style.background = v || 'transparent'; sw.classList.toggle('none', !v); };
  paint(value);
  sel.addEventListener('change', () => {
    if (sel.value === '*') {
      sel.value = value; pick.value = value || '#1a1a1a';
      try { pick.showPicker(); } catch (_) { pick.click(); }
      return;
    }
    paint(sel.value); onChange(sel.value);
  });
  pick.addEventListener('change', () => onChange(pick.value.toLowerCase()));
  wrap.append(sw, sel, pick);
  return wrap;
}
function colorRow(e, set) {
  const L = layerOf(e);
  return row('色', colorDrop(e.color, v => set('color', v || undefined), L ? L.name : ''));
}

/* ---------- 集計（器具の拾い出し） ---------- */
const PLATED = ['outlet', 'outlet200', 'switch', 'tv', 'tel'];   // プレートを付ける器具（インターホン・リモコンは本体が化粧）
function tally() {
  const rows = new Map(), mats = new Map();
  for (const e of doc.entities) {
    if (e.type !== 'sym') continue;
    const d = SYM[e.kind];
    if (!d || d.cat !== 'elec') continue;
    const add = (dd, label, wm, model) => {
      const key = [dd.name, label || '', wm ? '壁付き' : '', model || ''].join('\t');
      rows.set(key, (rows.get(key) || 0) + 1);
    };
    if (e.kind === 'set') for (const it of e.items || []) { const dk = SYM[it.kind]; if (dk) add(dk, it.label, e.wallMark && dk.wallMark, e.model); }
    else add(d, e.label, e.wallMark, e.model);
    // ボックス・プレート・スイッチハンドル
    if (d.group === '配線器具') {
      const items = e.kind === 'set' ? (e.items || []) : [{ kind: e.kind }];
      const n = setGangs(e);
      mats.set(`埋込ボックス ${n}個用`, (mats.get(`埋込ボックス ${n}個用`) || 0) + 1);
      if (items.some(it => PLATED.includes(it.kind))) mats.set(`プレート ${n}連`, (mats.get(`プレート ${n}連`) || 0) + 1);
      const sw = items.filter(it => it.kind === 'switch').length;
      if (sw) mats.set('スイッチハンドル', (mats.get('スイッチハンドル') || 0) + sw);
    }
  }
  const wires = new Map();
  for (const e of doc.entities) {
    if (e.type !== 'wire') continue;
    let len = 0;
    for (let i = 0; i < e.pts.length - 1; i++) len += dist(e.pts[i], e.pts[i + 1]);
    const key = [WIRE_TYPES[e.wtype] || e.wtype, cableName(e), (e.count || 2) + '本'].join('\t');
    wires.set(key, (wires.get(key) || 0) + len);
  }
  return { rows: [...rows].sort(), wires: [...wires].sort(), mats: [...mats].sort() };
}
function refreshTally() {
  const box = $('#tally');
  if (!box || box.closest('[data-panel]').hidden) return;
  box.textContent = '';
  const { rows, wires, mats } = tally();
  if (!rows.length && !wires.length) { box.append(el('div', { class: 'empty' }, '電気の記号や配線を置くと、ここに数が出ます')); return; }
  const tbl = el('table', { class: 'tally' }, el('tr', {}, el('th', {}, '器具'), el('th', {}, '傍記'), el('th', {}, '品番'), el('th', {}, '数')));
  for (const [k, n] of rows) {
    const [name, label, wm, model] = k.split('\t');
    tbl.append(el('tr', {}, el('td', {}, name + (wm ? '（壁付き）' : '')), el('td', {}, label), el('td', {}, model), el('td', { class: 'num' }, String(n))));
  }
  box.append(tbl);
  if (mats.length) {
    const t3 = el('table', { class: 'tally' }, el('tr', {}, el('th', {}, '材料'), el('th', {}, '数')));
    for (const [k, n] of mats) t3.append(el('tr', {}, el('td', {}, k), el('td', { class: 'num' }, String(n))));
    box.append(el('h3', {}, 'ボックス・プレート'), t3);
    box.append(el('div', { class: 'empty' }, '配線器具 1 か所につきボックス 1 個。器具セットはセットの「ボックス」の大きさで数えます'));
  }
  if (wires.length) {
    const t2 = el('table', { class: 'tally' }, el('tr', {}, el('th', {}, '配線'), el('th', {}, '電線'), el('th', {}, '本数'), el('th', {}, '図上の長さ')));
    for (const [k, len] of wires) {
      const [type, cable, cnt] = k.split('\t');
      t2.append(el('tr', {}, el('td', {}, type), el('td', {}, cable || '—'), el('td', {}, cnt), el('td', { class: 'num' }, (len / 1000).toFixed(1) + ' m')));
    }
    box.append(el('h3', {}, '配線'), t2);
    box.append(el('div', { class: 'empty' }, '長さは図面上の水平距離です。立ち上がり・余長は含みません'));
  }
  const copy = el('button', { type: 'button', onclick: () => {
    const lines = ['器具\t傍記\t壁付き\t品番\t数', ...rows.map(([k, n]) => k + '\t' + n)];
    if (mats.length) lines.push('', '材料\t数', ...mats.map(([k, n]) => k + '\t' + n));
    if (wires.length) lines.push('', '配線\t電線\t本数\t長さ(m)', ...wires.map(([k, l]) => k + '\t' + (l / 1000).toFixed(1)));
    const txt = lines.join('\n');
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast('コピーしました（Excel に貼り付けできます）'), () => prompt('コピーしてください', txt));
  } }, '表をコピー');
  box.append(el('div', { style: 'margin-top:8px' }, copy));
}
function showTab(name) {
  document.querySelectorAll('#side [data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('#side [data-panel]').forEach(p => { p.hidden = p.dataset.panel !== name; });
  if (name === 'tally') refreshTally();
}
// 描く道具を選んでいるときの設定（色・描く先は共通）
function toolProps(box, title) {
  const T = { wall: '壁', line: '線', wire: '配線', dim: '寸法', text: '文字' };
  title.textContent = `描く設定: ${T[st.tool]}`;
  if (st.tool === 'wall') {
    box.append(row('左の厚さ', numBox(st.wallL, v => { st.wallL = Math.max(0, v); render(); }, { step: 5, min: 0 })));
    box.append(row('右の厚さ', numBox(st.wallR, v => { st.wallR = Math.max(0, v); render(); }, { step: 5, min: 0 })));
    box.append(el('div', { class: 'empty' }, '壁芯から、描く方向に向かって左・右の厚さ (mm)'));
  }
  if (st.tool === 'text') {
    box.append(row('大きさ', sizeBox(st.textSize, v => { st.textSize = v; render(); })));
    box.append(row('基準点', anchorGrid(st.textAnchor, k => { st.textAnchor = k; refreshProps(); render(); })));
    box.append(el('div', { class: 'empty' }, '印刷したときの文字の高さ（mm）。置いた後も、選択するとプロパティで大きさ・内容を変えられます'));
  }
  if (st.tool === 'line') {
    box.append(row('線種', selectBox(LINE_STYLES, st.lineStyle, v => { st.lineStyle = v; render(); })));
    box.append(row('矢印', selectBox(ARROW_AT, st.lineArrowAt, v => { st.lineArrowAt = v; refreshProps(); render(); })));
    if (st.lineArrowAt !== 'none') {
      box.append(row('矢印の形', selectBox(ARROWS, st.lineArrow, v => { st.lineArrow = v; render(); })));
      box.append(el('div', { class: 'empty' }, '注釈の引き出し線などに。「始点」は最初にクリックした側（指し示す物の側）に矢印が付きます'));
    }
  }
  if (st.tool === 'wire') {
    box.append(row('描き方', selectBox({ ends: '始点・終点 → 曲げ', seq: '順にたどる' }, st.wireMode,
      v => { st.wireMode = v; st.pts = []; st.wireEnd = null; refreshProps(); updateCursor(); updateStatus(); render(); })));
    box.append(row('種類', selectBox(WIRE_TYPES, st.wireType, v => { st.wireType = v; render(); })));
    box.append(row('電線本数', numBox(st.wireCount, v => { st.wireCount = Math.max(1, Math.round(v)); render(); }, { min: 1, max: 9, step: 1 })));
    const SK = { cable: 'wireCable', csize: 'wireSize', mark: 'wireMark', markDir: 'wireMarkDir' };
    cableRows(box, k => st[SK[k]], o => {
      for (const [k, v] of Object.entries(o)) st[SK[k]] = v === undefined ? (k === 'markDir' ? 'along' : k === 'mark' ? false : '') : v;
      refreshProps(); render();
    });
    circRows(box, k => (k === 'circ' ? st.wireCirc : st.wireVolt), o => {
      if ('circ' in o) st.wireCirc = o.circ || '';
      if ('volt' in o) st.wireVolt = o.volt || '100';
      refreshProps(); render();
    });
    box.append(row('角の丸み', numBox(st.wireR, v => { st.wireR = Math.max(0, v); render(); }, { min: 0, step: 1, title: '用紙上の半径 mm' })));
    if (st.wireMode === 'ends') {
      box.append(row('配線省略', el('input', { type: 'checkbox', checked: st.wireOmit, onchange: ev => { st.wireOmit = ev.target.checked; refreshProps(); updateStatus(); render(); } })));
      if (st.wireOmit) {
        box.append(row('矢印の形', selectBox(ARROWS, st.wireArrow, v => { st.wireArrow = v; render(); })));
        box.append(el('div', { class: 'empty' }, '最後に左クリックした場所に矢印を付けて、その先の配線を図面から省きます（データ上は終点までつながったまま。集計の長さも終点まで数えます）'));
      }
    }
    if (st.wireMode === 'ends') box.append(el('div', { class: 'empty' }, '始点と終点をクリックしてから、曲げる場所を左クリックで足していきます（右クリックで確定）。曲げる場所は直前の点と終点から 15°刻みの向きにそろうので、線が中途半端に傾きません'));
    box.append(el('div', { class: 'empty' }, '先に描いた配線と交わる所は、後から描いた配線が切れて表示されます'));
  }
  box.append(el('hr', { class: 'sep' }));
  box.append(row('色', colorDrop(st.color, v => { st.color = v; refreshProps(); }, '描く先')));
  const layers = Object.assign({ '': '自動' }, layerOptions());
  if (st.drawLayer && !layers[st.drawLayer]) st.drawLayer = '';
  box.append(row('描く先', selectBox(layers, st.drawLayer, v => { st.drawLayer = v; })));
}
function refreshProps() {
  const box = $('#props'), title = $('#propsTitle');
  box.textContent = '';
  if (T_DRAW.includes(st.tool)) { toolProps(box, title); return; }
  if (st.tool === 'sym') {
    const d = SYM[st.place.kind];
    title.textContent = `配置: ${d.name}`;
    if (d.wall) {
      box.append(row('壁を選択', el('input', { type: 'checkbox', checked: st.placePick,
        onchange: ev => { st.placePick = ev.target.checked; st.place.lockId = null; refreshProps(); updateCursor(); updateStatus(); render(); } })));
      if (st.place.lockId != null) {
        box.append(el('div', { class: 'empty' }, '壁を選択中。右クリック・Escで選び直し'));
      }
    }
    if (d.labelPos) box.append(row('傍記', labelBox(st.place.label, d.labels, v => { st.place.label = v; render(); })));
    if (d.wallMark) box.append(row('壁付き', el('input', { type: 'checkbox', checked: st.wallMark, title: '背面を塗って壁付きを表す', onchange: ev => { st.wallMark = ev.target.checked; render(); } })));
    if (isDevice(st.place.kind)) {
      box.append(row('個数', numBox(st.place.count || 1, v => { st.place.count = Math.max(1, Math.min(6, Math.round(v))); updateCursor(); render(); }, { min: 1, max: 6, step: 1, title: '同じボックスにまとめる数' })));
      if (st.place.kind === 'switch') box.append(el('div', { class: 'empty' }, 'スイッチは 3 個まで縦に 1 列、4 個からは 2 列（2個用ボックス）で並べます'));
    }
    if (isOpening(d)) box.append(row('出入り口', el('input', { type: 'checkbox', checked: st.entry, title: '開口の中央に出入り口の印を付ける', onchange: ev => { st.entry = ev.target.checked; render(); } })));
    if (st.place.kind === 'slide' || st.place.kind === 'window') {
      const PANES = { 2: '2枚', 3: '3枚', 4: '4枚' };
      box.append(row('枚数', selectBox(PANES, String(st.place.panes || 2), v => { st.place.panes = +v; render(); })));
    }
    if (d.column) {
      box.append(row('壁厚に合わせる', el('input', { type: 'checkbox', checked: st.colFit, onchange: ev => { st.colFit = ev.target.checked; render(); } })));
      box.append(row('寸法 mm', numBox(st.colSize, v => { st.colSize = v; render(); }, { step: 5, min: 30 })));
    } else if (isOpening(d)) {
      box.append(row('幅の決め方', selectBox({ size: '寸法を指定', ends: '両端を指定', fit: '柱・壁の間に合わせる' }, st.openMode,
        v => { st.openMode = v; st.place.t1 = null; refreshProps(); updateCursor(); updateStatus(); render(); })));
      if (st.openMode === 'size') box.append(row('幅 mm', numBox(st.place.w, v => { st.place.w = v; render(); }, { step: 10, min: 100 })));
      else box.append(row('オフセット', numBox(st.openOff, v => { st.openOff = Math.max(0, v); updateCursor(); render(); }, { step: 5, min: 0 })),
        el('div', { class: 'empty' }, '両端それぞれ、柱や壁の面からこの寸法（mm）だけ内側を建具の端にします'));
    } else if (d.w) box.append(row(d.cat === 'elec' ? '長さ mm' : '幅 mm', numBox(st.place.w, v => { st.place.w = v; render(); }, { step: 10, min: 100 })));
    box.append(el('div', { class: 'empty' }, 'R:90°回転　F:反転　Ctrl押下中:スナップ無効'));
    return;
  }
  if (st.sels.length > 1) { multiProps(box, title, selList()); return; }
  const e = selEnt();
  title.textContent = 'プロパティ';
  if (!e) { box.append(el('div', { class: 'empty' }, '図形を選択すると、ここで編集できます')); return; }
  const set = (key, v) => { pushUndo(); if (v === undefined) delete e[key]; else e[key] = v; changed(); };
  const locked = !isEditable(e);
  switch (e.type) {
    case 'wall': {
      title.textContent = '壁';
      box.append(row('左の厚さ', numBox(e.tl || 0, v => set('tl', Math.max(0, v)), { step: 5, min: 0 })));
      box.append(row('右の厚さ', numBox(e.tr || 0, v => set('tr', Math.max(0, v)), { step: 5, min: 0 })));
      const swap = el('button', { type: 'button', onclick: ev => { ev.preventDefault(); pushUndo(); [e.tl, e.tr] = [e.tr, e.tl]; changed(); } }, '左右を入れ替える');
      box.append(row('', swap));
      box.append(row('長さ', el('span', {}, `${Math.round(dist({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }))} mm（芯々）`)));
      break;
    }
    case 'line':
      title.textContent = '線';
      box.append(row('線種', selectBox(LINE_STYLES, e.style || 'thin', v => set('style', v))));
      box.append(row('矢印', selectBox(ARROW_AT, e.arrowAt || 'none', v => {
        pushUndo();
        if (v === 'none') { delete e.arrowAt; delete e.arrow; } else { e.arrowAt = v; e.arrow = e.arrow || st.lineArrow; }
        changed();
      })));
      if (e.arrowAt && e.arrowAt !== 'none') box.append(row('矢印の形', selectBox(ARROWS, e.arrow || 'hook', v => { st.lineArrow = v; set('arrow', v); })));
      box.append(row('長さ', el('span', {}, `${Math.round(dist({ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }))} mm`)));
      break;
    case 'wire':
      title.textContent = '配線';
      box.append(row('種類', selectBox(WIRE_TYPES, e.wtype, v => set('wtype', v))));
      box.append(row('電線本数', numBox(e.count || 2, v => set('count', Math.max(1, Math.round(v))), { min: 1, max: 9, step: 1 })));
      cableRows(box, k => e[k], o => {
        pushUndo();
        for (const [k, v] of Object.entries(o)) { if (v === undefined) delete e[k]; else e[k] = v; }
        if (!e.cable) { delete e.mark; delete e.markDir; delete e.mo; }
        changed();
      }, e);
      const resetRow = (label, moved, hint, fn) => box.append(row(label, el('div', { class: 'inline' },
        el('span', { class: 'muted', style: 'flex:1;align-self:center;color:var(--muted)' }, moved ? '動かしてあります' : '標準'),
        el('button', { type: 'button', disabled: !moved, title: hint, onclick: ev => { ev.preventDefault(); pushUndo(); fn(); changed(); } }, '元に戻す'))));
      if (e.mark && e.cable) resetRow('表記の位置', !!e.mo, '表記を斜線のそばの標準の位置へ戻す', () => { delete e.mo; });
      circRows(box, k => e[k], o => {
        pushUndo();
        for (const [k, v] of Object.entries(o)) { if (v === undefined) delete e[k]; else e[k] = v; }
        if (!e.circ) { delete e.volt; delete e.co; }
        st.wireCirc = e.circ || ''; st.wireVolt = e.volt || '100';   // 続けて引く配線に引き継ぐ
        changed();
      });
      if (e.circ) resetRow('回路番号の位置', !!e.co, '回路番号を標準の位置へ戻す', () => { delete e.co; });
      if ((e.count || 2) >= 3) {
        resetRow('斜線の位置', e.tick != null, '斜線をいちばん長い区間の中央（自動）へ戻す', () => { delete e.tick; });
        box.append(el('div', { class: 'empty' }, '条数の斜線はドラッグで配線に沿って動かせます'));
      }
      box.append(row('角の丸み', numBox(e.r ?? 4, v => set('r', Math.max(0, v)), { min: 0, step: 1, title: '用紙上の半径 mm。0で角ばる' })));
      box.append(row('配線省略', el('input', { type: 'checkbox', checked: isOmitted(e), onchange: ev => {
        pushUndo();
        if (ev.target.checked) {
          if (e.pts.length < 3) {   // 曲げ地点がなければ、真ん中に留め地点を作る
            const a = e.pts[0], b = e.pts[1];
            e.pts.splice(1, 0, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
          }
          e.cut = e.pts.length - 2; e.arrow = e.arrow || st.wireArrow;
        } else { delete e.cut; delete e.arrow; delete e.omitText; }
        changed();
      } })));
      if (isOmitted(e)) {
        box.append(row('矢印の形', selectBox(ARROWS, e.arrow || 'half', v => { st.wireArrow = v; set('arrow', v); })));
        box.append(row('留め地点', el('div', { class: 'inline' },
          el('button', { type: 'button', disabled: e.cut <= 1, title: '矢印を始点側の曲げ地点へ', onclick: ev => { ev.preventDefault(); set('cut', e.cut - 1); } }, '◀ 始点側'),
          el('button', { type: 'button', disabled: e.cut >= e.pts.length - 1, title: '矢印を終点側の曲げ地点へ', onclick: ev => { ev.preventDefault(); set('cut', e.cut + 1); } }, '終点側 ▶'))));
        box.append(row('行き先', textBox(e.omitText || '', v => set('omitText', v.trim() || undefined), { placeholder: '例：分電盤へ（空欄で書かない）' })));
        box.append(el('div', { class: 'empty' }, '矢印の先は図面に出ませんが、データ上は終点までつながっています。選択中は省いた部分を薄い点線で表示（印刷されません）。四角のつまみで省いた部分の経路も動かせます'));
      }
      box.append(el('div', { class: 'empty' }, '線の上をダブルクリックで中継点を追加、中継点を選んで Delete で削除'));
      break;
    case 'dim': {
      title.textContent = '寸法';
      const G = dimGeom(e);
      box.append(row('実寸', el('span', {}, `${G ? Math.round(G.len) : 0} mm`)));
      box.append(row('表示値', textBox(e.text || '', v => set('text', v), { placeholder: '空欄で実寸を表示' })));
      box.append(row('離れ mm', numBox(Math.round(e.off || 0), v => set('off', v), { step: 50 })));
      break;
    }
    case 'text':
      title.textContent = '文字';
      box.append(row('内容', textBox(e.text, v => { if (v.trim()) set('text', v); else refreshProps(); })));
      box.append(row('大きさ', sizeBox(e.size || 3, v => { st.textSize = v; set('size', v); })));
      box.append(row('回転°', numBox(e.rot || 0, v => set('rot', normDeg(v)), { step: 90 })));
      box.append(row('基準点', anchorGrid(e.anchor || 'bl', k => {   // 文字は動かさず、基準点だけを付け替える
        if (k === (e.anchor || 'bl')) return;
        pushUndo();
        const q = textPt(e, k);
        e.x = q.x; e.y = q.y;
        if (k === 'bl') delete e.anchor; else e.anchor = k;
        st.textAnchor = k;
        changed();
      })));
      box.append(el('div', { class: 'empty' }, '基準点は、内容や大きさを変えても動かない点です（右下にすると右端がそろいます）。ドラッグで動かすときは、つかんだ所にいちばん近い角か中心が吸着点に合います。文字をダブルクリックしても内容を書き換えられます'));
      break;
    case 'sym': {
      const d = SYM[e.kind] || { name: e.kind };
      title.textContent = d.name;
      if (e.kind === 'set' || isDevice(e.kind)) setProps(box, e);
      if (d.labelPos) box.append(row('傍記', labelBox(e.label, d.labels, v => set('label', v))));
      if (labelSpots(e).length) {
        const moved = hasLabelOffset(e);
        box.append(row('傍記の位置', el('div', { class: 'inline' },
          el('span', { class: 'muted', style: 'flex:1;align-self:center;color:var(--muted)' }, moved ? '動かしてあります' : '標準'),
          el('button', { type: 'button', disabled: !moved, title: '傍記を記号の標準の位置へ戻す', onclick: ev => {
            ev.preventDefault(); pushUndo();
            delete e.lo; for (const it of e.items || []) delete it.lo;
            changed();
          } }, '元に戻す'))));
        box.append(el('div', { class: 'empty' }, '傍記は文字をドラッグすると、記号から離して動かせます'));
      }
      if (d.wallMark) box.append(row('壁付き', el('input', { type: 'checkbox', checked: !!e.wallMark, onchange: ev => set('wallMark', ev.target.checked || undefined) })));
      if (isOpening(d)) box.append(row('出入り口', el('input', { type: 'checkbox', checked: !!e.entry, onchange: ev => set('entry', ev.target.checked || undefined) })));
      if (e.kind === 'slide' || e.kind === 'window') {
        const PANES = { 2: '2枚', 3: '3枚', 4: '4枚' };
        box.append(row('枚数', selectBox(PANES, String(e.panes || 2), v => {
          pushUndo(); const n = +v; if (n === 2) delete e.panes; else e.panes = n; changed();
        })));
      }
      if (d.column) {
        box.append(row('幅 mm', numBox(e.w, v => { pushUndo(); e.w = v; e.fit = false; changed(); }, { step: 5, min: 30 })));
        box.append(row('奥行 mm', numBox((e.d1 || 0) + (e.d2 || 0), v => { pushUndo(); e.d1 = e.d2 = v / 2; e.fit = false; changed(); }, { step: 5, min: 30 })));
      } else if (d.w) box.append(row(d.cat === 'elec' ? '長さ mm' : '幅 mm', numBox(e.w || d.w, v => set('w', v), { step: 10, min: 100 })));
      if (d.cat === 'elec') {
        const mags = { 0.5: '50%', 0.6: '60%', 0.7: '70%', 0.8: '80%', 0.9: '90%', 1: '100%（標準）', 1.2: '120%', 1.5: '150%' };
        const cur = String(e.mag || 1);
        if (!mags[cur]) mags[cur] = Math.round(+cur * 100) + '%';
        box.append(row('倍率', selectBox(mags, cur, v => {
          pushUndo();
          const from = symK(d, e);
          if (+v === 1) delete e.mag; else e.mag = +v;
          refitOne(e, from, symK(d, e), doc);
          changed();
        })));
      }
      box.append(row('回転°', numBox(Math.round(e.rot || 0), v => set('rot', normDeg(v)), { step: 90 })));
      box.append(row('反転', el('input', { type: 'checkbox', checked: !!e.flip, onchange: ev => set('flip', ev.target.checked) })));
      if (d.cat === 'elec') {
        box.append(row('品番', textBox(e.model || '', v => set('model', v), { placeholder: '例: WN1001' })));
        const url = textBox(e.url || '', v => set('url', v.trim()), { placeholder: 'https://… 説明書・図面' });
        const open = el('button', { type: 'button', title: '資料を開く', onclick: ev => { ev.preventDefault(); if (e.url) window.open(e.url, '_blank', 'noopener'); } }, '開く');
        box.append(row('資料', el('div', { class: 'inline' }, url, open)));
        const memo = el('textarea', {});
        memo.value = e.note || '';
        memo.addEventListener('change', () => set('note', memo.value));
        box.append(row('メモ', memo));
      }
      break;
    }
  }
  box.append(colorRow(e, set));
  layerRows(box, [e]);
  if (locked) box.querySelectorAll('input,select,textarea,button').forEach(n => { n.disabled = true; });
}
// 回路番号の欄（描く設定とプロパティで共用）。get('circ'|'volt') / put({ circ, volt })
function circRows(box, get, put) {
  const c = get('circ') || '';
  box.append(row('回路', textBox(c, v => put({ circ: v.trim() || undefined }), { placeholder: '例：1、A（空欄で書かない）', title: '数字でも英字でも。空欄なら書きません' })));
  box.append(row('電圧', selectBox(VOLTS, String(get('volt') || '100'), v => put({ volt: v === '200' ? '200' : undefined }))));
  if (c && !doc.showCirc) box.append(el('div', { class: 'empty' }, '図面設定で「回路番号」が「表示しない」になっています'));
  else if (c) box.append(el('div', { class: 'empty' }, '配線のそばに 100V は○、200V は◎で囲んで書きます。番号をドラッグで番号だけ動かせます'));
}
// レイヤーの欄：今の所属（プルダウンで移す）と「同じレイヤーを選択」
function layerRows(box, list) {
  const ids = [...new Set(list.map(x => x.layer))];
  const opts = layerOptions();
  const one = ids.length === 1 ? ids[0] : '';
  if (one && !opts[one]) opts[one] = layerById(one) ? layerPath(one) : '（なし）';
  const sel = selectBox(ids.length === 1 ? opts : Object.assign({ '': '（いろいろ）' }, opts), one, v => {
    if (!v) return;
    const mv = list.filter(isEditable);
    if (!mv.length) return;
    pushUndo();
    for (const x of mv) x.layer = v;
    changed();
  });
  box.append(row('レイヤー', sel));
  const same = el('button', { type: 'button', title: '同じレイヤーにある図形をすべて選択（表示されていて、ロックされていないもの）', onclick: ev => {
    ev.preventDefault();
    const pick = doc.entities.filter(x => ids.includes(x.layer) && isEditable(x)).map(x => x.id);
    selectMany(pick); refreshProps(); render();
    toast(`${pick.length} 個を選択しました`);
  } }, '同じレイヤーを選択');
  box.append(row('', same));
}
// 複数選択のプロパティ：全部に共通する欄だけ
function multiProps(box, title, list) {
  const types = [...new Set(list.map(x => x.type))];
  const names = {};
  for (const x of list) { const n = entName(x); names[n] = (names[n] || 0) + 1; }
  title.textContent = `${list.length} 個を選択`;
  box.append(el('div', { class: 'empty' }, Object.entries(names).map(([n, k]) => `${n} ${k}`).join('、')));
  const ed = list.filter(isEditable);
  // 全部に同じ値を入れる。v が undefined ならその項目を消す
  const setAll = (key, v, fix) => { pushUndo(); for (const x of ed) { if (v === undefined) delete x[key]; else x[key] = v; if (fix) fix(x); } changed(); };
  const common = key => { const v = list.map(x => x[key]); return v.every(y => y === v[0]) ? v[0] : null; };
  const mixed = key => list.some(x => x[key] !== list[0][key]);
  if (types.length === 1) {   // 同じ種類だけのとき、その種類の主な欄（値がばらばらなら空欄・「いろいろ」。入れると全部そろう）
    const t = types[0];
    if (t === 'wall') {
      box.append(row('左の厚さ', numBox(common('tl'), v => setAll('tl', Math.max(0, v)), { step: 5, min: 0 })));
      box.append(row('右の厚さ', numBox(common('tr'), v => setAll('tr', Math.max(0, v)), { step: 5, min: 0 })));
    }
    if (t === 'line') box.append(row('線種', selectBox(Object.assign(mixed('style') ? { '': '（いろいろ）' } : {}, LINE_STYLES), mixed('style') ? '' : (list[0].style || 'thin'), v => v && setAll('style', v))));
    if (t === 'wire') {
      box.append(row('種類', selectBox(Object.assign(mixed('wtype') ? { '': '（いろいろ）' } : {}, WIRE_TYPES), mixed('wtype') ? '' : list[0].wtype, v => v && setAll('wtype', v))));
      box.append(row('電線本数', numBox(mixed('count') ? null : (list[0].count || 2), v => setAll('count', Math.max(1, Math.round(v))), { min: 1, max: 9, step: 1 })));
      const cv = common('circ'), vv = common('volt');
      box.append(row('回路', textBox(cv ?? '', v => setAll('circ', v.trim() || undefined, x => { if (!x.circ) { delete x.volt; delete x.co; } }),
        { placeholder: mixed('circ') ? '（いろいろ）' : '例：1、A（空欄で書かない）' })));
      box.append(row('電圧', selectBox(Object.assign(mixed('volt') ? { '': '（いろいろ）' } : {}, VOLTS), mixed('volt') ? '' : String(vv || '100'),
        v => v && setAll('volt', v === '200' ? '200' : undefined))));
      box.append(row('角の丸み', numBox(mixed('r') ? null : (list[0].r ?? 4), v => setAll('r', Math.max(0, v)), { min: 0, step: 1 })));
    }
    if (t === 'text') box.append(row('大きさ', sizeBox(mixed('size') ? null : (list[0].size || 3), v => setAll('size', v))));
    if (t === 'sym' || t === 'text') box.append(row('回転°', numBox(mixed('rot') ? null : Math.round(list[0].rot || 0), v => setAll('rot', normDeg(v)), { step: 90, title: 'それぞれをその場で回します' })));
  }
  const lid = [...new Set(list.map(x => x.layer))];
  const cc = common('color');
  box.append(row('色', colorDrop(cc || '', v => setAll('color', v || undefined), lid.length === 1 && layerById(lid[0]) ? layerById(lid[0]).name : '各レイヤー')));
  if (mixed('color')) box.append(el('div', { class: 'empty' }, '（色がいろいろです。選ぶと全部そろいます）'));
  layerRows(box, list);
  box.append(el('hr', { class: 'sep' }));
  const del = el('button', { type: 'button', onclick: ev => { ev.preventDefault(); deleteSel(); } }, '削除');
  const rot = el('button', { type: 'button', title: '全体を 90°回す（R キーと同じ）', onclick: ev => { ev.preventDefault(); rotateGroup(ed); } }, '90°回転');
  box.append(row('', el('div', { class: 'inline' }, rot, del)));
  box.append(el('div', { class: 'empty' }, 'Shift＋クリックで選択に足す・外す、Shift＋何もない所のドラッグで四角く囲んで選択。選んだものの 1 つをドラッグするとまとめて動きます。Delete:削除 R:全体を回転'));
  if (ed.length < list.length) box.append(el('div', { class: 'empty' }, `ロックしたレイヤーの ${list.length - ed.length} 個は変更されません`));
}
// 器具セットの中身の編集と、単体の器具をセットにする操作
const devOptions = () => Object.fromEntries(Object.entries(SYM).filter(([k]) => isDevice(k)).map(([k, d]) => [k, d.name]));
function shiftLocalY(e, dy) {   // ローカル y 方向（壁→部屋）へ dy（実寸）だけ動かす
  const r = rad(e.rot || 0);
  e.x += -Math.sin(r) * dy; e.y += Math.cos(r) * dy;
}
function setProps(box, e) {
  const m = symK(SYM.set, e) * doc.scale;
  const addSel = selectBox(devOptions(), e.kind === 'set' ? 'outlet' : e.kind, () => {});
  const addBtn = el('button', { type: 'button', onclick: ev => {
    ev.preventDefault();
    const k = addSel.value;
    pushUndo();
    if (e.kind !== 'set') {   // 単体 → セット。基準点を器具の中心から壁の面へ
      e.items = [{ kind: e.kind, label: e.label || '' }];
      if (e.lo) { e.items[0].lo = e.lo; delete e.lo; }
      shiftLocalY(e, -devHalf(e.kind) * m);
      e.kind = 'set'; delete e.label;
    }
    e.items.push({ kind: k, label: SYM[k].label || '' });
    changed(); refreshProps();
  } }, '追加');
  if (e.kind !== 'set') {
    box.append(row('セットに', el('div', { class: 'inline' }, addSel, addBtn)));
    box.append(el('div', { class: 'empty' }, '同じボックスに入れる器具を足せます（例：コンセント＋テレビ、スイッチ 3 個）'));
    box.append(el('hr', { class: 'sep' }));
    return;
  }
  const list = el('div', { class: 'setlist' });
  e.items.forEach((it, i) => {
    const dk = SYM[it.kind] || { name: it.kind };
    const lab = dk.labels ? labelBox(it.label, dk.labels, v => { pushUndo(); it.label = v; changed(); }) : el('span', {});
    const del = el('button', { type: 'button', title: 'セットから外す', onclick: ev => {
      ev.preventDefault();
      pushUndo();
      e.items.splice(i, 1);
      if (e.items.length === 1) {   // 1 個になったら単体に戻す
        const last = e.items[0];
        e.kind = last.kind; e.label = last.label || '';
        if (last.lo) e.lo = last.lo;
        delete e.items; delete e.arr; delete e.box;
        shiftLocalY(e, devHalf(last.kind) * m);
      }
      changed(); refreshProps();
    } }, '✕');
    list.append(el('div', { class: 'setitem' }, el('span', { class: 'name' }, `${i + 1}. ${dk.name}`), lab, del));
  });
  box.append(el('div', { class: 'prop' }, el('span', {}, '中身'), list));
  box.append(row('追加', el('div', { class: 'inline' }, addSel, addBtn)));
  box.append(row('並べ方', selectBox({ auto: '自動', stack: '縦（壁から直角に）', row: '横（壁に沿って）' }, e.arr || 'auto',
    v => { pushUndo(); if (v === 'auto') delete e.arr; else e.arr = v; changed(); })));
  const auto = (() => { const t = Object.assign({}, e); delete t.box; return setGangs(t); })();
  box.append(row('ボックス', selectBox({ '': `自動（${auto}個用）`, 1: '1個用', 2: '2個用', 3: '3個用' }, e.box ? String(e.box) : '',
    v => { pushUndo(); if (v) e.box = +v; else delete e.box; changed(); refreshProps(); })));
  box.append(el('hr', { class: 'sep' }));
}
// レイヤー一覧：ツリー（上ほど手前に描かれる）。行を選んで、下のボタンで追加・名前の変更・削除
function refreshLayers() {
  const box = $('#layers');
  box.textContent = '';
  if (st.layerSel && !layerById(st.layerSel)) st.layerSel = null;
  st.hl = st.hl.filter(id => layerById(id));
  const cell = (n, t) => el('span', { class: 'ck', title: t }, n);
  box.append(el('div', { class: 'layer head' }, cell('表示', '表示（親を隠すと子も隠れます）'), cell('強調', 'ハイライト：チェックしたレイヤーだけ普通に表示し、ほかは薄く残す（画面だけ）'),
    el('span', { class: 'hcol' }, '色'), el('span', { class: 'name' }, '名前'), el('span', { class: 'ck' }, 'ロック')));
  const walk = pid => {
    [...kidsOf(pid)].reverse().forEach(L => {
      const vis = el('input', { type: 'checkbox', checked: L.visible, title: '表示（親を隠すと子も隠れます）', onchange: ev => { L.visible = ev.target.checked; refreshLayers(); changed(); } });
      const hl = el('input', { type: 'checkbox', class: 'hl', checked: st.hl.includes(L.id), title: 'ハイライト：チェックしたレイヤーだけ普通に表示し、ほかは薄く残す（画面だけ。印刷には影響しません）',
        onchange: ev => { st.hl = ev.target.checked ? [...st.hl, L.id] : st.hl.filter(x => x !== L.id); refreshLayers(); render(); } });
      const isChild = L.parent != null;
      const col = colorDrop(L.color || (isChild ? '' : '#1a1a1a'), v => { pushUndo(); L.color = v; changed(); refreshLayers(); }, isChild ? '親の色' : null);
      const lock = el('button', { type: 'button', title: 'ロック（編集禁止。親をロックすると子も）', onclick: () => { L.locked = !L.locked; refreshLayers(); changed(); } }, L.locked ? '🔒' : '🔓');
      const n = doc.entities.filter(e => e.layer === L.id).length;
      const name = el('span', { class: 'name', title: `${layerPath(L.id)}（クリックで選択、ダブルクリックで名前の変更）`, style: `padding-left:${layerDepth(L.id) * 12}px` },
        (kidsOf(L.id).length ? '▾ ' : layerDepth(L.id) ? '└ ' : '') + L.name, n ? el('small', {}, ` ${n}`) : null);
      name.addEventListener('click', () => { if (st.layerSel !== L.id) { st.layerSel = L.id; refreshLayers(); } });
      name.addEventListener('dblclick', () => renameLayer(L.id));
      const cls = ['layer', st.layerSel === L.id ? 'on' : '', !layerShown(L.id) ? 'off' : '', layerLocked(L.id) && !L.locked ? 'plock' : ''].filter(Boolean).join(' ');
      box.append(el('div', { class: cls }, el('span', { class: 'ck' }, vis), el('span', { class: 'ck' }, hl), col, name, el('span', { class: 'ck' }, lock)));
      walk(L.id);
    });
  };
  walk(null);
  const S = st.layerSel && layerById(st.layerSel);
  const isDef = S && DEFAULT_LAYERS.some(D => D.id === S.id);
  const sibs = S ? kidsOf(S.parent ?? null) : [], si = S ? sibs.indexOf(S) : -1;
  const move = d => {   // 兄弟の中で手前・奥へ（配列の中で、となりの兄弟と場所を入れ替える）
    const o = sibs[si + d];
    if (!o) return;
    pushUndo();
    const a = doc.layers.indexOf(S), b = doc.layers.indexOf(o);
    [doc.layers[a], doc.layers[b]] = [doc.layers[b], doc.layers[a]];
    refreshLayers(); changed();
  };
  box.append(el('div', { class: 'layerbtns' },
    el('button', { type: 'button', title: '新しいレイヤーを（親として）いちばん手前に追加', onclick: () => addLayer(null) }, '＋ レイヤー'),
    el('button', { type: 'button', disabled: !S, title: S ? `「${S.name}」の中に子レイヤーを追加` : 'レイヤーを選んでください', onclick: () => addLayer(S.id) }, '＋ 子レイヤー'),
    el('button', { type: 'button', disabled: !S || si >= sibs.length - 1, title: '手前へ（同じ親の中で）', onclick: () => move(1) }, '▲'),
    el('button', { type: 'button', disabled: !S || si <= 0, title: '奥へ（同じ親の中で）', onclick: () => move(-1) }, '▼'),
    el('button', { type: 'button', disabled: !S, onclick: () => renameLayer(S.id) }, '名前の変更'),
    el('button', { type: 'button', disabled: !S || isDef, title: isDef ? '初期の 5 つのレイヤーは削除できません（名前は変えられます）' : '', onclick: () => deleteLayer(S.id) }, '削除')));
  if (!S) box.append(el('div', { class: 'empty' }, '名前をクリックしてレイヤーを選ぶと、子レイヤーの追加・並べ替え・名前の変更・削除ができます'));
  if (st.hl.length) box.append(el('div', { class: 'layerbtns' }, el('button', { type: 'button', onclick: () => { st.hl = []; refreshLayers(); render(); } }, 'ハイライトを解除')));
  box.append(el('div', { class: 'empty' }, '上にあるレイヤーほど手前に描かれます（親に直接置いたものは子より手前）。描く先が「自動」なら、配線は「配線」、記号は種類ごとのレイヤー、壁は「壁」へ入ります。初期のレイヤー（子も含む）は削除できません。親を隠す・ロックすると子にも効き、子の色が「親の色」なら親の色で描きます。名前の右の数字は置いてある図形の数です'));
}
// 色の一覧のうち、まだどのレイヤーにも使っていない色
function unusedColor() {
  const used = new Set(doc.layers.map(L => (COLOR_ALIAS[(L.color || '').toLowerCase()] || (L.color || '').toLowerCase())));
  const free = PALETTE.map(([v]) => v).filter(v => !used.has(v));
  return free[0] || PALETTE[doc.layers.length % PALETTE.length][0];
}
function addLayer(parentId) {
  const P = parentId != null ? layerById(parentId) : null;
  const def = P ? `${P.name}${kidsOf(P.id).length + 1}` : `レイヤー${doc.layers.length + 1}`;
  const name = prompt(P ? `「${P.name}」の中に作る子レイヤーの名前` : '新しいレイヤーの名前', def);
  if (name == null || !name.trim()) return;
  pushUndo();
  const L = { id: 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name.trim(), visible: true, locked: false, color: unusedColor() };
  let moved = 0;
  if (P) {
    L.parent = P.id;
    if (!kidsOf(P.id).length) {   // 子のなかった親：親にあったものを全部この子へ移す
      for (const e of doc.entities) if (e.layer === P.id) { e.layer = L.id; moved++; }
      if (st.drawLayer === P.id) st.drawLayer = L.id;
    }
    const sub = subtreeIds(P.id);   // 親の子孫のいちばん後ろ（兄弟の中でいちばん手前）に入れる
    const at = Math.max(...sub.map(id => doc.layers.findIndex(x => x.id === id)));
    doc.layers.splice(at + 1, 0, L);
  } else doc.layers.push(L);
  st.layerSel = L.id;
  refreshLayers(); changed();
  if (moved) toast(`「${P.name}」にあった ${moved} 個を「${L.name}」へ移しました`);
}
function renameLayer(id) {
  const L = layerById(id);
  if (!L) return;
  const name = prompt('レイヤーの名前', L.name);
  if (name == null || !name.trim() || name.trim() === L.name) return;
  pushUndo(); L.name = name.trim();
  refreshLayers(); changed();
}
// 削除：子レイヤーごと消す。中身があれば、中身を目立たせて確認（他のレイヤーへ移設／削除／キャンセル）
function deleteLayer(id) {
  const L = layerById(id);
  if (!L || DEFAULT_LAYERS.some(D => D.id === id)) return;
  const sub = subtreeIds(id);
  const ents = doc.entities.filter(e => sub.includes(e.layer));
  const what = sub.length > 1 ? `レイヤー「${L.name}」と子レイヤー ${sub.length - 1} つ` : `レイヤー「${L.name}」`;
  const remove = moveTo => {
    pushUndo();
    if (moveTo) for (const e of ents) e.layer = moveTo;
    else doc.entities = doc.entities.filter(e => !sub.includes(e.layer));
    doc.layers = doc.layers.filter(x => !sub.includes(x.id));
    if (sub.includes(st.drawLayer)) st.drawLayer = '';
    selectMany(st.sels.filter(i => byId(i)));
    st.layerSel = null;
    refreshLayers(); changed();
  };
  if (!ents.length) { if (confirm(`${what}を削除しますか？`)) remove(null); return; }
  st.layerPreview = sub; render();
  const opts = layerOptions(sub);
  const root = layerChain(id).pop().id, keys = Object.keys(opts);   // 初めは同じ親（いちばん上の親）の中のレイヤー
  const first = keys.find(k => k !== root && underLayer(k, root)) || keys.find(k => k === root) || keys.find(k => !layerLocked(k)) || keys[0];
  const target = selectBox(opts, first, () => {});
  const close = () => { st.layerPreview = null; dlg.remove(); render(); };
  const dlg = el('div', { class: 'dlg', role: 'dialog' },
    el('div', { class: 'dlg-msg' }, `${what}に、これらが配置されています（${ents.length} 個。赤く表示しています）`),
    el('div', { class: 'inline' }, target,
      el('button', { type: 'button', class: 'primary', onclick: () => { const v = target.value; close(); remove(v); toast(`${ents.length} 個を「${layerPath(v)}」へ移しました`); } }, '他のレイヤーに移設')),
    el('div', { class: 'inline' },
      el('button', { type: 'button', class: 'danger', onclick: () => { close(); remove(null); toast(`${ents.length} 個を削除しました`); } }, '削除（中身ごと）'),
      el('button', { type: 'button', onclick: close }, 'キャンセル')));
  dlg.addEventListener('keydown', ev => { if (ev.key === 'Escape') { ev.stopPropagation(); close(); } });
  document.body.append(dlg);
  target.focus();
}
function refreshSettings() {
  $('#setTitle').value = doc.meta.title || '';
  $('#setScale').value = String(doc.scale);
  $('#setPaper').value = doc.paper.size;
  $('#setOrient').value = doc.paper.landscape ? '1' : '0';
  $('#setGrid').value = String(doc.grid);
  $('#setSnapDiv').value = String(doc.snapDiv || 2);
  $('#setCenter').value = doc.showCenter ? '1' : '0';
  $('#setCenterColor').replaceChildren(colorDrop(doc.centerColor || '#2f7fd6', v => { pushUndo(); doc.centerColor = v; changed(); }));
  $('#setDevSize').value = String(doc.devSize || 1);
  $('#setFixSize').value = String(doc.fixSize || 1);
  $('#setPrintColor').value = doc.printColor ? '1' : '0';
  $('#setCirc').value = doc.showCirc === false ? '0' : '1';
  $('#setDate').value = doc.meta.date || '';
  $('#setAuthor').value = doc.meta.author || '';
}
function bindSettings() {
  const on = (id, fn) => $(id).addEventListener('change', ev => { pushUndo(); fn(ev.target.value); changed(); });
  on('#setTitle', v => { doc.meta.title = v; });
  on('#setScale', v => { doc.scale = +v; });
  on('#setPaper', v => { doc.paper.size = v; });
  on('#setOrient', v => { doc.paper.landscape = v === '1'; });
  on('#setGrid', v => { doc.grid = +v; });
  on('#setSnapDiv', v => { doc.snapDiv = +v; });
  on('#setCenter', v => { doc.showCenter = v === '1'; });
  on('#setDevSize', v => { const old = { devSize: doc.devSize, fixSize: doc.fixSize }; doc.devSize = +v; refitSyms(doc, old); });
  on('#setFixSize', v => { const old = { devSize: doc.devSize, fixSize: doc.fixSize }; doc.fixSize = +v; refitSyms(doc, old); });
  on('#setPrintColor', v => { doc.printColor = v === '1'; });
  on('#setCirc', v => { doc.showCirc = v === '1'; });
  on('#setDate', v => { doc.meta.date = v; });
  on('#setAuthor', v => { doc.meta.author = v; });
}
function afterDocLoad(doFit) {
  selectMany(st.sels.filter(id => byId(id)));
  if (st.place.lockId != null && !byId(st.place.lockId)) st.place.lockId = null;
  refreshSettings(); refreshLayers(); refreshProps(); scheduleAutosave();
  if (doFit) fit(); else render();
}

function symIcon(kind) {
  const d = SYM[kind], s = 40, r = window.devicePixelRatio || 1;
  const c = el('canvas', { width: s * r, height: s * r, style: `width:${s}px;height:${s}px` });
  const x = c.getContext('2d');
  x.scale(r, r); x.translate(s / 2, s / 2);
  x.lineCap = 'round';
  if (d.unit === 'paper') {
    const k = 5;
    x.scale(k, k);
    window.drawSymbolShape(x, { kind, w: d.w }, { fg: '#222', bg: '#fff', Lw: w => Math.max(w, 1 / k), P: 1 });
    if (d.label && d.labelPos && d.labelPos.y === 0) {
      x.fillStyle = '#222'; x.textAlign = 'center'; x.textBaseline = 'middle';
      fillTextSafe(x, d.label, 0, 0, d.labelSize);
    }
  } else if (d.through) {   // 壁を貫く記号（自然給気口）
    const P = 3.2;
    x.strokeStyle = '#222'; x.lineWidth = 1;
    x.beginPath(); x.moveTo(-18, -4); x.lineTo(18, -4); x.moveTo(-18, 2); x.lineTo(18, 2); x.stroke();
    x.translate(0, -1);
    window.drawSymbolShape(x, { kind, d1: 3, d2: 3 }, { fg: '#222', bg: '#fff', Lw: w => Math.max(w * P, 1), P });
  } else if (d.cat === 'elec') {   // 実寸の電気記号（ベースライト・エアコン）
    const k = 30 / d.w, P = 3.2 / k;
    if (kind === 'aircon') x.translate(0, -4);
    x.scale(k, k);
    window.drawSymbolShape(x, { kind, w: d.w }, { fg: '#222', bg: '#fff', Lw: w => Math.max(w * P, 1 / k), P });
  } else if (d.column) {
    const k = 0.15;
    x.scale(k, k);
    x.strokeStyle = '#222'; x.lineWidth = 1 / k;
    x.beginPath(); x.moveTo(-120, -45); x.lineTo(120, -45); x.moveTo(-120, 45); x.lineTo(120, 45); x.stroke();
    window.drawSymbolShape(x, { kind, w: 90, d1: 45, d2: 45 }, { fg: '#222', bg: '#fff', Lw: w => Math.max(w * 5, 1 / k), P: 5 });
  } else {
    const k = 30 / d.w, t = 0.1 * d.w;
    if (kind === 'door') x.translate(0, -12);
    if (d.travel) x.translate(-9, 0);
    x.scale(k, k);
    x.strokeStyle = '#222'; x.lineWidth = 1 / k;
    x.beginPath();
    x.moveTo(-d.w * 0.65, -t); x.lineTo(d.w * 0.65, -t); x.moveTo(-d.w * 0.65, t); x.lineTo(d.w * 0.65, t);
    x.stroke();
    window.drawSymbolShape(x, { kind, w: d.w, d1: t, d2: t }, { fg: '#222', bg: '#fff', Lw: w => Math.max(w * 20, 1 / k), P: 20, pad: 1 / k });
  }
  return c;
}
function buildPalette() {
  const pal = $('#palette');
  pal.textContent = '';
  const saved = (() => { try { return JSON.parse(localStorage.getItem('mycad.palette.open') || '{}'); } catch { return {}; } })();
  const groups = {};
  for (const [kind, d] of Object.entries(SYM)) {
    if (d.hidden) continue;
    const gname = d.group || (d.cat === 'arch' ? '建物' : '電気');
    if (!groups[gname]) {
      const open = !!saved[gname];
      const grid = el('div', { class: 'pal', 'data-group': gname });
      if (!open) grid.style.display = 'none';
      const hdr = el('button', { type: 'button', class: 'pal-hdr', 'aria-expanded': String(open), 'data-group': gname,
        onclick() { const g = pal.querySelector(`.pal[data-group="${gname}"]`); const show = g.style.display === 'none'; g.style.display = show ? '' : 'none'; this.setAttribute('aria-expanded', String(show)); savePaletteState(); updateToolUI(); } },
        el('span', { class: 'pal-arrow' }), gname);
      pal.append(hdr, grid);
      groups[gname] = grid;
    }
    groups[gname].append(el('button', { type: 'button', title: d.name, 'data-kind': kind, onclick: () => setTool('sym', kind) }, symIcon(kind), el('span', {}, d.name)));
  }
}
function savePaletteState() {
  const o = {};
  document.querySelectorAll('#palette .pal-hdr').forEach(b => { if (b.getAttribute('aria-expanded') === 'true') o[b.dataset.group] = 1; });
  try { localStorage.setItem('mycad.palette.open', JSON.stringify(o)); } catch {}
}

/* ---------- 保存・読み込み・印刷 ---------- */
let autosaveTimer = 0;
function scheduleAutosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    try { localStorage.setItem('mycad.autosave', JSON.stringify(doc)); } catch (e) { /* 保存できない環境 */ }
  }, 400);
}
function fileName() { return (doc.meta.title || '図面').replace(/[\\/:*?"<>|]/g, '_') + '.mycad.json'; }
async function save(saveAs) {
  const data = JSON.stringify(doc);
  if (window.showSaveFilePicker) {
    try {
      if (!fileHandle || saveAs) {
        fileHandle = await window.showSaveFilePicker({ suggestedName: fileName(),
          types: [{ description: 'MyCAD 図面', accept: { 'application/json': ['.json'] } }] });
      }
      const w = await fileHandle.createWritable();
      await w.write(data); await w.close();
      toast(`保存しました: ${fileHandle.name}`);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      console.warn(err);
    }
  }
  const a = el('a', { href: URL.createObjectURL(new Blob([data], { type: 'application/json' })), download: fileName() });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('ダウンロードしました');
}
async function openFile() {
  if (window.showOpenFilePicker) {
    try {
      const [h] = await window.showOpenFilePicker({ types: [{ description: 'MyCAD 図面', accept: { 'application/json': ['.json'] } }] });
      const f = await h.getFile();
      if (loadText(await f.text())) fileHandle = h;
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  $('#fileInput').click();
}
$('#fileInput').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (f) { loadText(await f.text()); fileHandle = null; }
  ev.target.value = '';
});
function loadText(t) {
  try {
    const d = JSON.parse(t);
    if (!d || d.app !== 'MyCAD') throw new Error('MyCAD の図面ファイルではありません');
    pushUndo();
    doc = normalize(d);
    selectOnly(null);
    afterDocLoad(true);
    toast('読み込みました');
    return true;
  } catch (e) {
    alert('読み込めませんでした: ' + e.message);
    return false;
  }
}
function newDrawing() {
  if (doc.entities.length && !confirm('今の図面を閉じて新しい図面を作りますか？\n（保存していない変更は「元に戻す」で戻せます）')) return;
  pushUndo();
  doc = newDoc(); fileHandle = null; selectOnly(null);
  afterDocLoad(true);
}
function renderPaper(dpi) {
  const [pw, ph] = paperSize(), S = doc.scale;
  const W = Math.round(pw / 25.4 * dpi), H = Math.round(ph / 25.4 * dpi);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  const f = dpi / 25.4 / S;
  x.setTransform(f, 0, 0, f, -doc.paper.x * f, -doc.paper.y * f);
  x.save();
  x.beginPath(); x.rect(doc.paper.x, doc.paper.y, pw * S, ph * S); x.clip();
  drawDoc(x, makeEnv(f, false));
  x.restore();
  return c;
}
function printDoc() {
  const [pw, ph] = paperSize();
  const url = renderPaper(200).toDataURL('image/png');
  const ifr = el('iframe', { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0' });
  document.body.append(ifr);
  const d = ifr.contentDocument;
  d.open();
  d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(doc.meta.title || '図面')}</title>
<style>@page{size:${doc.paper.size} ${doc.paper.landscape ? 'landscape' : 'portrait'};margin:0}
html,body{margin:0;padding:0}img{display:block;width:${pw}mm;height:${ph - 0.5}mm}</style></head>
<body><img src="${url}"></body></html>`);
  d.close();
  const img = d.querySelector('img');
  const go = () => { ifr.contentWindow.focus(); ifr.contentWindow.print(); setTimeout(() => ifr.remove(), 3000); };
  if (img.complete) go(); else img.onload = go;
}

/* ---------- 起動 ---------- */
function init() {
  document.querySelectorAll('#side [data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
  const acts = { new: newDrawing, open: openFile, save: () => save(false), saveas: () => save(true),
    print: printDoc, undo, redo, fit };
  document.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => acts[b.dataset.act]()));
  $('#osnapBtn').addEventListener('click', () => toggle('osnap'));
  $('#gsnapBtn').addEventListener('click', () => toggle('gsnap'));
  $('#orthoBtn').addEventListener('click', () => toggle('ortho'));
  buildPalette();
  bindSettings();
  try {
    const saved = localStorage.getItem('mycad.autosave');
    if (saved) { const d = JSON.parse(saved); if (d && d.app === 'MyCAD') doc = normalize(d); }
  } catch (e) { /* 復元できなければ新規 */ }
  new ResizeObserver(resize).observe(wrap);
  resize();
  afterDocLoad(true);
  updateToolUI(); updateStatus();
}

// 動作確認・拡張用
window.MyCAD = {
  get doc() { return doc; }, set doc(d) { doc = normalize(d); afterDocLoad(true); },
  view, st, render: renderNow, renderPaper, fit, setTool, labelSpots, circSpot, refreshLayers, refreshProps, selectMany,
};
init();
})();
