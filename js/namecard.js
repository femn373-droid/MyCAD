/* スイッチ用ネームカード（namecard.html）
 * パナソニックのネームカード印刷ツール「フリー各1枚（無地_文字）」B5 の代わり。
 * - シートは拾い表の物件ごと（id = 物件id）と、物件なしの白紙シート。保存は js/namecard-store.js
 * - 拾い表の「ネームカードに反映」で、その時点のスイッチ名を写す（常時連動はしない）
 * - カードをクリックすると直接書き換え（拾い表には戻さない）。2文字は「縁　側」のように全角スペースを入れる
 * - 「取付場所を入れる」がオンのときは、カードのすぐ上の隙間に取付場所（拾い表の 場所＋位置）を書く。
 *   配置は取付場所あり（D.layoutP、初期 4列×14段）となし（D.layout、初期 5列×15段）で別々に持つ
 * - 用紙は B5 縦の実寸（mm）。画面・印刷は HTML、PDF は canvas に描いて jsPDF で保存
 */
{
const NC = window.MyCADNameCard;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const PICKUP_KEY = 'mycad.pickup.v1';
const FONT = '"BIZ UDPGothic","Hiragino Sans","Yu Gothic",sans-serif';
const PAD = 1.2;   // カードの左右の余白 mm（文字はこの内側に収める）
const PLACE_INK = '#000000';   // 取付場所の文字色（カードの外＝白い紙に書くので、カードの文字色によらず黒）
const LY = () => D.place ? D.layoutP : D.layout;   // いま使う配置
const colorOf = (list, id) => (list.find(x => x[0] === id) || list[0])[2];

let D = NC.load(), cur = '', undo = [], view = null; // view: いま表示中のシート（未保存の空シートもある）

/* ---------- 拾い表の物件 ---------- */
function pickupProjects() {
  try { const d = JSON.parse(localStorage.getItem(PICKUP_KEY) || 'null'); return d && Array.isArray(d.projects) ? d.projects : []; }
  catch (e) { return []; }
}
const projOf = id => pickupProjects().find(p => p.id === id) || null;

/* ---------- シート ---------- */
function blankSheet(id, pj, label) { return { id, pj, label, cards: [], places: [], edited: false, fg: 'black', bg: 'white', pages: 1, updated: 0 }; }
function sheetFor(id) {
  if (D.sheets[id]) return D.sheets[id];
  const p = projOf(id);
  return p ? blankSheet(id, id, NC.pjLabel(p)) : null;
}
function persist(sh) {
  if (sh) { sh.updated = Date.now(); D.sheets[sh.id] = sh; }
  D.last = cur;
  try { NC.save(D); setSt('この端末に保存済み'); }
  catch (e) { setSt(e && e.name === 'QuotaExceededError' ? '容量がいっぱいで保存できません' : '保存できません（このブラウザでは保存が使えません）'); }
}
function snap() { if (view) { undo.push({ id: view.id, s: JSON.stringify(view), had: !!D.sheets[view.id] }); if (undo.length > 40) undo.shift(); } }
function doUndo() {
  const u = undo.pop(); if (!u) { toast('これ以上戻せません'); return; }
  if (u.had) D.sheets[u.id] = JSON.parse(u.s); else delete D.sheets[u.id];
  cur = u.id; persist(null); renderAll(); toast('元に戻しました');
}
const perPage = () => Math.max(1, Math.round(LY().cols) * Math.round(LY().rows));
function pageCount(sh) {
  const used = D.place ? Math.max(sh.cards.length, sh.places.length) : sh.cards.length;
  return Math.max(1, sh.pages || 1, Math.ceil(used / perPage()));
}
const filled = sh => sh.cards.filter(v => v.trim()).length;

/* ---------- 文字の大きさ（カードに収まるよう自動縮小。画面・印刷・PDF で同じ計算） ---------- */
const mctx = document.createElement('canvas').getContext('2d');
function fitSize(text) {
  const L = LY(), max = Math.min(L.font, L.h * 0.8);
  if (!text) return max;
  mctx.font = `${L.bold ? 700 : 400} 100px ${FONT}`;
  const wmm = mctx.measureText(text).width / 100 * max;  // 最大の大きさで書いたときの幅 mm
  const room = Math.max(1, L.w - PAD * 2);
  return wmm > room ? Math.max(0.8, max * room / wmm) : max;
}

/* 取付場所の枠（カードのすぐ上の隙間。横はピッチいっぱい、左右 1mm ずつ空ける）と文字の大きさ */
function placeBox(b) {
  const L = LY(), gap = Math.max(0, L.py - L.h), w = Math.max(L.w, L.px - 2);
  return { x: b.x + b.w / 2 - w / 2, y: b.y - gap, w, h: gap };
}
function fitPlace(text, box) {
  const L = LY(), max = Math.max(0.5, Math.min(L.font2, box.h * 0.8));
  if (!text) return max;
  mctx.font = `400 100px ${FONT}`;
  const wmm = mctx.measureText(text).width / 100 * max;
  const room = Math.max(1, box.w - 0.6);
  return wmm > room ? Math.max(0.8, max * room / wmm) : max;
}

/* ---------- 描画 ---------- */
function setSt(t) { $('#st').textContent = t; }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2600); }
function ask(msg, ok, input) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'dlg';
    d.innerHTML = `<div role="dialog"><p></p>${input !== undefined ? '<input type="text">' : ''}<div class="btns"><button data-r="0">やめる</button><button class="pri" data-r="1">${esc(ok)}</button></div></div>`;
    d.querySelector('p').textContent = msg;
    const inp = d.querySelector('input'); if (inp) inp.value = input;
    const done = r => { d.remove(); res(input !== undefined ? (r ? inp.value : null) : r); };
    d.onclick = e => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); };
    d.onkeydown = e => { if (e.key === 'Escape') done(false); if (e.key === 'Enter' && inp) done(true); };
    document.body.append(d); (inp || d.querySelector('.pri')).focus(); if (inp) inp.select();
  });
}

function renderAll() { renderSel(); renderSide(); renderSheet(); }

function renderSel() {
  const ps = pickupProjects(), ids = new Set(ps.map(p => p.id));
  const sheets = Object.values(D.sheets);
  const lab = (id, t) => `<option value="${esc(id)}"${id === cur ? ' selected' : ''}>${esc(t)}</option>`;
  const g1 = ps.map(p => { const s = D.sheets[p.id]; return lab(p.id, NC.pjLabel(p) + (s ? `（${filled(s)}枚）` : '')); }).join('');
  const g2 = sheets.filter(s => !s.pj).sort((a, b) => b.updated - a.updated).map(s => lab(s.id, (s.label || '白紙シート') + `（${filled(s)}枚）`)).join('');
  const g3 = sheets.filter(s => s.pj && !ids.has(s.pj)).sort((a, b) => b.updated - a.updated).map(s => lab(s.id, (s.label || '物件') + `（${filled(s)}枚）`)).join('');
  $('#shSel').innerHTML = (g1 ? `<optgroup label="拾い表の物件">${g1}</optgroup>` : '') + (g2 ? `<optgroup label="白紙シート">${g2}</optgroup>` : '') + (g3 ? `<optgroup label="拾い表にない物件（削除済み・別の端末など）">${g3}</optgroup>` : '');
}

function numFld(k, label, unit, step = 0.1, min = 0) {
  return `<label class="fld">${label}<span><input type="number" inputmode="decimal" step="${step}" min="${min}" data-l="${k}" value="${esc(LY()[k])}"><span class="unit">${unit}</span></span></label>`;
}
function renderSide() {
  const sh = view, L = LY();
  const p = sh && sh.pj ? projOf(sh.pj) : null;
  const sw = (list, key, val) => `<div class="sw" role="radiogroup">${list.map(([id, n, c]) => `<label><input type="radio" name="${key}" value="${id}"${id === val ? ' checked' : ''}><i style="background:${c}"></i>${n}</label>`).join('')}</div>`;
  $('#side').innerHTML = !sh ? '' : `
  <section><h2>シート</h2>
    ${sh.pj ? `<p class="note">${p ? '拾い表の物件のシートです。' : 'この物件は拾い表に見つかりません（削除された・別の端末で作った など）。'}${sh.edited ? '<br>カード画面で手直しがあります。' : ''}</p>
      ${p ? '<div class="row"><button data-a="reflect" title="拾い表のスイッチ名と取付場所（場所・位置）をいまの内容で写し直す">拾い表から反映</button></div>' : ''}`
    : `<label class="fld">シート名<span><input type="text" data-a="label" value="${esc(sh.label)}"></span></label>`}
    <div class="row"><button data-a="addpage">用紙を1枚足す</button><button data-a="clear" class="ghost">カードを全部空にする</button>${!sh.pj || !p ? '<button data-a="delsheet" class="ghost">シートを削除</button>' : ''}</div>
  </section>
  <section><h2>色（シート全体）</h2>
    <div class="fld">文字色${sw(NC.FG, 'fg', sh.fg)}</div>
    <div class="fld">背景色${sw(NC.BG, 'bg', sh.bg)}</div>
    <div class="row"><span class="sample" style="background:${colorOf(NC.BG, sh.bg)};color:${colorOf(NC.FG, sh.fg)};font-weight:${L.bold ? 700 : 400}">玄　関</span></div>
  </section>
  <section><h2>取付場所</h2>
    <label class="chk"><input type="checkbox" data-l="place"${D.place ? ' checked' : ''}>取付場所を入れる</label>
    ${D.place ? `<div class="grid2">${numFld('font2', '文字の大きさ（最大）', 'mm', 0.1, 0.5)}</div>
    <p class="note">カードのすぐ上の隙間に「LDK　入口横」のように書きます。拾い表のスイッチの「場所」と「位置」を、反映のときにカードの名前と一緒に写します。用紙の取付場所をクリックすると直接書き換えられます。長いときは自動で小さくなります。</p>`
    : '<p class="note">オンにすると、列と段を1つずつ減らしてカードの間を広げ（初期 4列×14段）、カードの上に取付場所を書きます。</p>'}
  </section>
  <section><h2>寸法（${D.place ? '取付場所あり' : '取付場所なし'}・全シート共通・mm）</h2>
    <div class="grid2">
      ${numFld('w', 'カードの幅', 'mm')}${numFld('h', 'カードの高さ', 'mm')}
      ${numFld('px', 'ピッチ 横', 'mm')}${numFld('py', 'ピッチ 縦', 'mm')}
      ${numFld('ml', '余白 左', 'mm')}${numFld('mt', '余白 上', 'mm')}
      ${numFld('cols', '列', '列', 1, 1)}${numFld('rows', '段', '段', 1, 1)}
    </div>
    <p class="note">ピッチはカードの左端から次のカードの左端まで（上端から次の上端まで）。用紙は B5 縦 ${NC.PAPER.w}×${NC.PAPER.h}mm、1枚 ${perPage()} カード。</p>
    <div class="warn" id="lwarn">${layoutWarn()}</div>
    <div class="row"><button data-a="center" title="いまの列・段・ピッチのまま、用紙の中央に来る余白にする">用紙の中央に寄せる</button><button data-a="resetl" class="ghost">初期値に戻す</button></div>
  </section>
  <section><h2>文字</h2>
    <div class="grid2">${numFld('font', '大きさ（最大）', 'mm', 0.1, 0.5)}</div>
    <label class="chk"><input type="checkbox" data-l="bold"${L.bold ? ' checked' : ''}>太字</label>
    <p class="note">文字はカードの中央。長い名前はカードに収まるよう自動で小さくなります。</p>
  </section>`;
}
function layoutWarn() {
  const L = LY(), W = NC.PAPER.w, H = NC.PAPER.h, out = [];
  const r = L.ml + (L.cols - 1) * L.px + L.w, b = L.mt + (L.rows - 1) * L.py + L.h;
  if (r > W + 0.01) out.push(`右端が用紙から ${(r - W).toFixed(1)}mm はみ出します`);
  if (b > H + 0.01) out.push(`下端が用紙から ${(b - H).toFixed(1)}mm はみ出します`);
  if (L.w > L.px + 0.01 || L.h > L.py + 0.01) out.push('カードがとなりと重なります（幅・高さがピッチより大きい）');
  else if (D.place && L.py - L.h < 2) out.push('カードの上の隙間が狭く、取付場所がほとんど書けません（ピッチ 縦を広げてください）');
  if (D.place && L.mt < L.py - L.h - 0.01) out.push(`最上段の取付場所が用紙の上から ${(L.py - L.h - L.mt).toFixed(1)}mm はみ出します`);
  return out.map(esc).join('<br>');
}

function cardBox(i) {
  const L = LY(), k = i % perPage(), c = k % L.cols, r = Math.floor(k / L.cols);
  return { x: L.ml + c * L.px, y: L.mt + r * L.py, w: L.w, h: L.h };
}
function pagesHTML(sh, editable) {
  const L = LY(), n = pageCount(sh), pp = perPage(), fg = colorOf(NC.FG, sh.fg), bg = colorOf(NC.BG, sh.bg), out = [];
  for (let g = 0; g < n; g++) {
    let cards = '';
    for (let k = 0; k < pp; k++) {
      const i = g * pp + k, t = sh.cards[i] || '', b = cardBox(i);
      cards += `<div class="cd${t ? '' : ' empty'}" data-i="${i}" style="left:${b.x}mm;top:${b.y}mm;width:${b.w}mm;height:${b.h}mm;background:${bg};color:${fg};font-size:${fitSize(t).toFixed(2)}mm;font-weight:${L.bold ? 700 : 400}">${esc(t)}</div>`;
      if (D.place) {
        const q = sh.places[i] || '', pb = placeBox(b);
        if (q || editable) cards += `<div class="pl${q ? '' : ' empty'}" data-p="${i}" style="left:${pb.x}mm;top:${pb.y}mm;width:${pb.w}mm;height:${pb.h}mm;color:${PLACE_INK};font-size:${fitPlace(q, pb).toFixed(2)}mm">${esc(q)}</div>`;
      }
    }
    out.push(`<div class="ncpg" style="width:${NC.PAPER.w}mm;height:${NC.PAPER.h}mm">${cards}</div>` + (editable ? `<div class="pgno">${g + 1} / ${n} 枚目</div>` : ''));
  }
  return out.join('');
}
function renderSheet() {
  const sh = view;
  if (!sh) { $('#pvin').innerHTML = '<p class="note" style="padding:20px">物件がありません。「白紙シートを作る」から始めてください。</p>'; $('#pvNote').textContent = ''; $('#info').textContent = ''; return; }
  $('#pvin').innerHTML = pagesHTML(sh, true);
  const n = pageCount(sh);
  $('#pvNote').textContent = `B5 縦 ${n} 枚・カード ${filled(sh)} 枚（空白を含めて ${Math.max(sh.cards.length, 0)} 枚）。${D.place ? 'カードや取付場所' : 'カード'}をクリックすると書き換えられます。Tab で次へ。`;
  $('#info').textContent = sh.pj ? (sh.cards.length ? '' : 'まだカードがありません。拾い表のスイッチ欄の「ネームカードに反映」か、左の「拾い表から反映」で写せます。カードを直接クリックして書くこともできます。') : '';
  fitPv();
}
function fitPv() {
  const pv = $('#pv'), inn = $('#pvin'); if (!pv || !inn) return;
  const pw = NC.PAPER.w * 96 / 25.4;   // 用紙の幅 px（zoom 1）
  inn.style.zoom = Math.max(0.4, Math.min(1.6, (pv.clientWidth - 32) / pw));
}
new ResizeObserver(fitPv).observe(document.body);

/* ---------- カードの直接書き換え ---------- */
let editing = null;
function openEdit(i, kind = 'cards') {
  if (editing) commitEdit(true);
  const el = document.querySelector(kind === 'places' ? `#pvin .pl[data-p="${i}"]` : `#pvin .cd[data-i="${i}"]`);
  if (!el) return;
  const inp = document.createElement('input');
  inp.type = 'text'; inp.value = view[kind][i] || ''; inp.setAttribute('aria-label', `${kind === 'places' ? '取付場所' : 'カード'} ${i + 1}`);
  el.append(inp); editing = { i, inp, el, kind };
  inp.focus(); inp.select();
  inp.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); commitEdit(true); }
    else if (e.key === 'Escape') { e.preventDefault(); commitEdit(false); }
    else if (e.key === 'Tab') { e.preventDefault(); const j = i + (e.shiftKey ? -1 : 1); commitEdit(true); if (j >= 0) { if (j >= pageCount(view) * perPage()) { view.pages = pageCount(view) + 1; renderSheet(); } openEdit(j, kind); } }
  });
  inp.addEventListener('blur', () => { if (editing && editing.inp === inp) commitEdit(true); });
}
function commitEdit(keep) {
  const e = editing; if (!e) return; editing = null;
  const pl = e.kind === 'places', arr = view[e.kind];
  const v = pl ? e.inp.value.trim() : NC.space2(e.inp.value), old = arr[e.i] || '';
  e.inp.remove();
  if (!keep || v === old) return;
  snap();
  while (arr.length <= e.i) arr.push('');
  arr[e.i] = v;
  while (arr.length && !arr[arr.length - 1]) arr.pop();  // 末尾の空白は持たない
  view.edited = true;
  persist(view);
  e.el.textContent = v; e.el.classList.toggle('empty', !v);
  e.el.style.fontSize = (pl ? fitPlace(v, placeBox(cardBox(e.i))) : fitSize(v)).toFixed(2) + 'mm';
  renderSel(); $('#pvNote').textContent = `B5 縦 ${pageCount(view)} 枚・カード ${filled(view)} 枚。${D.place ? 'カードや取付場所' : 'カード'}をクリックすると書き換えられます。Tab で次へ。`;
}
$('#pvin').addEventListener('click', e => {
  if (e.target.tagName === 'INPUT') return;
  const c = e.target.closest('.cd'), q = e.target.closest('.pl');
  if (c) openEdit(+c.dataset.i); else if (q) openEdit(+q.dataset.p, 'places');
});

/* ---------- 左の設定 ---------- */
$('#side').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.l) {
    const k = t.dataset.l;
    if (k === 'place') { if (editing) commitEdit(true); D.place = t.checked; persist(null); renderSide(); renderSheet(); return; }
    if (k === 'bold') LY().bold = t.checked;
    else { const v = parseFloat(t.value); if (!Number.isFinite(v) || v < 0) return; LY()[k] = (k === 'cols' || k === 'rows') ? Math.max(1, Math.round(v)) : v; }
    persist(null); $('#lwarn').innerHTML = layoutWarn(); renderSheet();
    if (k === 'bold') renderSide();
  } else if (t.dataset.a === 'label') { view.label = t.value; persist(view); renderSel(); }
  else if (t.name === 'fg' || t.name === 'bg') { snap(); view[t.name] = t.value; persist(view); renderSide(); renderSheet(); }
});
$('#side').addEventListener('change', e => { if (e.target.dataset.l && e.target.dataset.l !== 'bold' && e.target.dataset.l !== 'place') renderSide(); });
$('#side').addEventListener('click', async e => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const a = b.dataset.a, L = LY();
  if (a === 'center') {
    L.ml = Math.round((NC.PAPER.w - ((L.cols - 1) * L.px + L.w)) / 2 * 10) / 10;
    const gap = D.place ? Math.max(0, L.py - L.h) : 0;   // 取付場所ありは最上段の上の隙間も含めて中央に
    L.mt = Math.round(((NC.PAPER.h - (gap + (L.rows - 1) * L.py + L.h)) / 2 + gap) * 10) / 10;
    persist(null); renderSide(); renderSheet();
  } else if (a === 'resetl') {
    if (!await ask(D.place ? '取付場所ありの寸法と文字の設定を初期値（カード 26×11mm、4列×14段、ピッチ 40×18mm）に戻します。' : '寸法と文字の設定を初期値（カード 26×11mm、5列×15段、ピッチ 30×17mm）に戻します。', '戻す')) return;
    if (D.place) D.layoutP = { ...NC.LAYOUT_P_DEF, lv: D.layoutP.lv }; else D.layout = { ...NC.LAYOUT_DEF, lv: D.layout.lv };
    persist(null); renderSide(); renderSheet();
  } else if (a === 'addpage') { snap(); view.pages = pageCount(view) + 1; persist(view); renderSheet(); }
  else if (a === 'clear') {
    if (!await ask('このシートのカードの文字（取付場所も）を全部消します（元に戻す で戻せます）。', '空にする')) return;
    snap(); view.cards = []; view.places = []; view.pages = 1; view.edited = true; persist(view); renderAll();
  } else if (a === 'delsheet') {
    if (!await ask(`シート「${view.label || '白紙シート'}」を削除します。`, '削除する')) return;
    snap(); delete D.sheets[view.id]; cur = ''; pick(); persist(null); renderAll(); toast('削除しました（元に戻す で復元）');
  } else if (a === 'reflect') {
    const p = projOf(view.pj); if (!p) return;
    const n = NC.cardsFromProject(p).length;
    if (!n) { toast('拾い表のこの物件にはスイッチがありません'); return; }
    if (view.edited && filled(view) && !await ask(`このシートには手直しがあります。拾い表の内容（${n} 枚）でカードを置き換えますか？`, '置き換える')) return;
    snap(); NC.reflect(D, p); persist(null); view = D.sheets[p.id]; renderAll(); toast(`拾い表から ${n} 枚反映しました`);
  }
});

/* ---------- シートの選択・白紙 ---------- */
function pick(id) {
  const ps = pickupProjects();
  const want = id || cur || D.last;
  if (want && sheetFor(want)) cur = want;
  else cur = ps[0] ? ps[0].id : (Object.keys(D.sheets)[0] || '');
  view = cur ? sheetFor(cur) : null;
  if (view && view.pj) { const p = projOf(view.pj); if (p) view.label = NC.pjLabel(p); }
}
$('#shSel').addEventListener('change', e => { if (editing) commitEdit(true); pick(e.target.value); D.last = cur; try { NC.save(D); } catch (er) {} renderAll(); });
$('#bFree').onclick = async () => {
  const n = Object.values(D.sheets).filter(s => !s.pj).length + 1;
  const name = await ask('白紙シートの名前', '作る', `白紙シート${n}`);
  if (name === null) return;
  const id = 'free-' + uid();
  D.sheets[id] = blankSheet(id, '', name.trim() || `白紙シート${n}`);
  cur = id; view = D.sheets[id]; persist(view); renderAll();
};
$('#bUndo').onclick = doUndo;
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.target.matches('input')) { e.preventDefault(); doUndo(); } });
/* 拾い表を別のタブで開いて「反映」したときに読み直す */
window.addEventListener('storage', e => {
  if (e.key !== NC.KEY && e.key !== PICKUP_KEY) return;
  if (editing) return;
  D = NC.load(); pick(cur); renderAll(); if (e.key === NC.KEY) toast('ほかのタブでの変更を読み込みました');
});

/* ---------- 印刷・PDF ---------- */
const fname = sh => `ネームカード_${sh.label || '白紙'}_${today()}.pdf`.replace(/[\\/:*?"<>|]/g, '_');
async function fontsReady() {
  if (!document.fonts) return;
  try { await Promise.all([document.fonts.load(`400 20px "BIZ UDPGothic"`, '玄関'), document.fonts.load(`700 20px "BIZ UDPGothic"`, '玄関')]); await document.fonts.ready; } catch (e) {}
}
$('#bPrint').onclick = async () => {
  if (editing) commitEdit(true);
  if (!view) return;
  await fontsReady();
  $('#print').innerHTML = pagesHTML(view, false);
  window.print();
};
window.addEventListener('afterprint', () => { $('#print').innerHTML = ''; });

const libs = {};
function lib(url) { return libs[url] = libs[url] || new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.onload = res; s.onerror = () => { delete libs[url]; rej(new Error('load')); }; document.head.append(s); }); }
/* 普通のブラウザダウンロード（拾い表と同じ） */
function save(name, blob) {
  try { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 10000); toast('保存しました'); }
  catch (e) { toast('保存できませんでした'); }
}
const PXMM = 12;   // PDF の画像の細かさ: 1mm = 12px（約 305dpi）
function drawPage(sh, g) {
  const L = LY(), W = NC.PAPER.w, H = NC.PAPER.h, cv = document.createElement('canvas');
  cv.width = Math.round(W * PXMM); cv.height = Math.round(H * PXMM);
  const c = cv.getContext('2d'), pp = perPage(), fg = colorOf(NC.FG, sh.fg), bg = colorOf(NC.BG, sh.bg);
  c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  for (let k = 0; k < pp; k++) {
    const i = g * pp + k, t = sh.cards[i] || '', b = cardBox(i);
    const q = D.place ? sh.places[i] || '' : '';
    if (q) {
      const pb = placeBox(b);
      c.save(); c.fillStyle = PLACE_INK; c.font = `400 ${fitPlace(q, pb) * PXMM}px ${FONT}`;
      const m = c.measureText(q), asc = m.actualBoundingBoxAscent || 0, dsc = m.actualBoundingBoxDescent || 0;
      c.fillText(q, (pb.x + pb.w / 2) * PXMM, (pb.y + pb.h / 2) * PXMM + (asc - dsc) / 2); c.restore();
    }
    const x = b.x * PXMM, y = b.y * PXMM, w = b.w * PXMM, h = b.h * PXMM;
    c.fillStyle = bg; c.fillRect(x, y, w, h);
    const lw = 0.15 * PXMM; c.lineWidth = lw; c.strokeStyle = '#8c8c8c'; c.strokeRect(x + lw / 2, y + lw / 2, w - lw, h - lw);  // カット用の枠（カードの内側 0.15mm）
    if (!t) continue;
    c.fillStyle = fg; c.font = `${L.bold ? 700 : 400} ${fitSize(t) * PXMM}px ${FONT}`;
    const m = c.measureText(t);
    const asc = m.actualBoundingBoxAscent || 0, dsc = m.actualBoundingBoxDescent || 0;
    c.fillText(t, x + w / 2, y + h / 2 + (asc - dsc) / 2);
  }
  return cv;
}
$('#bPdf').onclick = async () => {
  if (editing) commitEdit(true);
  const sh = view; if (!sh) return;
  const btn = $('#bPdf'), t = btn.textContent; btn.disabled = true; btn.textContent = 'PDFを作成中…';
  try {
    await lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    await fontsReady();
    const n = pageCount(sh), pdf = new window.jspdf.jsPDF({ unit: 'mm', format: [NC.PAPER.w, NC.PAPER.h], orientation: 'portrait' });
    for (let g = 0; g < n; g++) {
      btn.textContent = `PDFを作成中… ${g + 1}/${n}`;
      if (g) pdf.addPage([NC.PAPER.w, NC.PAPER.h], 'portrait');
      pdf.addImage(drawPage(sh, g).toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, NC.PAPER.w, NC.PAPER.h);
      await new Promise(r => setTimeout(r));
    }
    save(fname(sh), pdf.output('blob'));
  } catch (e) { toast('PDFを作れませんでした。通信状況を確認してください'); }
  btn.disabled = false; btn.textContent = t;
};

/* ---------- 起動 ---------- */
function boot() {
  const q = new URLSearchParams(location.search).get('pj');
  pick(q || '');
  renderAll(); setSt('この端末に保存されます');
  if (document.fonts) fontsReady().then(() => { if (!editing) renderSheet(); });
}
window.addEventListener('pagehide', () => { if (editing) commitEdit(true); });
window.MyCADNameCardPage = { get D() { return D; }, get view() { return view; }, fitSize, fitPlace, placeBox, drawPage, renderAll };
boot();
}
