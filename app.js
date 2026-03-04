
const SITE = {
  async loadJSON(path){
    const res = await fetch(path, {cache:'no-store'});
    if(!res.ok) throw new Error('Failed to load '+path);
    return await res.json();
  },
  qs(sel, el=document){ return el.querySelector(sel); },
  qsa(sel, el=document){ return [...el.querySelectorAll(sel)]; },
  setPageTitle(t){ const el=this.qs('[data-page-title]'); if(el) el.textContent=t; document.title=t; },
  goHome(){ window.location.href = this.rootPath() + 'index.html'; },
  goBack(){ if(history.length>1) history.back(); else this.goHome(); },
  rootPath(){
    // works for nested folders
    const parts = window.location.pathname.split('/');
    // if endswith .html and inside folders, construct relative root
    const depth = parts.filter(Boolean).length - 1; 
    return '../'.repeat(depth);
  },
  params(){
    const p = new URLSearchParams(window.location.search);
    return Object.fromEntries(p.entries());
  }
};

function initTopbar(){
  const home = SITE.qs('[data-home]');
  const back = SITE.qs('[data-back]');
  if(home) home.addEventListener('click', ()=>SITE.goHome());
  if(back) back.addEventListener('click', ()=>SITE.goBack());
}

function renderTiles(container, items, onClick){
  container.innerHTML = '';
  for(const it of items){
    const div = document.createElement('div');
    div.className = 'tile';
    div.innerHTML = `
      ${it.badge ? `<div class="badge">${it.badge}</div>`:''}
      <div class="t">${it.title}</div>
      <div class="d">${it.desc||''}</div>
    `;
    div.addEventListener('click', ()=>onClick(it));
    container.appendChild(div);
  }
}

function normalize(s){ return (s||'').toString().trim().toLowerCase(); }

async function pageIndex(){
  initTopbar();
  const data = await SITE.loadJSON('assets/site_data.json');
  SITE.setPageTitle(data.siteTitle);
  const grid = SITE.qs('#grid');
  const tiles = data.categories.map(c=>({
    title:c.title,
    desc:c.id==='holyweek'?'خميس العهد والجمعة العظيمة والتقسيمات.':'كتاب تفاعلي للتصفح.',
    badge:c.icon||'',
    href:c.href||`category.html?id=${encodeURIComponent(c.id)}`
  }));
  renderTiles(grid, tiles, (it)=>window.location.href = it.href);
}

async function pageCategory(){
  initTopbar();
  const data = await SITE.loadJSON(SITE.rootPath()+'assets/site_data.json');
  const hymns = await SITE.loadJSON(SITE.rootPath()+'assets/hymns.json');
  const {id} = SITE.params();
  // find node
  function findNode(node, target){
    if(node.id===target) return node;
    if(node.children) for(const ch of node.children){ const r=findNode(ch,target); if(r) return r; }
    return null;
  }
  let node=null;
  for(const c of data.categories){ node=findNode(c,id); if(node) break; }
  if(!node){ SITE.setPageTitle('غير موجود'); return; }

  SITE.setPageTitle(node.title);
  const grid = SITE.qs('#grid');
  const search = SITE.qs('#search');

  let items=[];
  if(node.children && node.children.length){
    items = node.children.map(ch=>({
      title:ch.title,
      desc:(ch.hymns && ch.hymns.length)?`عدد الألحان: ${ch.hymns.length}`:'فتح القسم',
      badge:'قسم',
      href:`category.html?id=${encodeURIComponent(ch.id)}`
    }));
  } else if(node.hymns){
    items = node.hymns.map(hid=>{
      const h = hymns[hid] || {title_ar:hid};
      return {title:h.title_ar, desc:h.when||'', badge:'لحن', href:`hymn.html?id=${encodeURIComponent(hid)}`};
    });
  }

  function applyFilter(){
    const q = normalize(search.value);
    const filtered = !q ? items : items.filter(it=> normalize(it.title).includes(q) || normalize(it.desc).includes(q));
    renderTiles(grid, filtered, (it)=>window.location.href = it.href);
  }
  if(search){
    search.addEventListener('input', applyFilter);
  }
  applyFilter();
}

function makePre(text){
  const pre = document.createElement('pre');
  pre.textContent = text || '';
  return pre;
}

async function pageHymn(){
  initTopbar();
  const hymns = await SITE.loadJSON(SITE.rootPath()+'assets/hymns.json');
  const {id} = SITE.params();
  const h = hymns[id];
  if(!h){ SITE.setPageTitle('غير موجود'); return; }
  SITE.setPageTitle(h.title_ar);

  SITE.qs('#title').textContent = h.title_ar;
  SITE.qs('#meta').textContent = h.when || '';

  const ar = SITE.qs('#col_ar');
  const cop = SITE.qs('#col_cop');
  const car = SITE.qs('#col_car');

  const arTxt = (h.texts?.ar||'').trim();
  const copTxt = (h.texts?.cop||'').trim();
  const carTxt = (h.texts?.car||'').trim();

  const putText = (el, txt, emptyLabel)=>{
    el.innerHTML='';
    if(txt){
      el.appendChild(makePre(txt));
    }else{
      const d=document.createElement('div');
      d.className='empty-text';
      d.textContent=emptyLabel;
      el.appendChild(d);
    }
  };

  putText(ar, arTxt, 'غير متاح');
  putText(cop, copTxt, 'غير متاح');
  putText(car, carTxt, 'غير متاح');

  if(!(arTxt||copTxt||carTxt)) {
    const notice = document.createElement('div');
    notice.className = 'notice';
    notice.textContent = 'لا يوجد نص مكتوب لهذا اللحن حالياً — متاح الصور فقط.';
    const grid = SITE.qs('.text-grid');
    grid?.parentElement?.insertBefore(notice, grid);
  }

  // images

