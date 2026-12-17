/* MyCAD 共通メニュー
 * 各ページは「MyCAD」と書いた要素に data-mycad-nav を付け、このファイルを読み込むだけ。
 * ページを足すときは下の PAGES に1行足せば、全ページのメニューに出る。
 *   href なし（null）… 「準備中」として押せない項目になる
 */
(() => {
  const PAGES = [
    { id: 'drawing', label: '図面',   href: 'index.html',  match: ['', 'index.html'] },
    { id: 'pickup',  label: '拾い表', href: 'pickup.html', match: ['pickup.html'] },
    { id: 'namecard', label: 'ネームカード', href: 'namecard.html', match: ['namecard.html'] },
    { id: 'estimate', label: '見積',  href: null },
  ];

  const CSS = `
.mcnav{position:relative;display:inline-block;flex:none}
.mcnav>.mcnav-btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:5px;cursor:pointer;
 font:700 15px/1.2 system-ui,"Hiragino Sans","Yu Gothic UI",sans-serif;letter-spacing:.04em;color:inherit;
 padding:4px 8px;border-radius:6px;border:1px solid transparent}
.mcnav>.mcnav-btn:hover,.mcnav.open>.mcnav-btn{background:rgba(127,127,127,.14);border-color:rgba(127,127,127,.35)}
.mcnav>.mcnav-btn:focus-visible{outline:2px solid #0b57d0;outline-offset:1px}
.mcnav>.mcnav-btn::after{content:"";width:0;height:0;border:4px solid transparent;border-top:5px solid currentColor;margin-top:4px;opacity:.7}
.mcnav-menu{display:none;position:absolute;left:0;top:calc(100% + 4px);z-index:1000;min-width:170px;padding:4px;margin:0;list-style:none;
 background:#fff;color:#1f2328;border:1px solid #d9dde3;border-radius:8px;box-shadow:0 6px 20px rgba(0,0,0,.18);
 font:14px/1.4 system-ui,"Hiragino Sans","Yu Gothic UI",sans-serif;letter-spacing:0}
.mcnav.open .mcnav-menu{display:block}
.mcnav-menu a,.mcnav-menu span{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:8px 10px;border-radius:5px;
 color:#1f2328;text-decoration:none;border:0;font-weight:400;white-space:nowrap}
.mcnav-menu a:hover,.mcnav-menu a:focus-visible{background:#f0f2f5;outline:none}
.mcnav-menu .cur{background:#e8f0fe;color:#0b57d0;font-weight:700}
.mcnav-menu .cur::after{content:"表示中";font-size:11px;font-weight:400}
.mcnav-menu .off{color:#9aa1ab;cursor:not-allowed}
.mcnav-menu .off::after{content:"準備中";font-size:11px;border:1px solid #d9dde3;border-radius:99px;padding:0 6px}
`;

  const here = (location.pathname.split('/').pop() || '').toLowerCase();
  const current = PAGES.find(p => (p.match || []).includes(here)) || null;

  function build(host) {
    const wrap = document.createElement('div');
    wrap.className = 'mcnav';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mcnav-btn';
    btn.textContent = host.textContent.trim() || 'MyCAD';
    btn.setAttribute('aria-haspopup', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.title = 'ページを切り替える';
    const menu = document.createElement('ul');
    menu.className = 'mcnav-menu';
    menu.setAttribute('role', 'menu');
    for (const p of PAGES) {
      const li = document.createElement('li');
      let el;
      if (!p.href) {
        el = document.createElement('span');
        el.className = 'off';
        el.setAttribute('aria-disabled', 'true');
      } else if (current && current.id === p.id) {
        el = document.createElement('span');
        el.className = 'cur';
        el.setAttribute('aria-current', 'page');
      } else {
        el = document.createElement('a');
        el.href = p.href;
      }
      el.setAttribute('role', 'menuitem');
      el.textContent = p.label;
      li.append(el);
      menu.append(li);
    }
    const set = open => { wrap.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', e => { e.stopPropagation(); set(!wrap.classList.contains('open')); });
    document.addEventListener('click', e => { if (!wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && wrap.classList.contains('open')) { set(false); btn.focus(); } });
    wrap.append(btn, menu);
    host.replaceChildren(wrap);
  }

  function init() {
    if (!document.getElementById('mcnav-css')) {
      const st = document.createElement('style');
      st.id = 'mcnav-css';
      st.textContent = CSS;
      document.head.append(st);
    }
    document.querySelectorAll('[data-mycad-nav]').forEach(build);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  window.MyCADNav = { PAGES };
})();
