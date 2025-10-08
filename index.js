/*
  LiteArcade main index logic
  - Loads online/offline games JSON
  - Ranks by local recency then Firebase click counts
  - Search + category filters
  - Infinite scroll batching
  - In-iframe player overlay
  - PWA registration and install button
*/

(function () {
  const BATCH_SIZE = 20;
  const RECENTS_KEY = 'la_recent_clicks_v1';
  const RECENTS_EXPIRE_DAYS = 10;
  const THEME_COOKIE = 'la_theme';
  const INSTALL_COOKIE = 'la_install_dismissed';

  const els = {
    cards: document.getElementById('cardsContainer'),
    template: document.getElementById('cardTemplate'),
    sentinel: document.getElementById('infiniteSentinel'),
    search: document.getElementById('searchInput'),
    cats: document.getElementById('categoryBar'),
    overlay: document.getElementById('playerOverlay'),
    frame: document.getElementById('gameFrame'),
    frameLoader: document.getElementById('playerLoader'),
    playerTitle: document.getElementById('playerTitle'),
    closePlayer: document.getElementById('closePlayer'),
    goFullscreen: document.getElementById('goFullscreen'),
    themeToggle: document.getElementById('themeToggle'),
    installBtn: document.getElementById('installBtn'),
  };

  const state = {
    allGames: [], // unified list
    filteredGames: [],
    clickCounts: {}, // from Firebase
    categories: new Set(),
    activeCategory: 'all',
    searchQuery: '',
    nextIndex: 0,
    observer: null,
    online: navigator.onLine,
    deferredPrompt: null,
  };

  // Utilities
  function setCookie(name, value, days) {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
  }
  function getCookie(name) {
    return document.cookie.split('; ').reduce((acc, cur) => {
      const [k, v] = cur.split('=');
      return k === name ? decodeURIComponent(v) : acc;
    }, '');
  }

  function saveRecents(recents) {
    localStorage.setItem(RECENTS_KEY, JSON.stringify({ t: Date.now(), ids: recents }));
  }
  function loadRecents() {
    const raw = localStorage.getItem(RECENTS_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      const ageDays = (Date.now() - parsed.t) / 864e5;
      if (ageDays > RECENTS_EXPIRE_DAYS) {
        localStorage.removeItem(RECENTS_KEY);
        return [];
      }
      return Array.isArray(parsed.ids) ? parsed.ids : [];
    } catch {
      return [];
    }
  }

  function prioritizeAndSort(games) {
    const recents = loadRecents();
    const recentOrder = new Map(recents.map((id, idx) => [id, idx]));
    return games.slice().sort((a, b) => {
      const aRecent = recentOrder.has(a.id) ? -recentOrder.get(a.id) : -Infinity;
      const bRecent = recentOrder.has(b.id) ? -recentOrder.get(b.id) : -Infinity;
      if (aRecent !== bRecent) return bRecent - aRecent;
      const aClicks = state.clickCounts[a.id] || 0;
      const bClicks = state.clickCounts[b.id] || 0;
      if (aClicks !== bClicks) return bClicks - aClicks;
      return a.name.localeCompare(b.name);
    });
  }

  // Firebase v7.20.0 init (optional)
  function initFirebase() {
    return new Promise((resolve) => {
      const appSrc = 'https://www.gstatic.com/firebasejs/7.20.0/firebase-app.js';
      const dbSrc = 'https://www.gstatic.com/firebasejs/7.20.0/firebase-database.js';
      const s1 = document.createElement('script'); s1.src = appSrc;
      const s2 = document.createElement('script'); s2.src = dbSrc;
      s1.onload = () => document.head.appendChild(s2);
      s2.onload = () => {
        try {
          // Replace with your Firebase config
          const cfg = window.LITEARCADE_FIREBASE_CONFIG;
          if (!cfg) { resolve(null); return; }
          if (!firebase.apps.length) firebase.initializeApp(cfg);
          resolve(firebase.database());
        } catch (e) { resolve(null); }
      };
      document.head.appendChild(s1);
    });
  }

  let db = null;
  async function setupFirebase() {
    db = await initFirebase();
    if (!db) return;
    // Read click counts once (no live listeners needed for simplicity)
    try {
      const snap = await db.ref('clickCounts').once('value');
      state.clickCounts = snap.val() || {};
    } catch {}
  }

  function recordClick(game) {
    // local recents
    const recents = loadRecents();
    const existingIndex = recents.indexOf(game.id);
    if (existingIndex !== -1) recents.splice(existingIndex, 1);
    recents.unshift(game.id);
    saveRecents(recents.slice(0, 50));
    // firebase count
    if (!db) return;
    try {
      const ref = db.ref(`clickCounts/${game.id}`);
      ref.transaction((val) => (val || 0) + 1).then(() => {
        state.clickCounts[game.id] = (state.clickCounts[game.id] || 0) + 1;
      });
    } catch {}
  }

  // Data loading
  async function fetchJSON(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed ' + url);
    return await res.json();
  }

  function deriveCategories(list) {
    state.categories = new Set(['all']);
    for (const g of list) state.categories.add(g.category || 'other');
  }

  function renderCategories() {
    const cats = Array.from(state.categories);
    els.cats.innerHTML = '';
    cats.forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'cat-btn' + (c === state.activeCategory ? ' active' : '');
      btn.textContent = c;
      btn.addEventListener('click', () => {
        state.activeCategory = c; resetAndRender();
      });
      els.cats.appendChild(btn);
    });
  }

  function filterGames() {
    const q = state.searchQuery.trim().toLowerCase();
    state.filteredGames = state.allGames.filter((g) => {
      if (state.activeCategory !== 'all' && g.category !== state.activeCategory) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q)
      );
    });
    state.filteredGames = prioritizeAndSort(state.filteredGames);
  }

  function makeCard(game) {
    const node = document.importNode(els.template.content, true);
    const article = node.querySelector('.card');
    const img = node.querySelector('.thumb');
    const title = node.querySelector('.card-title');
    const desc = node.querySelector('.card-desc');
    const cat = node.querySelector('.card-cat');
    const count = node.querySelector('.card-count');
    img.src = game.icon; img.alt = game.name;
    title.textContent = game.name;
    desc.textContent = game.description || '';
    cat.textContent = game.category || 'other';
    count.textContent = String(state.clickCounts[game.id] || 0);
    const open = () => openPlayer(game);
    article.addEventListener('click', open);
    article.addEventListener('keypress', (e) => { if (e.key === 'Enter') open(); });
    return node;
  }

  function renderNextBatch() {
    const end = Math.min(state.nextIndex + BATCH_SIZE, state.filteredGames.length);
    const frag = document.createDocumentFragment();
    for (let i = state.nextIndex; i < end; i++) frag.appendChild(makeCard(state.filteredGames[i]));
    els.cards.appendChild(frag);
    state.nextIndex = end;
  }

  function resetAndRender() {
    state.nextIndex = 0;
    filterGames();
    els.cards.innerHTML = '';
    renderNextBatch();
  }

  function attachInfiniteScroll() {
    if (state.observer) state.observer.disconnect();
    state.observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          if (state.nextIndex < state.filteredGames.length) {
            renderNextBatch();
          }
        }
      }
    });
    state.observer.observe(els.sentinel);
  }

  function resolveUrlForGame(game) {
    if (!state.online) {
      // Offline: prefer bundled offline URLs if available
      if (game.offlineUrl) return game.offlineUrl;
    }
    return game.url || game.offlineUrl || game.icon;
  }

  function openPlayer(game) {
    els.playerTitle.textContent = game.name;
    els.overlay.hidden = false;
    els.frame.style.visibility = 'hidden';
    els.frameLoader.style.display = 'block';
    const src = resolveUrlForGame(game);
    els.frame.src = src;
    const onLoad = () => {
      els.frame.style.visibility = 'visible';
      els.frameLoader.style.display = 'none';
      els.frame.removeEventListener('load', onLoad);
    };
    els.frame.addEventListener('load', onLoad);
    recordClick(game);
  }

  function closePlayer() {
    els.overlay.hidden = true;
    els.frame.src = 'about:blank';
  }

  function toggleFullscreen() {
    const el = document.fullscreenElement ? document : els.overlay;
    if (!document.fullscreenElement) {
      (els.overlay.requestFullscreen && els.overlay.requestFullscreen()).catch(() => {});
    } else {
      (document.exitFullscreen && document.exitFullscreen()).catch(() => {});
    }
  }

  function initTheme() {
    const saved = getCookie(THEME_COOKIE);
    if (saved) document.documentElement.dataset.theme = saved;
    els.themeToggle?.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = current;
      setCookie(THEME_COOKIE, current, 365);
    });
  }

  function initPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      const dismissed = getCookie(INSTALL_COOKIE) === '1';
      if (dismissed) return;
      e.preventDefault();
      state.deferredPrompt = e;
      els.installBtn.hidden = false;
    });
    els.installBtn?.addEventListener('click', async () => {
      if (!state.deferredPrompt) return;
      state.deferredPrompt.prompt();
      const { outcome } = await state.deferredPrompt.userChoice;
      if (outcome === 'dismissed') setCookie(INSTALL_COOKIE, '1', 30);
      els.installBtn.hidden = true;
      state.deferredPrompt = null;
    });
  }

  function attachNetHandlers() {
    window.addEventListener('online', () => { state.online = true; resetAndRender(); });
    window.addEventListener('offline', () => { state.online = false; resetAndRender(); });
  }

  async function loadData() {
    const [online, offline] = await Promise.all([
      fetchJSON('/onlinegameadd.json').catch(() => []),
      fetchJSON('/offlinegameadd.json').catch(() => []),
    ]);
    // Normalize; attach offlineUrl for offline entries
    const offNorm = offline.map((g) => ({ ...g, offlineUrl: g.url }));
    state.allGames = [...online, ...offNorm];
    deriveCategories(state.allGames);
  }

  function wireUI() {
    els.search?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value || '';
      resetAndRender();
    });
    els.closePlayer?.addEventListener('click', closePlayer);
    els.goFullscreen?.addEventListener('click', toggleFullscreen);
  }

  async function main() {
    initTheme();
    initPWA();
    attachNetHandlers();
    wireUI();
    await setupFirebase();
    await loadData();
    renderCategories();
    resetAndRender();
    attachInfiniteScroll();
  }

  main();
})();

