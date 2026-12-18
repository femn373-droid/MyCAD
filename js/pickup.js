/* 配線器具 拾い表（pickup.html）
 * 元: claude.ai アーティファクト「配線器具 拾い表」。計算・画面はそのまま。
 * 保存はブラウザの localStorage のみ。書き出し／読み込み（JSON）でバックアップする。
 */
{
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,8)+Date.now().toString(36).slice(-4);
const clone=o=>JSON.parse(JSON.stringify(o));
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const PN='パナソニック';
const NC=window.MyCADNameCard||null; /* js/namecard-store.js */
const LS_KEY='mycad.pickup.v1';
const CATS=[['sw','スイッチ'],['handle','ハンドル'],['swframe','スイッチ取付枠'],['swplate','スイッチプレート'],['outlet','コンセント'],['weak','弱電'],['oframe','コンセント取付枠'],['oplate','コンセントプレート'],['exposed','露出'],['other','その他']];
const CATN=Object.fromEntries(CATS);
const I=(id,cat,name,model,x={})=>{const{maker=PN,...rest}=x;return{id,cat,name,...rest,s:{adv:{model,maker,price:''},...(['exposed','other'].includes(cat)?{cosmo:{link:'adv'},full:{link:'adv'}}:{})}}};
const DEF=[
 I('sw-b','sw','片切','WT5001',{code:'B'}),I('sw-bh','sw','片切ホタル','WTA5051',{code:'BH',lamp:1}),I('sw-bph','sw','片切パイロットホタル','WTA50412',{code:'BPH 0.5A',lamp:1}),
 I('sw-c','sw','3路','WT5002',{code:'C'}),I('sw-ch','sw','3路ホタル','WTA5052',{code:'CH',lamp:1}),I('sw-cph','sw','3路パイロットホタル','WTA50422',{code:'CPH 0.5A',lamp:1}),
 I('sw-e','sw','4路','WT50049',{code:'E'}),I('sw-eh','sw','4路ホタル','WTA5054',{code:'EH',lamp:1}),
 I('h-s','handle','シングル','WTA3001W',{g:1}),I('h-sn','handle','シングル名','WTA3011W',{g:1,nm:1}),I('h-sh','handle','シングル表','WTA3021W',{g:1,hy:1}),I('h-snh','handle','シングル名表','WTA3031W',{g:1,nm:1,hy:1}),
 I('h-dn','handle','ダブル名','WTA3012W',{g:2,nm:1}),I('h-dnh','handle','ダブル名表','WTA3032W',{g:2,nm:1,hy:1}),I('h-tn','handle','トリプル名','WTA3013W',{g:3,nm:1}),I('h-tnh','handle','トリプル名表','WTA3033W',{g:3,nm:1,hy:1}),
 I('fr-sw','swframe','取付枠','WTA3700K'),
 I('pl-s1','swplate','1連（ラウンド）','WTA7101WK',{gang:1}),I('pl-s2','swplate','2連（ラウンド）','WTA7102WK',{gang:2}),
 I('o-w','outlet','ダブル','WTL1502W',{mod:3}),I('o-t','outlet','トリプル','WTL13033W',{mod:3}),I('o-2et','outlet','2ET','WTL1532W',{mod:3}),I('o-2eet','outlet','2EET','WTL11323W',{mod:3}),
 I('o-100','outlet','100V 15/20A ET','WTL19313W',{mod:3}),I('o-200','outlet','200V 15/20A','WTL19223W',{mod:3}),I('o-1et','outlet','1ET','',{mod:3}),I('o-1eet','outlet','1EET','WTL11313W',{mod:3}),I('o-s','outlet','シングル','WN1001CW',{mod:1}),
 I('w-tv','weak','TV','WCS3013CW',{mod:1}),I('w-tvs','weak','TV 送り用','WCS4711CW',{mod:1}),I('w-tve','weak','TV 端末用','WCS4712CW',{mod:1}),I('w-tv2','weak','TV×2','',{mod:2}),I('w-tel','weak','電話線チップ','WN3023CW',{mod:1}),I('w-lan','weak','LAN','',{mod:1}),
 I('fr-o','oframe','取付枠','WTL3710K'),
 I('pl-o1','oplate','1ケ用','WTL7001WK',{pat:'1'}),I('pl-o2','oplate','2ケ用','WTL7002WK',{pat:'2'}),I('pl-o3','oplate','3ケ用','WTL7003WK',{pat:'3'}),I('pl-o31','oplate','3+1','WTL7074WK',{pat:'3+1'}),I('pl-o33','oplate','3+3','WTL7006WK',{pat:'3+3'}),I('pl-o331','oplate','3+3+1','WTL7007WK',{pat:'3+3+1'}),I('pl-cov','oplate','カバープレート','WTA7091W',{manual:1}),
 I('x-s','exposed','シングル','WK1012W'),I('x-15','exposed','15/20A 接地','WK3821'),I('x-ih','exposed','200V IH用','WK36301W'),I('x-wp2','exposed','防水 2EET','WK4602WK'),I('x-wp3','exposed','防水 3EET','WK4603W'),I('x-cv','exposed','入線カバー','WP9631'),I('x-cvs','exposed','入線カバー小','WP9671W'),
 I('ot-wp2','other','防水 2EET','WK4105'),I('ot-wp3','other','防水 3ET','WK2113K'),I('ot-mol','other','モールボックス 3個用（白）','MSB-3W',{maker:'ミライ'}),I('ot-30a','other','30A','BSH2302'),I('ot-dist','other','分配器','')
];
const MANUALCATS=['exposed','other'];
const SERIES_DEF=[{id:'adv',name:'アドバンス'},{id:'cosmo',name:'コスモ'},{id:'full',name:'フルカラー'}];
const ROOMS_DEF=['玄関','ホール','廊下','階段','LDK','リビング','ダイニング','キッチン','和室','洋室1','洋室2','主寝室','WIC','洗面','浴室','トイレ','2F トイレ','2F ホール','納戸','外部','ポーチ','バルコニー'];
const PANEL={
 futa:{label:'フタ',opts:[['あり','R'],['なし','W']]},
 free:{label:'フリースペース',opts:[['あり','F'],['なし','']]},
 row:{label:'横列タイプ',opts:[['2','',],['1','B']]},
 lim:{label:'リミッター',opts:[['なし','8'],['あり','3']]},
 phs:{label:'単相',opts:[['3線式',''],['2線式','2']]},
 main:{label:'主幹',opts:[['30A','3'],['40A','4'],['50A','5'],['60A','6']]},
 cir:{label:'実装回路数',opts:[6,8,10,12,14,16,18,20,22,24,26].map(n=>[String(n),String(n)])},
 spr:{label:'予備回路数',opts:[['なし',''],['1','1'],['2','2'],['3','3'],['4','4']]}
};
const PANEL_DEF={on:true,futa:'あり',free:'なし',row:'2',lim:'あり',phs:'3線式',main:'60A',cir:'18',spr:'2',qty:1};
const SPARE=[['none','なし'],['p1','各+1'],['r5','+5%（切上げ）'],['r10','+10%（切上げ）']];
const blankProject=()=>({id:'p'+uid(),v:2,ser:'adv',name:'',phase:'',supplier:'',date:today(),due:'',staff:'',site:'',remark:'',
 sw:[0,1,2].map(()=>({id:uid(),room:'',pos:'',sws:[],names:[],handles:null,ser:''})),
 ol:[0,1,2].map(()=>({id:uid(),room:'',pos:'',its:[],plate:'',note:'',ser:''})),
 panel:clone(PANEL_DEF),man:{},adj:{},free:[],opt:{spare:'none',price:false,detail:true},updated:Date.now()});
const sampleProject=()=>{const p=blankProject();Object.assign(p,{name:'山田',phase:'1期工事分',supplier:'〇〇電材 御中',staff:'観月',site:'〇〇市△△町',remark:'午前中の納品でお願いします。'});
 const S=(room,pos,sws,names=[])=>({id:uid(),room,pos,sws,names,handles:null,ser:''});
 const O=(room,pos,its,note='')=>({id:uid(),room,pos,its,plate:'',note,ser:''});
 p.sw=[S('玄関','玄関ドア横',['sw-bh','sw-c'],['ポーチ','玄関']),S('ホール','階段下',['sw-c']),S('LDK','廊下側入口',['sw-b','sw-b','sw-c','sw-bh']),S('キッチン','',['sw-b','sw-b']),S('洗面','入口',['sw-bph','sw-b'],['換気扇','']),S('トイレ','',['sw-b','sw-bh']),S('2F ホール','階段上',['sw-c']),S('主寝室','',['sw-b'])];
 p.ol=[O('LDK','TV台',['o-w','w-tv','w-lan']),O('LDK','ソファ横',['o-w']),O('キッチン','カウンター',['o-w','o-w']),O('キッチン','IH',['o-200']),O('洗面','',['o-2eet']),O('トイレ','',['o-1eet']),O('主寝室','ベッド脇',['o-w']),O('主寝室','TV',['o-w','w-tve'])];
 p.man={'x-wp2':1,'ot-mol':1};p.sample=true;return p};

let master=clone(DEF),series=clone(SERIES_DEF),rooms=clone(ROOMS_DEF),mSer='adv',projects=[],cur=null,ready=false,undo=[],prevQ={};
const M=()=>Object.fromEntries(master.map(x=>[x.id,x]));
const P=()=>projects.find(p=>p.id===cur);
const byCat=c=>master.filter(x=>x.cat===c);
function res(x,ser){if(!x||!x.s)return null;let c=x.s[ser],n=0;while(c&&c.link&&n++<4)c=x.s[c.link];return c&&!c.link&&(c.model||c.maker)?c:null}
const serName=id=>(series.find(s=>s.id===id)||{}).name||'（削除されたシリーズ）';
const rser=(p,r)=>r.ser||p.ser||'adv';

/* ---------- calculations ---------- */
function handleAuto(r,Mi){const n=r.sws.length;if(!n)return[];const gs=n<=3?[n]:n===4?[2,2]:n===5?[3,2]:[3,3];let i=0;
 return gs.map(g=>{const part=r.sws.slice(i,i+g),nms=(r.names||[]).slice(i,i+g);i+=g;const hy=part.some(id=>Mi[id]&&Mi[id].lamp);const nm=g>1||nms.some(v=>(v||'').trim());
  const c=master.find(x=>x.cat==='handle'&&x.g===g&&!!x.nm===nm&&!!x.hy===hy)||master.find(x=>x.cat==='handle'&&x.g===g);return c?c.id:''})}
function swCalc(r,Mi){const n=r.sws.length,gang=Math.ceil(n/3),auto=handleAuto(r,Mi);
 const handles=(r.handles&&r.handles.length===auto.length)?r.handles:auto;
 const plate=master.find(x=>x.cat==='swplate'&&x.gang===gang);
 const w=n>6?'1カ所6個まで（2連）です':'';
 return{n,gang,frames:n?gang:0,handles,auto,plate:n&&plate?plate.id:'',w,manualH:!!(r.handles&&r.handles.length===auto.length)}}
function olCalc(r,Mi){let n3=0,s1=0;r.its.forEach(id=>{const m=(Mi[id]&&Mi[id].mod)||3;if(m>=3)n3++;else s1+=m});
 const g=Array(n3).fill(3);let s=s1;while(s>0){g.push(Math.min(3,s));s-=3}
 const pat=g.sort((a,b)=>b-a).join('+');const frames=Math.ceil(s1/3);
 const auto=master.find(x=>x.cat==='oplate'&&x.pat===pat);const plate=r.plate||(auto?auto.id:'');
 const w=r.its.length&&!plate?`プレートの組合せ（${pat}）が商品マスタにありません。手動で選んでください`:'';
 return{pat,frames,plate,auto:auto?auto.id:'',w}}
function spareOf(n,rule){if(!n)return 0;if(rule==='p1')return 1;if(rule==='r5')return Math.ceil(n*.05);if(rule==='r10')return Math.ceil(n*.1);return 0}
function panelModel(pn){return['BQ',...Object.keys(PANEL).map(k=>{const o=PANEL[k].opts.find(o=>o[0]===String(pn[k]));return o?o[1]:''})]}
function compute(p){const Mi=M(),q={},warns=[];const add=(id,ser,n=1)=>{if(id&&n){const k=id+'|'+ser;q[k]=(q[k]||0)+n}};
 const fs=byCat('swframe')[0],fo=byCat('oframe')[0];
 p.sw.forEach(r=>{const se=rser(p,r),c=swCalc(r,Mi);r.sws.forEach(id=>add(id,se));c.handles.forEach(id=>add(id,se));if(fs)add(fs.id,se,c.frames);add(c.plate,se);if(c.w)warns.push(`スイッチ ${r.room||'(場所未入力)'}：${c.w}`)});
 p.ol.forEach(r=>{const se=rser(p,r),c=olCalc(r,Mi);r.its.forEach(id=>add(id,se));if(fo)add(fo.id,se,c.frames);if(r.its.length)add(c.plate,se);if(c.w)warns.push(`コンセント ${r.room||'(場所未入力)'}：${c.w}`)});
 const keys=Object.keys(q);const lines=[];
 CATS.forEach(([cat,cn])=>byCat(cat).forEach(x=>{const man0=MANUALCATS.includes(cat)||x.manual;
  const sers=[...new Set([p.ser,...keys.filter(k=>k.startsWith(x.id+'|')).map(k=>k.split('|')[1])])];
  sers.forEach(se=>{const key=x.id+'|'+se,auto=q[key]||0,man=se===p.ser?+(p.man[x.id]||0):0,sp=spareOf(auto,p.opt.spare),adj=+(p.adj[key]||0);
   if(se!==p.ser&&!auto&&!adj)return;const c=res(x,se)||{};
   lines.push({id:key,ser:se,cat,cn,name:x.name+(se!==p.ser?'（'+serName(se)+'）':''),code:x.code||'',maker:c.maker||'',model:c.model||'',price:c.price??'',auto,sp,adj,man,qty:Math.max(0,auto+sp+adj+man),manual:man0})})}));
 if(p.panel.on)lines.push({id:'panel',cat:'panel',cn:'分電盤',name:'分電盤（'+p.panel.main+' '+p.panel.cir+'+'+(p.panel.spr==='なし'?0:p.panel.spr)+'）',maker:PN,model:panelModel(p.panel).join(''),price:p.panel.price||'',auto:0,sp:0,adj:0,man:+p.panel.qty||0,qty:+p.panel.qty||0,manual:true});
 p.free.forEach(f=>lines.push({id:'f'+f.id,cat:'free',cn:'追加品',name:f.name,maker:f.maker,model:f.model,price:f.price,auto:0,sp:0,adj:0,man:+f.qty||0,qty:+f.qty||0,manual:true}));
 lines.forEach(l=>{if(l.qty>0&&!l.model)warns.push(l.ser?`${serName(l.ser)}の「${l.name}」（${l.cn}）は型番が未登録です（商品マスタで入力）`:`${l.cn}「${l.name}」の型番が空欄です`)});
 return{lines,warns}}

/* ---------- storage (このブラウザの localStorage) ---------- */
let saveT=null;
function setSt(t){$('#st').textContent=t}
function touch(){const p=P();if(!p)return;p.updated=Date.now();if(p.sample){delete p.sample;renderSample()}queue()}
function queue(){if(!ready)return;setSt('保存待ち…');clearTimeout(saveT);saveT=setTimeout(flush,800)}
function flush(){clearTimeout(saveT);saveT=null;
 try{localStorage.setItem(LS_KEY,JSON.stringify({master,series,rooms,projects}));setSt('この端末に保存済み')}
 catch(e){setSt(e&&e.name==='QuotaExceededError'?'容量がいっぱいで保存できません':'保存できません（このブラウザでは保存が使えません）')}}
function mergeMaster(saved){if(!Array.isArray(saved)||!saved.length)return clone(DEF);const D=Object.fromEntries(DEF.map(d=>[d.id,d]));
 const out=saved.map(x0=>{const x=clone(x0);if(!x.s){x.s={adv:{model:x.model||'',maker:x.maker||PN,price:x.price??''}};const d=D[x.id];if(d)for(const k in d.s)if(!x.s[k])x.s[k]=clone(d.s[k]);delete x.model;delete x.maker;delete x.price}return x});
 const ids=new Set(out.map(x=>x.id));return[...out,...clone(DEF.filter(d=>!ids.has(d.id)))]}
function loadProfile(d){master=mergeMaster(d.master);series=Array.isArray(d.series)&&d.series.length?d.series:clone(SERIES_DEF);rooms=Array.isArray(d.rooms)?d.rooms:clone(ROOMS_DEF)}
function normalize(p){const b=blankProject();const o={...b,...p};o.ser=o.ser||'adv';o.panel={...PANEL_DEF,...(p.panel||{})};o.opt={...b.opt,...(p.opt||{})};o.man=o.man||{};o.free=o.free||[];
 o.sw=(o.sw||[]).map(r=>{const x={ser:'',...r,sws:r.sws||[]};if(!x.names){x.names=x.label?[x.label]:[]}delete x.label;return x});o.ol=(o.ol||[]).map(r=>({ser:'',...r,its:r.its||[]}));
 const adj={};Object.entries(o.adj||{}).forEach(([k,v])=>{adj[k.includes('|')||k.startsWith('f')||k==='panel'?k:k+'|'+o.ser]=v});o.adj=adj;return o}
function useLocal(){try{const d=JSON.parse(localStorage.getItem(LS_KEY)||'null');if(d){loadProfile(d);if(Array.isArray(d.projects)&&d.projects.length){projects=d.projects.map(normalize).sort((a,b)=>(b.updated||0)-(a.updated||0));cur=projects[0].id}}}catch(e){}}
function boot(){projects=[sampleProject()];cur=projects[0].id;useLocal();ready=true;setSt('この端末に保存されます');renderAll()}

/* ---------- 書き出し・読み込み（バックアップ） ---------- */
function exportData(){const d={app:'MyCAD 拾い表',v:2,exported:new Date().toISOString(),master,series,rooms,projects,namecards:NC?NC.load():undefined};
 save(`拾い表バックアップ_${today()}.json`,new Blob([JSON.stringify(d,null,1)],{type:'application/json'}))}
async function importData(file){let d;
 try{d=JSON.parse(await file.text())}catch(e){toast('ファイルを読めませんでした（JSON ではありません）');return}
 if(!d||!Array.isArray(d.projects)||!d.projects.length){toast('拾い表の書き出しファイルではないようです');return}
 if(!await ask(`「${file.name}」の物件 ${d.projects.length} 件と商品マスタ${d.namecards?'・ネームカード':''}で、この端末の拾い表${d.namecards?'とネームカード':''}を置き換えます。今のデータは消えるので、必要なら先に「書き出し」してください。`,'読み込む'))return;
 loadProfile(d);if(NC&&d.namecards){try{NC.save(NC.norm(d.namecards))}catch(e){toast('ネームカードを保存できませんでした')}}projects=d.projects.map(normalize).sort((a,b)=>(b.updated||0)-(a.updated||0));cur=projects[0].id;undo=[];prevQ={};flush();renderAll();toast(`物件 ${projects.length} 件を読み込みました`)}

/* ---------- undo ---------- */
function snap(){const p=P();if(!p)return;undo.push({id:p.id,s:JSON.stringify(p)});if(undo.length>40)undo.shift()}
function doUndo(){const u=undo.pop();if(!u){toast('これ以上戻せません');return}const i=projects.findIndex(p=>p.id===u.id);if(i<0)return;projects[i]=JSON.parse(u.s);cur=u.id;queue();renderAll();toast('元に戻しました')}

/* ---------- UI helpers ---------- */
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2400)}
function ask(msg,ok){return new Promise(res=>{const d=document.createElement('div');d.className='dlg';d.innerHTML=`<div role="dialog"><p></p><div class="btns"><button data-r="0">やめる</button><button class="pri" data-r="1">${esc(ok)}</button></div></div>`;d.querySelector('p').textContent=msg;d.onclick=e=>{const b=e.target.closest('[data-r]');if(b){d.remove();res(b.dataset.r==='1')}};document.body.append(d);d.querySelector('.pri').focus()})}
const opts=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}"${String(v)===String(sel)?' selected':''}>${esc(l)}</option>`).join('');
const itemLabel=x=>x?(x.code?`${x.name}（${x.code}）`:x.name):'?';
function tab(){const h=location.hash.slice(1);return['input','panel','extra','order','master'].includes(h)?h:'input'}

/* ---------- render ---------- */
function renderAll(){renderHead();renderMain()}
function renderHead(){const p=P();$('#pjSel').innerHTML=projects.map(x=>`<option value="${esc(x.id)}"${x.id===cur?' selected':''}>${esc((x.name||'名称未設定')+'様邸'+(x.phase?'　'+x.phase:''))}</option>`).join('');
 document.querySelectorAll('[data-m]').forEach(el=>{if(document.activeElement!==el)el.value=p[el.dataset.m]||''});$('#m_ser').innerHTML=opts(series.map(x=>[x.id,x.name]),p.ser);$('#rooms').innerHTML=rooms.map(r=>`<option value="${esc(r)}"></option>`).join('');renderSample();
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+tab()))}
function renderSample(){const p=P();$('#sampleNote').innerHTML=p&&p.sample?'<div class="sample">表示中はサンプル物件です。編集するとこの物件として保存されます。新しく始めるときは「新規物件」へ。</div>':''}
function renderMain(){const t=tab(),m=$('#main');
 if(t==='input'){m.innerHTML=`<div class="wrap two"><div>${swSec()}${olSec()}</div><aside class="slip" id="slip"></aside></div>`;renderSlip()}
 else if(t==='panel')m.innerHTML=`<div class="wrap">${panelSec()}</div>`;
 else if(t==='extra')m.innerHTML=`<div class="wrap">${extraSec()}</div>`;
 else if(t==='order'){m.innerHTML=`<div class="wrap">${orderSec()}</div>`;renderPreview()}
 else m.innerHTML=`<div class="wrap">${masterSec()}</div>`;
 renderBar()}
const serSel=v=>series.length>1?`<select class="hsel" data-act="rser" aria-label="シリーズ"><option value="">物件のシリーズ</option>${opts(series.map(x=>[x.id,x.name]),v)}</select>`:'';
function swSec(){const p=P(),Mi=M();const sws=byCat('sw'),hs=byCat('handle');
 const rows=p.sw.map((r,i)=>{const c=swCalc(r,Mi);
  const chips=r.sws.map((id,k)=>`<span class="chip"><b>${esc(itemLabel(Mi[id]))}</b><input class="nm" data-nm="${k}" value="${esc((r.names||[])[k]||'')}" placeholder="ネーム" aria-label="ネーム"><button data-act="rmsw" data-k="${k}" aria-label="外す">×</button></span>`).join('');
  const hsel=c.handles.map((h,gi)=>`<select class="hsel" data-act="handle" data-g="${gi}" aria-label="ハンドル${gi+1}">${opts(hs.map(x=>[x.id,x.name]),h)}</select>`).join('');
  return`<div class="row${c.w?' bad':''}" data-kind="sw" data-row="${esc(r.id)}">
   <input data-f="room" list="rooms" placeholder="場所" value="${esc(r.room)}" aria-label="場所">
   <input data-f="pos" placeholder="位置" value="${esc(r.pos)}" aria-label="位置">
   <div class="body"><div class="chips">${chips}<select class="add" data-act="addsw" aria-label="スイッチを追加"><option value="">＋スイッチ</option>${opts(sws.map(x=>[x.id,itemLabel(x)]),'')}</select></div>
    <div class="chips">${c.n?`<span class="note">ハンドル</span>${hsel}${c.manualH?'<button class="ghost add" data-act="hauto">自動に戻す</button>':''}`:''}${serSel(r.ser)}</div>
    <div class="calc">${c.n?`<span>スイッチ <em>${c.n}</em></span><span>取付枠 <em>${c.frames}</em></span><span>プレート <em>${c.gang}連</em></span>`:'<span>スイッチを選んでください</span>'}${c.w?`<span class="w">${esc(c.w)}</span>`:''}</div></div>
   <div class="acts"><button data-act="dup" title="この行を複製">複製</button><button data-act="del" class="ghost" title="この行を削除">削除</button></div></div>`}).join('');
 return`<section class="sec"><div class="sech"><h2>スイッチ</h2><button data-act="nc" title="いまのスイッチ名と取付場所（場所・位置）を、スイッチ1個につきカード1枚でネームカードに写す（このあと拾い表を直しても自動では変わりません）">ネームカードに反映</button><p class="note" style="flex-basis:100%">1カ所に並ぶスイッチを全部追加し、必要ならスイッチごとにネームを入力。3個までは1連、4〜6個は2連。ハンドルはホタル・ネームから自動で選びます。</p></div><div class="rows">${rows||'<div class="empty">まだありません</div>'}</div><div><button data-act="addrow" data-kind="sw">＋ スイッチの場所を追加</button></div></section>`}
function olSec(){const p=P(),Mi=M();const its=[...byCat('outlet'),...byCat('weak')],pls=byCat('oplate');
 const rows=p.ol.map(r=>{const c=olCalc(r,Mi);
  const chips=r.its.map((id,k)=>`<span class="chip"><b>${esc(itemLabel(Mi[id]))}</b>${Mi[id]&&Mi[id].cat==='weak'?'<small>弱電</small>':''}<button data-act="rmit" data-k="${k}" aria-label="外す">×</button></span>`).join('');
  const psel=`<select class="hsel" data-act="plate" aria-label="プレート"><option value="">自動${c.auto?'：'+esc(Mi[c.auto].name):'（該当なし）'}</option>${opts(pls.map(x=>[x.id,x.name]),r.plate)}</select>`;
  return`<div class="row${c.w?' bad':''}" data-kind="ol" data-row="${esc(r.id)}">
   <input data-f="room" list="rooms" placeholder="場所" value="${esc(r.room)}" aria-label="場所">
   <input data-f="pos" placeholder="位置" value="${esc(r.pos)}" aria-label="位置">
   <div class="body"><div class="chips">${chips}<select class="add" data-act="addit" aria-label="器具を追加"><option value="">＋器具</option><optgroup label="コンセント">${opts(byCat('outlet').map(x=>[x.id,x.name]),'')}</optgroup><optgroup label="弱電">${opts(byCat('weak').map(x=>[x.id,x.name]),'')}</optgroup></select></div>
    <div class="chips">${r.its.length?`<span class="note">プレート</span>${psel}`:''}<input data-f="note" placeholder="特記" value="${esc(r.note)}" style="max-width:13em;min-height:34px" aria-label="特記">${serSel(r.ser)}</div>
    <div class="calc">${r.its.length?`<span>構成 <em>${esc(c.pat)}</em></span><span>取付枠 <em>${c.frames}</em></span><span>プレート <em>${esc(c.plate&&Mi[c.plate]?Mi[c.plate].name:'—')}</em></span>`:'<span>器具を選んでください</span>'}${c.w?`<span class="w">${esc(c.w)}</span>`:''}</div></div>
   <div class="acts"><button data-act="dup">複製</button><button data-act="del" class="ghost">削除</button></div></div>`}).join('');
 return`<section class="sec"><div class="sech"><h2>コンセント・弱電</h2><p class="note">ダブル等の3コ用器具は枠一体、シングルや弱電は3個ごとに取付枠1。プレートは構成から自動判定。</p></div><div class="rows">${rows||'<div class="empty">まだありません</div>'}</div><div><button data-act="addrow" data-kind="ol">＋ コンセントの場所を追加</button></div></section>`}
function renderSlip(){const el=$('#slip');if(!el)return;const p=P(),{lines,warns}=compute(p);const groups={};
 lines.filter(l=>l.qty>0).forEach(l=>(groups[l.cn]=groups[l.cn]||[]).push(l));
 const total=lines.reduce((a,l)=>a+l.qty,0);const nq={};
 el.innerHTML=`<h2>発注数<span>${total} 点</span></h2>${Object.keys(groups).map(g=>`<div class="sg"><h3>${esc(g)}</h3>${groups[g].map(l=>{nq[l.id]=l.qty;return`<div class="sl${prevQ[l.id]!==undefined&&prevQ[l.id]!==l.qty?' chg':''}"><span>${esc(l.name)}</span><code>${esc(l.model||'型番なし')}</code><b>${l.qty}</b></div>`}).join('')}</div>`).join('')||'<p class="note">入力すると、ここに発注数が出ます。</p>'}
 <div class="warns">${warns.map(w=>`<div>${esc(w)}</div>`).join('')}</div>`;prevQ=nq}
function renderBar(){const p=P(),{lines,warns}=compute(p);const t=lines.reduce((a,l)=>a+l.qty,0);
 $('#bar').innerHTML=`<span>発注 <b>${t}</b> 点　${warns.length?`⚠ 要確認 ${warns.length}`:'確認事項なし'}</span><a href="#order" class="barbtn">発注表へ</a>`}
function panelSec(){const p=P(),pn=p.panel,parts=panelModel(pn);
 return`<section class="panel"><div class="sech"><h2>分電盤</h2><div class="opt"><label><input type="checkbox" data-pf="on" ${pn.on?'checked':''}>この物件で分電盤を発注する</label></div></div>
 <div class="model" aria-label="型番">${parts.map((s,i)=>s?`<span class="${i?'v':''}">${esc(s)}</span>`:'').join('')}</div>
 <p class="note">条件を選ぶと、元の分電盤タブと同じ規則（BQ＋フタ＋フリースペース＋横列＋リミッター＋単相＋主幹＋実装回路＋予備回路）で型番を組み立てます。</p>
 <div class="pgrid">${Object.entries(PANEL).map(([k,d])=>`<label class="fld">${esc(d.label)}<select data-pf="${k}">${opts(d.opts.map(o=>[o[0],o[0]+(o[1]?'　→ '+o[1]:'　→ (なし)')]),pn[k])}</select></label>`).join('')}
 <label class="fld">台数<input type="number" min="0" data-pf="qty" value="${esc(pn.qty)}"></label><label class="fld">単価<input type="number" min="0" data-pf="price" value="${esc(pn.price||'')}"></label></div></section>`}
function extraSec(){const p=P();const blk=cat=>`<section class="sec"><div class="sech"><h2>${CATN[cat]}</h2><p class="note">現場ごとに数を入れる品目。品目は商品マスタで増やせます。</p></div><div class="scroll"><table><thead><tr><th>品名</th><th>メーカー</th><th>型番</th><th class="n">数量</th></tr></thead><tbody>${byCat(cat).map(x=>{const c=res(x,p.ser)||{};return`<tr><td>${esc(x.name)}</td><td>${esc(c.maker)}</td><td>${esc(c.model)}</td><td class="n"><input class="num" type="number" min="0" data-man="${esc(x.id)}" value="${esc(p.man[x.id]||'')}" aria-label="${esc(x.name)}の数量"></td></tr>`}).join('')}</tbody></table></div></section>`;
 const cov=master.find(x=>x.id==='pl-cov'),cc=res(cov,p.ser)||{};
 return blk('exposed')+blk('other')+`<section class="sec"><div class="sech"><h2>その他の手入力</h2></div><div class="scroll"><table><thead><tr><th>品名</th><th>メーカー</th><th>型番</th><th class="n">単価</th><th class="n">数量</th><th></th></tr></thead><tbody>
 ${cov?`<tr><td>${esc(cov.name)}（コンセントプレート）</td><td>${esc(cc.maker)}</td><td>${esc(cc.model)}</td><td></td><td class="n"><input class="num" type="number" min="0" data-man="pl-cov" value="${esc(p.man['pl-cov']||'')}"></td><td></td></tr>`:''}
 ${p.free.map(f=>`<tr data-free="${esc(f.id)}"><td><input data-ff="name" value="${esc(f.name)}" placeholder="品名"></td><td><input data-ff="maker" value="${esc(f.maker)}"></td><td><input data-ff="model" value="${esc(f.model)}"></td><td class="n"><input class="num" type="number" data-ff="price" value="${esc(f.price)}"></td><td class="n"><input class="num" type="number" min="0" data-ff="qty" value="${esc(f.qty)}"></td><td><button class="ghost" data-act="delfree">削除</button></td></tr>`).join('')}
 </tbody></table></div><div><button data-act="addfree">＋ 品目を追加</button></div></section>`}
function orderSec(){const p=P(),{lines,warns}=compute(p);const show=lines.filter(l=>l.qty>0||l.auto>0||l.adj);
 return`<section class="sec"><div class="sech"><h2>発注表</h2><div class="pj"><button class="pri" data-act="pdf">PDFを保存</button><button data-act="xlsx">Excelを保存</button></div></div>
 <div class="opt"><label>予備数<select data-opt="spare">${opts(SPARE,p.opt.spare)}</select></label><label><input type="checkbox" data-opt="price" ${p.opt.price?'checked':''}>単価・金額を印刷</label><label><input type="checkbox" data-opt="detail" ${p.opt.detail?'checked':''}>拾い明細のページを付ける</label></div>
 <label class="fld">備考（発注書に印刷）<input data-m="remark" value="${esc(p.remark)}"></label>
 ${warns.length?`<div class="warns">${warns.map(w=>`<div>${esc(w)}</div>`).join('')}</div>`:''}
 <div class="scroll"><table><thead><tr><th>区分</th><th>品名</th><th>型番</th><th class="n">自動</th><th class="n">予備</th><th class="n">調整</th><th class="n">合計</th></tr></thead><tbody>
 ${show.map(l=>`<tr><td>${esc(l.cn)}</td><td>${esc(l.name)}</td><td>${esc(l.model)}</td><td class="n">${l.manual?l.man:l.auto}</td><td class="n">${l.sp||''}</td><td class="n">${l.manual?'':`<input class="num" type="number" data-adj="${esc(l.id)}" value="${esc(l.adj||'')}" aria-label="調整">`}</td><td class="n"><b>${l.qty}</b></td></tr>`).join('')||'<tr><td colspan="7" class="note">まだ発注する品目がありません</td></tr>'}
 </tbody></table></div></section><section class="sec"><div class="sech"><h2>印刷イメージ</h2><span class="note" id="pgc"></span></div><div class="pv" id="pv"></div></section>`}
function masterSec(){const ms=series.some(x=>x.id===mSer)?mSer:'adv';mSer=ms;const others=series.filter(x=>x.id!==ms);
 const bar=`<div class="opt">${series.map(x=>`<button class="${x.id===ms?'pri':''}" data-act="mser" data-s="${esc(x.id)}">${esc(x.name)}</button>`).join('')}<button class="ghost" data-act="addser">＋ シリーズを追加</button></div>
 <div class="opt"><label class="fld">シリーズ名<input data-sername="${esc(ms)}" value="${esc(serName(ms))}"></label>${ms!=='adv'?'<button data-act="linkall">型番が空欄の品目を「アドバンスと同じ」にする</button>':''}${SERIES_DEF.some(x=>x.id===ms)?'':'<button class="ghost" data-act="delser">このシリーズを削除</button>'}</div>`;
 const blk=([cat,cn])=>`<tbody><tr class="grp"><td colspan="7">${esc(cn)}</td></tr>${byCat(cat).map(x=>{const c=(x.s&&x.s[ms])||{},ln=c.link,v=ln?(res(x,ms)||{}):c;
  return`<tr data-mi="${esc(x.id)}"><td><input data-mf="name" value="${esc(x.name)}" aria-label="品名"></td><td>${cat==='sw'?`<input data-mf="code" value="${esc(x.code||'')}" style="width:6em" aria-label="記号">`:''}</td><td>${others.length?`<select data-ml="1" aria-label="共通" style="min-width:8em"><option value="">個別</option>${others.map(o=>`<option value="${esc(o.id)}"${ln===o.id?' selected':''}>${esc(o.name)}と同じ</option>`).join('')}</select>`:''}</td><td><input data-ms2="model" value="${esc(v.model||'')}"${ln?' disabled':''} aria-label="型番"></td><td><input data-ms2="maker" value="${esc(v.maker||'')}"${ln?' disabled':''} aria-label="メーカー"></td><td class="n"><input class="num" type="number" data-ms2="price" value="${esc(v.price??'')}"${ln?' disabled':''} aria-label="単価"></td><td>${x.id.startsWith('u-')?'<button class="ghost" data-act="delitem">削除</button>':''}</td></tr>`}).join('')}
 ${['sw','outlet','weak','exposed','other'].includes(cat)?`<tr><td colspan="7"><button class="add" data-act="additem" data-cat="${cat}">＋ ${esc(cn)}を追加</button></td></tr>`:''}</tbody>`;
 return`<section class="sec"><div class="sech"><h2>商品マスタ</h2><div class="pj"><button class="ghost" data-act="resetmaster">品目を初期値に戻す</button></div></div>
 <p class="note">シリーズごとに型番・単価を登録します。ほかのシリーズと共通の品目は「〇〇と同じ」を選ぶだけで、重複して入力する必要はありません。品名・記号はすべてのシリーズで共通です。取付枠・プレート・ハンドルの判定ルールは固定です。</p>${bar}
 <div class="scroll"><table><thead><tr><th>品名</th><th>記号</th><th>共通</th><th>型番</th><th>メーカー</th><th class="n">単価</th><th></th></tr></thead>${CATS.map(blk).join('')}</table></div></section>
 <section class="sec"><div class="sech"><h2>部屋リスト</h2><p class="note">1行に1部屋。この順で場所の候補に出ます。</p></div><textarea id="roomsTa" rows="12" aria-label="部屋リスト">${esc(rooms.join('\n'))}</textarea></section>`}

/* ---------- printable pages ---------- */
/* ページ分割: 行数の決め打ちではなく、#stage に実際に並べて高さを測り、フッターの上に収まるところで次ページへ送る。
 * blocks: [{rows:行HTML, cont:つづきのページ先頭に足す行HTML}] … 1ブロックは同じページに置く（見出し行＋最初の行など）
 * page(k,noTable): k ページ目の枠（<tbody> を1つ含む。noTable なら表なし）
 * tail: 最終ページの表の後ろ（フッターの前）に置くHTML。入りきらない時だけ新しいページへ */
const PG_SAFE=4;
function paginate(blocks,page,tail){const st=$('#stage');st.innerHTML='';const els=[];let pg,tb,used;
 const open=noTable=>{st.insertAdjacentHTML('beforeend',page(els.length,noTable));pg=st.lastElementChild;tb=pg.querySelector('tbody');used=0;els.push(pg)};
 /* フッターは margin-top:auto で常に下端に来るので、フッター直前の要素の下端＋フッターの高さで判定する */
 const fits=()=>{const ft=pg.querySelector('.ft'),pv=ft.previousElementSibling;const bot=pv?pv.offsetTop+pv.offsetHeight+parseFloat(getComputedStyle(pv).marginBottom):0;
  return bot+ft.offsetHeight<=pg.clientHeight-parseFloat(getComputedStyle(pg).paddingBottom)-PG_SAFE};
 const add=(parent,html,before)=>{const tmp=document.createElement(parent.tagName==='TBODY'?'tbody':'div');tmp.innerHTML=html;const nodes=[...tmp.childNodes];nodes.forEach(nd=>before?parent.insertBefore(nd,before):parent.append(nd));return nodes};
 open(false);
 blocks.forEach(b=>{const cont=els.length>1&&!used&&b.cont?b.cont:'';let nodes=add(tb,cont+b.rows);
  if(!fits()&&used){nodes.forEach(nd=>nd.remove());open(false);nodes=add(tb,(b.cont||'')+b.rows)}
  used++});
 if(tail){const ft=pg.querySelector('.ft');let nodes=add(pg,tail,ft);
  if(!fits()&&used){nodes.forEach(nd=>nd.remove());open(true);add(pg,tail,pg.querySelector('.ft'))}}
 const out=els.map(e=>e.outerHTML);st.innerHTML='';return out}
function pagesHTML(p){const{lines}=compute(p),Mi=M();const L=lines.filter(l=>l.qty>0);const pr=p.opt.price;
 const head=`<h1>発 注 書</h1><div class="hd"><div><div class="to">${esc(p.supplier||'　')}</div><div class="kv"><span>件名</span><span><b>${esc(p.name||'　')} 様邸</b>　${esc(p.phase)}</span><span>現場</span><span>${esc(p.site)}</span><span>シリーズ</span><span>${esc(serName(p.ser))}</span><span>納期</span><span>${esc(p.due)}</span></div></div><div class="kv"><span>発注日</span><span>${esc(p.date)}</span><span>担当</span><span>${esc(p.staff)}</span><span>品目数</span><span>${L.length} 品目</span><span>合計数量</span><span>${L.reduce((a,l)=>a+l.qty,0)} 点</span></div></div>`;
 const th=`<tr><th style="width:34px">No</th><th>品名</th><th style="width:90px">メーカー</th><th style="width:150px">型番</th><th style="width:56px" class="n">数量</th>${pr?'<th style="width:70px" class="n">単価</th><th style="width:84px" class="n">金額</th>':''}</tr>`;
 const gtr=(g,c)=>`<tr class="g"><td colspan="${c}">${esc(g)}</td></tr>`;
 let n=0,sum=0;const tr=i=>{n++;const amt=i.price!==''&&i.price!=null?(+i.price)*i.qty:null;if(amt)sum+=amt;
  return`<tr><td class="n" style="font-size:11px;font-weight:400">${n}</td><td>${esc(i.name)}${i.code?`<span style="color:#666">（${esc(i.code)}）</span>`:''}</td><td>${esc(i.maker)}</td><td>${esc(i.model)}</td><td class="n">${i.qty}</td>${pr?`<td class="n" style="font-weight:400">${amt!=null?(+i.price).toLocaleString():''}</td><td class="n" style="font-weight:400">${amt!=null?amt.toLocaleString():''}</td>`:''}</tr>`};
 /* グループ見出しは最初の品目と同じブロックにして、ページ最下部に単独で残らないようにする */
 const cols=pr?7:5;const blocks=[];let last='';
 L.forEach(l=>{const cont=gtr(l.cn+'（つづき）',cols);if(l.cn!==last){blocks.push({rows:gtr(l.cn,cols)+tr(l),cont:''});last=l.cn}else blocks.push({rows:tr(l),cont})});
 const tail=`${pr&&sum?`<div style="text-align:right;font-size:14px;font-weight:700;margin-top:6px">合計金額　${sum.toLocaleString()} 円（税別）</div>`:''}<div class="rm"><span style="color:#555">備考　</span>${esc(p.remark)}</div>`;
 const ft=t=>`<div class="ft"><span>${esc(p.name)} 様邸　${t}</span><span>@@</span></div>`;
 const pages=paginate(blocks,(k,noTable)=>`<div class="pg">${k===0?head:`<h2>発注書（つづき）　${esc(p.name)} 様邸</h2>`}${noTable?'':`<table><thead>${th}</thead><tbody></tbody></table>`}${ft('発注書')}</div>`,tail);
 if(p.opt.detail){const db=[];
  const sec=(h,cs,rows)=>{if(!rows.length)rows=[''];const thr=`<tr>${cs.map(c=>`<th>${c}</th>`).join('')}</tr>`;
   rows.forEach((r,i)=>db.push(i?{rows:r,cont:gtr(h+'（つづき）',6)+thr}:{rows:gtr(h,6)+thr+r,cont:''}))};
  const rowH=c=>`<tr>${c.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`;
  sec('スイッチ',['場所','位置','スイッチ','ハンドル','連','ネーム'],p.sw.filter(r=>r.sws.length).map(r=>{const c=swCalc(r,Mi);return rowH([r.room,r.pos,r.sws.map(id=>Mi[id]?Mi[id].code||Mi[id].name:'?').join('・'),c.handles.map(h=>Mi[h]?Mi[h].name:'').join('・'),c.gang+'連',(r.names||[]).filter(Boolean).join('・')])}));
  sec('コンセント・弱電',['場所','位置','器具','プレート','枠','特記'],p.ol.filter(r=>r.its.length).map(r=>{const c=olCalc(r,Mi);return rowH([r.room,r.pos,r.its.map(id=>Mi[id]?Mi[id].name:'?').join('・'),c.plate&&Mi[c.plate]?Mi[c.plate].name:'—',String(c.frames||''),r.note])}));
  pages.push(...paginate(db,k=>`<div class="pg"><h2>拾い明細${k?'（つづき）':''}　${esc(p.name)} 様邸　${esc(p.phase)}</h2><table><tbody></tbody></table>${ft('拾い明細')}</div>`))}
 return pages.map((h,k)=>h.replace('@@',`${k+1} / ${pages.length}`))}
function renderPreview(){const pv=$('#pv');if(!pv)return;const pg=pagesHTML(P());pv.innerHTML=`<div id="pvin">${pg.join('')}</div>`;$('#pgc').textContent=`A4 縦 ${pg.length} ページ`;fitPv()}
/* 行の高さは文字の形で変わるので、Webフォントが届いたら測り直す */
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>renderPreview());
function fitPv(){const pv=$('#pv'),inn=$('#pvin');if(!pv||!inn)return;const z=Math.min(1,(pv.clientWidth-32)/794);inn.style.zoom=z}
const pvRO=new ResizeObserver(fitPv);pvRO.observe(document.body);

/* ---------- export ---------- */
const libs={};
function lib(url){return libs[url]=libs[url]||new Promise((res,rej)=>{const s=document.createElement('script');s.src=url;s.onload=res;s.onerror=()=>{delete libs[url];rej(new Error('load'))};document.head.append(s)})}
const fname=(p,ext)=>`発注書_${(p.name||'名称未設定')}様邸${p.phase?'_'+p.phase:''}_${p.date||today()}.${ext}`.replace(/[\\/:*?"<>|]/g,'_');
/* 普通のブラウザダウンロード（Blob＋a タグ） */
function save(name,data){try{const blob=data instanceof Blob?data:new Blob([data]);const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},10000);toast('保存しました')}catch(e){toast('保存できませんでした')}}
async function exportPDF(btn){const p=P();btn.disabled=true;const t=btn.textContent;btn.textContent='PDFを作成中…';
 try{await Promise.all([lib('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'),lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')]);
  if(document.fonts&&document.fonts.ready)await document.fonts.ready;
  const st=$('#stage');st.innerHTML=pagesHTML(p).join('');const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4'});const els=[...st.querySelectorAll('.pg')];
  for(let k=0;k<els.length;k++){btn.textContent=`PDFを作成中… ${k+1}/${els.length}`;const cv=await window.html2canvas(els[k],{scale:2,backgroundColor:'#ffffff',logging:false,scrollX:0,scrollY:0,onclone:d=>{const s=d.getElementById('stage');s.style.position='absolute';s.style.left='0';s.style.top='0'}});if(k)pdf.addPage();pdf.addImage(cv.toDataURL('image/jpeg',.92),'JPEG',0,0,210,297)}
  st.innerHTML='';save(fname(p,'pdf'),pdf.output('blob'))}
 catch(e){toast('PDFを作れませんでした。通信状況を確認してください')}
 btn.disabled=false;btn.textContent=t}
async function exportXLSX(btn){const p=P(),Mi=M();btn.disabled=true;
 try{await lib('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');const X=window.XLSX;const{lines}=compute(p);
  const a=[['発注書'],['発注先',p.supplier],['件名',(p.name||'')+' 様邸',p.phase],['シリーズ',serName(p.ser)],['現場',p.site],['発注日',p.date,'納期',p.due],['担当',p.staff],[],['区分','品名','記号','メーカー','型番','数量','単価','金額']];
  lines.filter(l=>l.qty>0).forEach(l=>a.push([l.cn,l.name,l.code||'',l.maker,l.model,l.qty,l.price===''?'':+l.price,l.price===''?'':+l.price*l.qty]));a.push([],['備考',p.remark]);
  const s=[['場所','位置','スイッチ','ハンドル','連','取付枠','ネーム','シリーズ']];p.sw.forEach(r=>{const c=swCalc(r,Mi);if(r.sws.length)s.push([r.room,r.pos,r.sws.map(id=>Mi[id]?Mi[id].name:'').join('・'),c.handles.map(h=>Mi[h]?Mi[h].name:'').join('・'),c.gang,c.frames,(r.names||[]).filter(Boolean).join('・'),serName(rser(p,r))])});
  const o=[['場所','位置','器具','構成','プレート','取付枠','特記']];p.ol.forEach(r=>{const c=olCalc(r,Mi);if(r.its.length)o.push([r.room,r.pos,r.its.map(id=>Mi[id]?Mi[id].name:'').join('・'),c.pat,c.plate&&Mi[c.plate]?Mi[c.plate].name:'',c.frames,r.note])});
  const wb=X.utils.book_new();const sh=X.utils.aoa_to_sheet(a);sh['!cols']=[{wch:14},{wch:26},{wch:10},{wch:12},{wch:16},{wch:7},{wch:9},{wch:10}];X.utils.book_append_sheet(wb,sh,'発注表');
  X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(s),'スイッチ明細');X.utils.book_append_sheet(wb,X.utils.aoa_to_sheet(o),'コンセント明細');
  save(fname(p,'xlsx'),new Blob([X.write(wb,{type:'array',bookType:'xlsx'})],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))}
 catch(e){toast('Excelを作れませんでした')}btn.disabled=false}

/* ---------- ネームカードに反映（押した時点の内容を写す。常時連動はしない） ---------- */
async function reflectNC(){const p=P();if(!NC){toast('ネームカードの部品を読み込めませんでした');return}
 const n=NC.cardsFromProject(p).length;if(!n){toast('スイッチがまだありません');return}
 let d;try{d=NC.load()}catch(e){d=NC.norm(null)}const old=d.sheets[p.id];
 if(old&&old.edited&&old.cards.some(v=>v.trim())&&!await ask(`この物件のネームカードには、カード画面での手直しがあります。拾い表の内容（${n} 枚）でカードを置き換えますか？`,'置き換える'))return;
 if(p.sample)touch();flush();
 try{NC.save(NC.reflect(d,p))}catch(e){toast('ネームカードを保存できませんでした');return}
 if(await ask(`ネームカードに ${n} 枚反映しました（スイッチ1個につき1枚。名前が空のスイッチは空白のカード。取付場所には「場所」と「位置」を写します）。`,'ネームカードを開く'))location.href='namecard.html?pj='+encodeURIComponent(p.id)}

/* ---------- events ---------- */
const rowOf=el=>{const r=el.closest('[data-row]');if(!r)return null;const p=P();return{kind:r.dataset.kind,row:p[r.dataset.kind].find(x=>x.id===r.dataset.row)}};
function changed(full){touch();if(full)renderMain();else{renderSlip();renderBar()}}
let pend=null;
document.addEventListener('focusin',e=>{const p=P();if(e.target.matches('input')&&p)pend={id:p.id,s:JSON.stringify(p)}});
document.addEventListener('input',()=>{if(pend){undo.push(pend);if(undo.length>40)undo.shift();pend=null}},true);
$('#main').addEventListener('input',e=>{const t=e.target,p=P();
 if(t.dataset.f){const o=rowOf(t);o.row[t.dataset.f]=t.value;changed(false)}
 else if(t.dataset.nm!==undefined){const o=rowOf(t);o.row.names=o.row.names||[];o.row.names[+t.dataset.nm]=t.value;changed(false)}
 else if(t.dataset.ms2){const x=master.find(m=>m.id===t.closest('[data-mi]').dataset.mi);x.s=x.s||{};const c={...(x.s[mSer]||{})};delete c.link;c[t.dataset.ms2]=t.value;x.s[mSer]=c;queue()}
 else if(t.dataset.sername){const se=series.find(x=>x.id===t.dataset.sername);if(se){se.name=t.value;queue()}}
 else if(t.id==='roomsTa'){rooms=t.value.split('\n').map(v=>v.trim()).filter(Boolean);$('#rooms').innerHTML=rooms.map(r=>`<option value="${esc(r)}"></option>`).join('');queue()}
 else if(t.dataset.m){p[t.dataset.m]=t.value;touch()}
 else if(t.dataset.man!==undefined){const v=parseInt(t.value)||0;if(v)p.man[t.dataset.man]=v;else delete p.man[t.dataset.man];touch();renderBar()}
 else if(t.dataset.ff){const f=p.free.find(x=>x.id===t.closest('[data-free]').dataset.free);f[t.dataset.ff]=t.value;touch()}
 else if(t.dataset.mf){const x=master.find(m=>m.id===t.closest('[data-mi]').dataset.mi);x[t.dataset.mf]=t.value;queue()}});
$('#main').addEventListener('change',e=>{const t=e.target,p=P(),a=t.dataset.act;
 if(a==='addsw'||a==='addit'){if(!t.value)return;snap();const o=rowOf(t);(a==='addsw'?o.row.sws:o.row.its).push(t.value);if(a==='addsw'){o.row.handles=null;o.row.names=o.row.names||[];o.row.names.length=o.row.sws.length-1;o.row.names.push('')}changed(true);const nr=document.querySelector(`[data-row="${o.row.id}"] [data-act="${a}"]`);if(nr)nr.focus()}
 else if(a==='handle'){snap();const o=rowOf(t);const c=swCalc(o.row,M());const h=c.handles.slice();h[+t.dataset.g]=t.value;o.row.handles=h;changed(true)}
 else if(a==='plate'){snap();const o=rowOf(t);o.row.plate=t.value;changed(true)}
 else if(t.dataset.nm!==undefined){renderMain()}
 else if(a==='rser'){snap();rowOf(t).row.ser=t.value;changed(true)}
 else if(t.dataset.ml){const x=master.find(m=>m.id===t.closest('[data-mi]').dataset.mi);x.s=x.s||{};const cur0=res(x,mSer)||{};x.s[mSer]=t.value?{link:t.value}:{model:cur0.model||'',maker:cur0.maker||PN,price:cur0.price??''};queue();renderMain()}
 else if(t.dataset.sername){renderMain();renderHead()}
 else if(t.dataset.pf){snap();const k=t.dataset.pf;p.panel[k]=t.type==='checkbox'?t.checked:t.value;changed(true)}
 else if(t.dataset.opt){snap();p.opt[t.dataset.opt]=t.type==='checkbox'?t.checked:t.value;changed(true)}
 else if(t.dataset.adj!==undefined){const v=parseInt(t.value)||0;if(v)p.adj[t.dataset.adj]=v;else delete p.adj[t.dataset.adj];changed(true)}
 else if(t.dataset.m){renderPreview()}
 else if(t.dataset.man!==undefined||t.dataset.ff){renderBar()}
 else if(t.dataset.mf){renderBar()}});
$('#main').addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b||b.tagName==='SELECT')return;const a=b.dataset.act,p=P();
 if(a==='rmsw'||a==='rmit'){snap();const o=rowOf(b);(a==='rmsw'?o.row.sws:o.row.its).splice(+b.dataset.k,1);if(a==='rmsw'){o.row.handles=null;(o.row.names||[]).splice(+b.dataset.k,1)}if(a==='rmit')o.row.plate='';changed(true)}
 else if(a==='hauto'){snap();rowOf(b).row.handles=null;changed(true)}
 else if(a==='addrow'){snap();const k=b.dataset.kind;p[k].push(k==='sw'?{id:uid(),room:'',pos:'',sws:[],names:[],handles:null,ser:''}:{id:uid(),room:'',pos:'',its:[],plate:'',note:'',ser:''});changed(true);const rs=document.querySelectorAll(`[data-kind="${k}"] [data-f="room"]`);rs[rs.length-1].focus()}
 else if(a==='dup'){snap();const o=rowOf(b);const arr=p[o.kind];const i=arr.indexOf(o.row);arr.splice(i+1,0,{...clone(o.row),id:uid()});changed(true)}
 else if(a==='del'){snap();const o=rowOf(b);p[o.kind].splice(p[o.kind].indexOf(o.row),1);changed(true);toast('削除しました（元に戻す で復元）')}
 else if(a==='addfree'){snap();p.free.push({id:uid(),name:'',maker:'',model:'',price:'',qty:1});changed(true)}
 else if(a==='delfree'){snap();p.free=p.free.filter(f=>f.id!==b.closest('[data-free]').dataset.free);changed(true)}
 else if(a==='additem'){const c=b.dataset.cat;const x={id:'u-'+uid(),cat:c,name:'新しい品目',s:{adv:{model:'',maker:PN,price:''}}};if(mSer!=='adv')x.s[mSer]={model:'',maker:PN,price:''};if(c==='outlet')x.mod=3;if(c==='weak')x.mod=1;master.push(x);queue();renderMain()}
 else if(a==='delitem'){const id=b.closest('[data-mi]').dataset.mi;if(await ask('この品目を商品マスタから削除します。入力済みの物件からも数えられなくなります。','削除する')){master=master.filter(x=>x.id!==id);queue();renderMain()}}
 else if(a==='resetmaster'){if(await ask('商品マスタを最初の状態に戻します。追加した品目と単価は消えます。','戻す')){master=clone(DEF);queue();renderMain()}}
 else if(a==='mser'){mSer=b.dataset.s;renderMain()}
 else if(a==='addser'){const id='s'+uid();series.push({id,name:'新しいシリーズ'});mSer=id;queue();renderMain();renderHead();const i=document.querySelector('[data-sername]');if(i){i.focus();i.select()}}
 else if(a==='delser'){if(await ask(`シリーズ「${serName(mSer)}」を削除します。このシリーズを選んでいる物件は型番が出なくなります。`,'削除する')){const id=mSer;series=series.filter(x=>x.id!==id);master.forEach(x=>{if(x.s)delete x.s[id]});mSer='adv';queue();renderMain();renderHead()}}
 else if(a==='linkall'){let n=0;master.forEach(x=>{x.s=x.s||{};const c=x.s[mSer];if(!c||(!c.link&&!c.model)){x.s[mSer]={link:'adv'};n++}});queue();renderMain();toast(`${n} 品目を「アドバンスと同じ」にしました`)}
 else if(a==='nc')reflectNC();
 else if(a==='pdf')exportPDF(b);
 else if(a==='xlsx')exportXLSX(b)});
document.querySelector('#meta').addEventListener('input',e=>{const t=e.target;if(t.dataset.ms){snap();P().ser=t.value;touch();renderMain();return}if(t.dataset.m){P()[t.dataset.m]=t.value;touch();if(t.dataset.m==='name'||t.dataset.m==='phase'){const o=$('#pjSel').selectedOptions[0];if(o)o.textContent=(P().name||'名称未設定')+'様邸'+(P().phase?'　'+P().phase:'')}if(tab()==='order')renderPreview()}});
$('#pjSel').addEventListener('change',e=>{cur=e.target.value;prevQ={};renderAll()});
$('#bNew').onclick=()=>{const p=blankProject();projects.unshift(p);cur=p.id;queue();prevQ={};renderAll();$('#m_name').focus()};
$('#bDup').onclick=()=>{const s=P();const p={...clone(s),id:'p'+uid(),name:s.name,phase:(s.phase||'')+'（コピー）',updated:Date.now()};delete p.sample;projects.unshift(p);cur=p.id;queue();renderAll();toast('複製しました')};
$('#bDel').onclick=async()=>{const p=P();if(!await ask(`「${p.name||'名称未設定'}様邸 ${p.phase}」を削除します。元に戻せません。`,'削除する'))return;projects=projects.filter(x=>x.id!==p.id);if(!projects.length)projects=[blankProject()];cur=projects[0].id;queue();renderAll()};
$('#bUndo').onclick=doUndo;
$('#bExport').onclick=exportData;
$('#bImport').onclick=()=>$('#importFile').click();
$('#importFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importData(f)});
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='z'&&!e.target.matches('input')){e.preventDefault();doUndo()}});
window.addEventListener('hashchange',()=>{renderHead();renderMain();window.scrollTo(0,0)});
window.addEventListener('pagehide',()=>{if(saveT)flush()});
boot();
}
