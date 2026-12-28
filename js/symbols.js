'use strict';
/*
 * 図記号の定義
 *   unit: 'paper' … 用紙上の寸法(mm)で描く。縮尺に関係なく同じ大きさで印刷される（電気記号）
 *         'world' … 実寸(mm)で描く（建具など。w = 開口幅）
 *   wall: true    … 壁線に近づけると壁の向きに合わせて回転・吸着する
 *   wallOff       … 壁に吸着したとき、壁から部屋側へずらす量（用紙mm）
 *   wallMark      … 「壁付き」の印（背面の塗り）を付けられる記号の半径
 *   faceMount     … 実寸記号を壁の仕上げ面（部屋側）に付ける
 * 記号のローカル座標： -y 側が壁、+y 側が部屋側
 */
window.SYMBOLS = {
  // 配線器具
  outlet:  { name: 'コンセント', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4, wallMark: 2,
             label: '2', labels: ['1', '2', '3', '4', 'E', 'ET', '2ET', 'EET', '1EET', '2EET', 'AC用', 'WP', 'WPE', 'WPET', 'WP2EET', 'WP3EET', 'EL', 'LK', 'T', 'H', 'EV'],
             labelPos: { x: 0, y: 3.8 }, labelSize: 2 },
  outlet200: { name: '200Vコンセント', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4, wallMark: 2,
             label: '', labels: ['IH用', 'AC用'],
             labelPos: { x: 0, y: 3.8 }, labelSize: 2 },
  switch:  { name: 'スイッチ', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 1.2, hit: 1.6,
             label: '', labels: ['3', '4', 'H', '3H', '4H', 'PH', '3PH'],
             labelPos: { x: 0, y: 2.4 }, labelSize: 2 },
  tv:      { name: 'テレビ端子', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4, wallMark: 2,
             label: '', labels: ['地デジ', '混合', 'BS', 'CS', '分配', '直列'], labelPos: { x: 0, y: 3.6 }, labelSize: 2 },
  tel:     { name: '電話・LAN', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4, wallMark: 2,
             label: '', labels: ['光', 'LAN', 'T', 'TEL'], labelPos: { x: 0, y: 3.6 }, labelSize: 2 },
  intercom: { name: 'インターホン', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4, wallMark: 2,
             label: '親', labels: ['親', '子'], labelPos: { x: 0, y: 4 }, labelSize: 2 },
  remote:  { name: 'リモコン', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.1, hit: 2.4,
             label: '', labels: ['乾燥', '床暖', '給湯'], labelPos: { x: 0, y: 3.8 }, labelSize: 2 },
  // 複数の配線器具を一つのボックスにまとめたもの（パレットには出さない。items に中身）
  set:     { name: '器具セット', group: '配線器具', cat: 'elec', unit: 'paper', wall: true, wallOff: 0, wallMark: 2, hidden: true },
  // 照明
  light:   { name: '照明', group: '照明', cat: 'elec', unit: 'paper', hit: 2.8,
             label: 'CL', labels: ['CL', 'PL', 'CH', 'P', 'R', 'N', 'WP', 'S'],
             labelPos: { x: 0, y: 0 }, labelSize: 1.7 },
  downlight: { name: 'ダウンライト', group: '照明', cat: 'elec', unit: 'paper', hit: 2.6,
             label: '', labels: ['DL', 'S', 'WP', '調光'], labelPos: { x: 0, y: 3.6 }, labelSize: 2 },
  baselight: { name: 'ベースライト', group: '照明', cat: 'elec', unit: 'world', w: 1250, noScale: true,
             label: '', labels: ['20W', '40W', '40W×2', '110W', 'LED'], labelPos: { x: 0, y: 2.6 }, labelSize: 2 },
  bracket: { name: 'ブラケット', group: '照明', cat: 'elec', unit: 'paper', wall: true, wallOff: 2, hit: 2.3,
             label: '', labels: ['WP', 'S'], labelPos: { x: 0, y: 3.4 }, labelSize: 2 },
  // 防災・換気・空調
  smoke:   { name: '煙感知器', group: '防災・換気・空調', cat: 'elec', unit: 'paper', hit: 2.4,
             label: '', labels: ['連動'], labelPos: { x: 0, y: 3.6 }, labelSize: 2 },
  heat:    { name: '熱感知器', group: '防災・換気・空調', cat: 'elec', unit: 'paper', hit: 2.4,
             label: '', labels: ['連動'], labelPos: { x: 0, y: 3.6 }, labelSize: 2 },
  fan:     { name: 'パイプファン', group: '防災・換気・空調', cat: 'elec', unit: 'paper', wall: true, wallOff: 2.6, hit: 2.8,
             label: '', labels: ['φ100', 'φ150', '24h'], labelPos: { x: 0, y: 3.8 }, labelSize: 2 },
  fanCeil: { name: '天井扇', group: '防災・換気・空調', cat: 'elec', unit: 'paper', hit: 3,
             label: '', labels: ['24h', '浴室乾燥'], labelPos: { x: 0, y: 4.2 }, labelSize: 2 },
  vent:    { name: '自然給気口', group: '防災・換気・空調', cat: 'elec', unit: 'world', wall: true, through: true,
             label: '', labels: ['φ100', 'φ150'], labelPos: { x: 3.4, y: 0 }, labelSize: 2 },
  aircon:  { name: 'エアコン', group: '防災・換気・空調', cat: 'elec', unit: 'world', wall: true, faceMount: true, w: 800, noScale: true,
             label: '', labels: ['2.2kW', '2.8kW', '4.0kW', '5.6kW', '200V'], labelPos: { x: 0, y: 5.6 }, labelSize: 2 },
  // 盤
  panel:   { name: '分電盤', group: '盤・計器', cat: 'elec', unit: 'paper', wall: true, wallOff: 1.6, hit: 3.4,
             label: '', labelPos: { x: 0, y: 3.4 }, labelSize: 2 },
  meter:   { name: '電力量計', group: '盤・計器', cat: 'elec', unit: 'paper', wall: true, wallOff: 1.9, hit: 3,
             label: '', labelPos: { x: 0, y: 3.8 }, labelSize: 2 },
  // 建物
  column:  { name: '柱', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 120, column: true },
  door:    { name: '片開き戸', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 780 },
  slide:   { name: '引違い戸', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 1640 },
  slideIn: { name: '内引き戸', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 780, travel: true },
  slideOut: { name: '外引き戸', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 800, travel: true },
  window:  { name: '引違い窓', group: '建物', cat: 'arch', unit: 'world', wall: true, w: 1640 },
};

/* 小さい文字でもにじまないよう、100px で描いてから縮小する */
window.fillTextSafe = function (c, text, x, y, size, weight) {
  if (!(size > 0)) return;
  c.save();
  c.translate(x, y);
  const k = size / 100;
  c.scale(k, k);
  c.font = `${weight || ''} 100px "Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif`;
  c.fillText(text, 0, 0);
  c.restore();
};

/*
 * 記号の形を描く。呼び出し側で translate / rotate / (flip) / (paper なら scale) 済み。
 * g = { fg, bg, Lw(用紙mm→線幅), P(用紙1mmあたりのローカル単位), pad(壁線を隠す余白) }
 * 建具・柱の d1 / d2 は壁芯から -y 側 / +y 側（部屋側）の壁厚
 */
window.drawSymbolShape = function (c, e, g) {
  const fg = g.fg, bg = g.bg, Lw = g.Lw, P = g.P;
  const circle = r => { c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); };
  const seg = (x1, y1, x2, y2) => { c.moveTo(x1, y1); c.lineTo(x2, y2); };
  const fillBgStroke = lw => { c.fillStyle = bg; c.fill(); c.lineWidth = Lw(lw); c.stroke(); };
  // 文字を逆さま・鏡文字にしない（横向きはそのまま）。(cx, cy) は回す中心
  const upright = (fn, cx = 0, cy = 0) => {
    c.save();
    c.translate(cx, cy);
    if (e.flip) c.scale(-1, 1);
    const r = (((e.rot || 0) % 360) + 360) % 360;
    if (r > 90 + 1e-6 && r < 270 - 1e-6) c.rotate(Math.PI);
    c.translate(-cx, -cy);
    fn();
    c.restore();
  };
  // 画面に対していつも正立（壁の向き・反転・画面の回転に関係なく、文字の上が画面の上）
  const screenUp = fn => {
    c.save();
    const m = c.getTransform();
    if (m.a * m.d - m.b * m.c < 0) c.scale(-1, 1);
    const n = c.getTransform();
    c.rotate(-Math.atan2(n.b, n.a));
    fn();
    c.restore();
  };
  // 壁側（-y）を、直径の 1/4 の深さまで塗る
  const backFill = r => {
    c.beginPath(); c.arc(0, 0, r, Math.PI * 7 / 6, Math.PI * 11 / 6); c.closePath();
    c.fillStyle = fg; c.fill();
  };
  c.strokeStyle = fg;
  c.setLineDash([]);

  switch (e.kind) {
    case 'outlet':
      circle(2); fillBgStroke(0.25);
      c.beginPath(); seg(-0.7, -1.1, -0.7, 1.1); seg(0.7, -1.1, 0.7, 1.1); c.stroke();
      break;
    case 'switch':
      circle(0.9); c.fillStyle = fg; c.fill();
      break;
    case 'light':
      circle(2.5); fillBgStroke(0.25);
      break;
    case 'bracket':
      circle(2); c.fillStyle = bg; c.fill();
      backFill(2);
      circle(2); c.lineWidth = Lw(0.25); c.stroke();
      break;
    case 'fan':
      circle(2.5); fillBgStroke(0.25);
      c.beginPath();
      c.ellipse(-0.85, 0, 0.85, 0.5, 0, 0, Math.PI * 2);
      c.moveTo(1.7, 0);
      c.ellipse(0.85, 0, 0.85, 0.5, 0, 0, Math.PI * 2);
      c.lineWidth = Lw(0.2); c.stroke();
      break;
    case 'tv':
      circle(2); fillBgStroke(0.25);
      circle(1); c.stroke();
      break;
    case 'panel':
      c.beginPath(); c.rect(-3, -1.5, 6, 3); fillBgStroke(0.3);
      c.beginPath(); c.moveTo(-3, 1.5); c.lineTo(3, -1.5); c.lineTo(3, 1.5); c.closePath();
      c.fillStyle = fg; c.fill();
      break;
    case 'meter':
      c.beginPath(); c.rect(-2.5, -1.75, 5, 3.5); fillBgStroke(0.3);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      upright(() => window.fillTextSafe(c, 'Wh', 0, 0.1, 1.7, 'bold'));
      break;

    case 'outlet200':   // 200V：横に並んだ短い2本線＋下に逆U字（接地極を簡略化したもの）
      circle(2); fillBgStroke(0.25);
      c.beginPath(); seg(-1.15, -0.55, -0.35, -0.55); seg(0.35, -0.55, 1.15, -0.55); c.stroke();
      c.beginPath();
      c.moveTo(-0.45, 1.25); c.lineTo(-0.45, 0.75);
      c.arc(0, 0.75, 0.45, Math.PI, Math.PI * 2);
      c.lineTo(0.45, 1.25);
      c.stroke();
      break;
    case 'tel':
      circle(2); fillBgStroke(0.25);
      circle(0.9); c.fillStyle = fg; c.fill();
      break;
    case 'intercom':   // 丸に小文字の t
      circle(2); fillBgStroke(0.25);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      upright(() => window.fillTextSafe(c, 't', 0, 0.15, 2.6));
      break;
    case 'downlight':   // 真ん中の広い二重丸
      circle(2.2); fillBgStroke(0.25);
      circle(1.45); c.stroke();
      break;
    case 'baselight': {   // 長さは実寸、幅は用紙寸法
      const w = e.w || 1250, h = 0.9 * P;
      c.beginPath(); c.rect(-w / 2, -h, w, h * 2); fillBgStroke(0.25);
      c.beginPath(); c.arc(0, 0, 0.7 * P, 0, Math.PI * 2); c.fillStyle = bg; c.fill(); c.lineWidth = Lw(0.2); c.stroke();
      break;
    }
    case 'smoke':
      c.beginPath(); c.rect(-2, -2, 4, 4); fillBgStroke(0.25);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      upright(() => window.fillTextSafe(c, 'S', 0, 0.15, 2.6, 'bold'));
      break;
    case 'heat':
      c.beginPath(); c.rect(-2, -2, 4, 4); fillBgStroke(0.25);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      upright(() => window.fillTextSafe(c, 'H', 0, 0.15, 2.6, 'bold'));
      break;
    case 'remote':
      c.beginPath(); c.rect(-2, -2, 4, 4); fillBgStroke(0.25);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      screenUp(() => window.fillTextSafe(c, 'R', 0, 0.15, 2.6, 'bold'));
      break;
    case 'fanCeil':
      c.beginPath(); c.rect(-2.6, -2.6, 5.2, 5.2); fillBgStroke(0.25);
      c.beginPath();
      c.ellipse(-0.9, 0, 0.9, 0.55, 0, 0, Math.PI * 2);
      c.moveTo(1.8, 0);
      c.ellipse(0.9, 0, 0.9, 0.55, 0, 0, Math.PI * 2);
      c.lineWidth = Lw(0.2); c.stroke();
      break;
    case 'vent': {   // 壁を貫く筒＋部屋側（+y）へ向く矢印。d1 / d2 は壁厚
      const d1 = e.d1 ?? 0.6 * P, d2 = e.d2 ?? 0.6 * P, hw = 1.0 * P;
      c.beginPath(); c.rect(-hw, -d1 - 1.2 * P, hw * 2, d1 + d2 + 2.4 * P); fillBgStroke(0.3);
      c.beginPath(); seg(0, -d1 - 2.6 * P, 0, d2 + 2.6 * P); c.lineWidth = Lw(0.3); c.stroke();
      c.beginPath(); c.moveTo(0, d2 + 4.4 * P); c.lineTo(-1.0 * P, d2 + 2.4 * P); c.lineTo(1.0 * P, d2 + 2.4 * P); c.closePath();
      c.fillStyle = fg; c.fill();
      break;
    }
    case 'aircon': {   // 壁の仕上げ面から部屋側へ
      const w = e.w || 800, h = 3.8 * P;
      c.beginPath(); c.rect(-w / 2, 0, w, h); fillBgStroke(0.25);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      upright(() => window.fillTextSafe(c, 'AC', 0, h / 2, 1.8 * P, 'bold'), 0, h / 2);
      break;
    }
    case 'door': {
      const w = e.w || 780, d1 = e.d1 ?? 0.45 * P, d2 = e.d2 ?? 0.45 * P, pad = g.pad || 0;
      c.fillStyle = bg; c.fillRect(-w / 2, -d1 - pad, w, d1 + d2 + pad * 2);
      c.lineWidth = Lw(0.18); c.beginPath(); seg(-w / 2, -d1, -w / 2, d2); seg(w / 2, -d1, w / 2, d2); c.stroke();
      c.lineWidth = Lw(0.3); c.beginPath(); seg(-w / 2, d2, -w / 2, d2 + w); c.stroke();
      c.lineWidth = Lw(0.13); c.beginPath(); c.arc(-w / 2, d2, w, 0, Math.PI / 2); c.stroke();
      break;
    }
    case 'slide': {
      const w = e.w || 1640, d1 = e.d1 ?? 0.75 * P, d2 = e.d2 ?? 0.75 * P, pad = g.pad || 0;
      const panes = e.panes || 2;
      const mid = (d2 - d1) / 2, h = Math.max(d1 + d2, 0.6 * P);
      c.fillStyle = bg; c.fillRect(-w / 2, -d1 - pad, w, d1 + d2 + pad * 2);
      c.lineWidth = Lw(0.18); c.beginPath(); seg(-w / 2, -d1, -w / 2, d2); seg(w / 2, -d1, w / 2, d2); c.stroke();
      c.lineWidth = Lw(0.35);
      if (panes === 2) {
        c.beginPath();
        seg(-w / 2, mid - h * 0.15, w * 0.04, mid - h * 0.15);
        seg(-w * 0.04, mid + h * 0.15, w / 2, mid + h * 0.15);
        c.stroke();
      } else if (panes === 3) {
        const pw = w / 3, ov = pw * 0.06;
        let lw = Lw(0.25); c.lineWidth = lw;
        let y0 = -d1 + lw / 2, y2 = d2 - lw / 2;
        if (y2 - y0 < lw * 2) { lw = (d1 + d2) / 4; c.lineWidth = lw; y0 = -d1 + lw / 2; y2 = d2 - lw / 2; }
        c.beginPath();
        seg(-w / 2, y0, -w / 2 + pw + ov, y0);
        seg(-w / 2 + pw - ov, mid, -w / 2 + pw * 2 + ov, mid);
        seg(-w / 2 + pw * 2 - ov, y2, w / 2, y2);
        c.stroke();
      } else {
        const pw = w / 4, ov = pw * 0.08, sp = h * 0.15;
        c.beginPath();
        seg(-w / 2, mid - sp, -w / 2 + pw + ov, mid - sp);
        seg(-w / 2 + pw - ov, mid + sp, w * 0.04, mid + sp);
        seg(-w * 0.04, mid + sp, w / 2 - pw + ov, mid + sp);
        seg(w / 2 - pw - ov, mid - sp, w / 2, mid - sp);
        c.stroke();
        c.lineWidth = Lw(0.18); c.beginPath(); seg(0, mid + sp - h * 0.08, 0, mid + sp + h * 0.08); c.stroke();
      }
      break;
    }
    case 'slideIn': {   // 一本引き：戸は壁厚の中。開く側（+x）の壁の中へ引き込む
      const w = e.w || 780, d1 = e.d1 ?? 0.75 * P, d2 = e.d2 ?? 0.75 * P, pad = g.pad || 0;
      // 戸は芯線と重ならないよう、壁厚の中で部屋側（+y）へ少し寄せる
      const mid = (d2 - d1) / 2 + Math.max(d1 + d2, 0.6 * P) * 0.22;
      c.fillStyle = bg; c.fillRect(-w / 2, -d1 - pad, w, d1 + d2 + pad * 2);
      c.lineWidth = Lw(0.18); c.beginPath(); seg(-w / 2, -d1, -w / 2, d2); seg(w / 2, -d1, w / 2, d2); c.stroke();
      c.lineWidth = Lw(0.35); c.beginPath(); seg(-w / 2 - 0.02 * w, mid, w / 2 + 0.04 * w, mid); c.stroke();
      c.save(); c.setLineDash([1.2 * P, 0.8 * P]); c.lineWidth = Lw(0.13);
      c.beginPath(); seg(w / 2 + 0.04 * w, mid, w / 2 + w, mid); c.stroke(); c.restore();
      break;
    }
    case 'slideOut': {   // アウトセット：戸は部屋側（+y）の壁の表面を、開く側（+x）へ滑る
      const w = e.w || 800, d1 = e.d1 ?? 0.45 * P, d2 = e.d2 ?? 0.45 * P, pad = g.pad || 0;
      const y = d2 + 0.7 * P, ov = 0.05 * w;
      c.fillStyle = bg; c.fillRect(-w / 2, -d1 - pad, w, d1 + d2 + pad * 2);
      c.lineWidth = Lw(0.18); c.beginPath(); seg(-w / 2, -d1, -w / 2, d2); seg(w / 2, -d1, w / 2, d2); c.stroke();
      c.lineWidth = Lw(0.35); c.beginPath(); seg(-w / 2 - ov, y, w / 2 + ov, y); c.stroke();
      c.save(); c.setLineDash([1.2 * P, 0.8 * P]); c.lineWidth = Lw(0.13);
      c.beginPath(); seg(w / 2 + ov, y, w / 2 + w + ov, y); c.stroke(); c.restore();
      break;
    }
    case 'window': {
      const w = e.w || 1640, d1 = e.d1 ?? 0.75 * P, d2 = e.d2 ?? 0.75 * P, pad = g.pad || 0;
      const panes = e.panes || 2;
      const mid = (d2 - d1) / 2, h = Math.max(d1 + d2, 0.6 * P);
      c.fillStyle = bg; c.fillRect(-w / 2, -d1 - pad, w, d1 + d2 + pad * 2);
      c.lineWidth = Lw(0.13); c.beginPath();
      seg(-w / 2, -d1, w / 2, -d1); seg(-w / 2, d2, w / 2, d2);
      seg(-w / 2, -d1, -w / 2, d2); seg(w / 2, -d1, w / 2, d2);
      c.stroke();
      c.lineWidth = Lw(0.25);
      if (panes === 2) {
        c.beginPath();
        seg(-w / 2, mid - h * 0.12, w * 0.04, mid - h * 0.12);
        seg(-w * 0.04, mid + h * 0.12, w / 2, mid + h * 0.12);
        c.stroke();
      } else if (panes === 3) {
        const pw = w / 3, ov = pw * 0.06, sp = h * 0.3;
        c.lineWidth = Lw(0.18);
        c.beginPath();
        seg(-w / 2, mid - sp, -w / 2 + pw + ov, mid - sp);
        seg(-w / 2 + pw - ov, mid, -w / 2 + pw * 2 + ov, mid);
        seg(-w / 2 + pw * 2 - ov, mid + sp, w / 2, mid + sp);
        c.stroke();
      } else {
        const pw = w / 4, ov = pw * 0.08, sp = h * 0.12;
        c.beginPath();
        seg(-w / 2, mid - sp, -w / 2 + pw + ov, mid - sp);
        seg(-w / 2 + pw - ov, mid + sp, w * 0.04, mid + sp);
        seg(-w * 0.04, mid + sp, w / 2 - pw + ov, mid + sp);
        seg(w / 2 - pw - ov, mid - sp, w / 2, mid - sp);
        c.stroke();
        c.lineWidth = Lw(0.13); c.beginPath(); seg(0, mid + sp - h * 0.08, 0, mid + sp + h * 0.08); c.stroke();
      }
      break;
    }
    case 'column': {
      const w = e.w || 120, d1 = e.d1 ?? w / 2, d2 = e.d2 ?? w / 2;
      c.fillStyle = bg; c.fillRect(-w / 2, -d1, w, d1 + d2);
      c.lineWidth = Lw(0.3); c.beginPath(); c.rect(-w / 2, -d1, w, d1 + d2); c.stroke();
      c.lineWidth = Lw(0.13); c.beginPath(); seg(-w / 2, -d1, w / 2, d2); seg(w / 2, -d1, -w / 2, d2); c.stroke();
      break;
    }
  }
  const def = window.SYMBOLS[e.kind];
  // 出入り口の印：開口の中央を壁に直交して通る線。両端に、互いに逆向きの片矢印
  if (e.entry && def && def.cat === 'arch' && !def.column) {
    const d1 = e.d1 ?? 0.6 * P, d2 = e.d2 ?? 0.6 * P;
    const a = d2 + 3.2 * P, b = -d1 - 3.2 * P;
    c.strokeStyle = fg; c.lineWidth = Lw(0.18); c.setLineDash([]);
    c.beginPath();
    seg(0, b, 0, a);
    seg(0, a, 1.0 * P, a - 1.6 * P);
    seg(0, b, -1.0 * P, b + 1.6 * P);
    c.stroke();
  }
  // 壁付きの印
  if (def && def.wallMark && e.wallMark) {
    backFill(def.wallMark);
    circle(def.wallMark); c.lineWidth = Lw(0.25); c.stroke();
  }
};
