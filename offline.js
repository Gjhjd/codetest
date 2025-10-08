(function(){
  const BATCH_SIZE = 20;
  const els = {
    cards: document.getElementById('cardsContainer'),
    template: document.getElementById('cardTemplate'),
    sentinel: document.getElementById('infiniteSentinel'),
    search: document.getElementById('searchInput'),
    cats: document.getElementById('categoryBar'),
  };
  const state = { games: [], activeCategory:'all', searchQuery:'', nextIndex:0, observer:null };

  async function fetchJSON(u){ const r = await fetch(u); return r.ok? r.json():[]; }
  function deriveCategories(list){ const s=new Set(['all']); for(const g of list) s.add(g.category||'other'); return s; }
  function renderCategories(){
    els.cats.innerHTML='';
    for(const c of state.categories){ const b=document.createElement('button'); b.className='cat-btn'+(c===state.activeCategory?' active':''); b.textContent=c; b.onclick=()=>{state.activeCategory=c; reset();}; els.cats.appendChild(b);} }
  function filter(){ const q=(state.searchQuery||'').toLowerCase(); return state.games.filter(g=>{ if(state.activeCategory!=='all'&&g.category!==state.activeCategory) return false; if(!q) return true; return g.name.toLowerCase().includes(q)||(g.description||'').toLowerCase().includes(q)||(g.category||'').toLowerCase().includes(q); }); }
  function makeCard(g){ const n=document.importNode(els.template.content,true); n.querySelector('.thumb').src=g.icon; n.querySelector('.thumb').alt=g.name; n.querySelector('.card-title').textContent=g.name; n.querySelector('.card-desc').textContent=g.description||''; n.querySelector('.card-cat').textContent=g.category||'other'; n.querySelector('.card-count').textContent=''; n.querySelector('.card').onclick=()=>open(g); return n; }
  function open(g){ const overlay=document.getElementById('playerOverlay'); overlay.hidden=false; document.getElementById('playerTitle').textContent=g.name; const frame=document.getElementById('gameFrame'); frame.src=g.url; document.getElementById('closePlayer').onclick=()=>{ overlay.hidden=true; frame.src='about:blank'; }; document.getElementById('goFullscreen').onclick=()=>{ if(!document.fullscreenElement) overlay.requestFullscreen?.(); else document.exitFullscreen?.(); }; }
  function renderBatch(list){ const end=Math.min(state.nextIndex+BATCH_SIZE,list.length); const f=document.createDocumentFragment(); for(let i=state.nextIndex;i<end;i++) f.appendChild(makeCard(list[i])); els.cards.appendChild(f); state.nextIndex=end; }
  function reset(){ const list=filter(); els.cards.innerHTML=''; state.nextIndex=0; renderBatch(list); if(state.observer) state.observer.disconnect(); const obs=new IntersectionObserver((en)=>{ if(en[0].isIntersecting && state.nextIndex<list.length) renderBatch(list); }); obs.observe(els.sentinel); state.observer=obs; }
  async function main(){ const off=await fetchJSON('/offlinegameadd.json'); state.games=off; state.categories=deriveCategories(off); renderCategories(); reset(); els.search.oninput=(e)=>{ state.searchQuery=e.target.value||''; reset(); } }
  main();
})();

