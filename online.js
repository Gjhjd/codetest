(function(){
  // Delegate to index logic but limit to online entries only
  // Simpler: reuse index.js patterns but scoped
  const BATCH_SIZE = 20;
  const RECENTS_KEY = 'la_recent_clicks_v1';

  const els = {
    cards: document.getElementById('cardsContainer'),
    template: document.getElementById('cardTemplate'),
    sentinel: document.getElementById('infiniteSentinel'),
    search: document.getElementById('searchInput'),
    cats: document.getElementById('categoryBar'),
    overlay: document.getElementById('playerOverlay'),
    frame: document.getElementById('gameFrame'),
    playerTitle: document.getElementById('playerTitle'),
    closePlayer: document.getElementById('closePlayer'),
    goFullscreen: document.getElementById('goFullscreen'),
  };

  const state = {
    games: [],
    clickCounts: {},
    categories: new Set(),
    activeCategory: 'all',
    searchQuery: '',
    nextIndex: 0,
    observer: null,
  };

  function loadRecents(){
    try { const p = JSON.parse(localStorage.getItem(RECENTS_KEY)||'{}'); return p.ids||[]; } catch { return []; }
  }
  function prioritizeAndSort(list){
    const recent = new Map(loadRecents().map((id, i) => [id, i]));
    return list.slice().sort((a,b)=>{
      const ar = recent.has(a.id) ? -recent.get(a.id): -Infinity;
      const br = recent.has(b.id) ? -recent.get(b.id): -Infinity;
      if (ar!==br) return br-ar;
      const ac = state.clickCounts[a.id]||0; const bc = state.clickCounts[b.id]||0; if (ac!==bc) return bc-ac;
      return a.name.localeCompare(b.name);
    });
  }

  async function fetchJSON(url){ const r = await fetch(url); return r.ok? r.json():[]; }

  function deriveCategories(list){
    state.categories = new Set(['all']);
    for (const g of list) state.categories.add(g.category||'other');
  }

  function renderCategories(){
    els.cats.innerHTML = '';
    for (const c of state.categories){
      const btn = document.createElement('button');
      btn.className = 'cat-btn' + (c===state.activeCategory ? ' active':'');
      btn.textContent = c;
      btn.onclick = ()=>{ state.activeCategory=c; reset(); };
      els.cats.appendChild(btn);
    }
  }

  function filter(){
    const q = (state.searchQuery||'').toLowerCase();
    let list = state.games.filter(g=>{
      if (state.activeCategory!=='all' && g.category!==state.activeCategory) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q) || (g.description||'').toLowerCase().includes(q) || (g.category||'').toLowerCase().includes(q);
    });
    return prioritizeAndSort(list);
  }

  function makeCard(g){
    const node = document.importNode(els.template.content, true);
    node.querySelector('.thumb').src = g.icon;
    node.querySelector('.thumb').alt = g.name;
    node.querySelector('.card-title').textContent = g.name;
    node.querySelector('.card-desc').textContent = g.description||'';
    node.querySelector('.card-cat').textContent = g.category||'other';
    node.querySelector('.card-count').textContent = String(state.clickCounts[g.id]||0);
    node.querySelector('.card').onclick = ()=>open(g);
    return node;
  }

  function open(g){
    document.getElementById('playerOverlay').hidden = false;
    document.getElementById('playerTitle').textContent = g.name;
    const frame = document.getElementById('gameFrame');
    frame.src = g.url;
  }

  function close(){ document.getElementById('playerOverlay').hidden = true; document.getElementById('gameFrame').src='about:blank'; }

  function renderBatch(list){
    const end = Math.min(state.nextIndex + BATCH_SIZE, list.length);
    const frag = document.createDocumentFragment();
    for (let i=state.nextIndex;i<end;i++) frag.appendChild(makeCard(list[i]));
    els.cards.appendChild(frag);
    state.nextIndex = end;
  }

  function reset(){
    const list = filter();
    els.cards.innerHTML='';
    state.nextIndex = 0;
    renderBatch(list);
    if (state.observer) state.observer.disconnect();
    const obs = new IntersectionObserver((entries)=>{ if (entries[0].isIntersecting && state.nextIndex < list.length) renderBatch(list); });
    obs.observe(els.sentinel); state.observer = obs;
  }

  async function main(){
    const online = await fetchJSON('/onlinegameadd.json');
    state.games = online;
    deriveCategories(state.games);
    renderCategories();
    reset();
    els.search.oninput = (e)=>{ state.searchQuery = e.target.value || ''; reset(); };
    document.getElementById('closePlayer').onclick = close;
    document.getElementById('goFullscreen').onclick = ()=>{ const overlay=document.getElementById('playerOverlay'); if (!document.fullscreenElement) overlay.requestFullscreen?.(); else document.exitFullscreen?.(); };
  }
  main();
})();

