// ===========================
// GLOBAL VARIABLES & CONFIG
// ===========================
const CACHE_EXPIRY_DAYS = 10;
const GAMES_PER_PAGE = 20;
let currentGameMode = 'online';
let currentCategory = 'all';
let currentSearchTerm = '';
let allGames = [];
let filteredGames = [];
let displayedGamesCount = 0;
let isOnline = navigator.onLine;

// ===========================
// THEME MANAGEMENT
// ===========================
function initializeTheme() {
    const savedTheme = getCookie('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    setCookie('theme', newTheme, 365);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    const themeIcon = document.querySelector('.theme-icon');
    if (themeIcon) {
        themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
    }
}

// ===========================
// COOKIE MANAGEMENT
// ===========================
function setCookie(name, value, days) {
    const expires = new Date();
    expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
}

function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
}

// ===========================
// LOCALSTORAGE MANAGEMENT
// ===========================
function savePlayedGame(game) {
    const playedGames = getPlayedGames();
    const gameData = {
        id: game.id,
        name: game.name,
        description: game.description,
        url: game.url,
        icon: game.icon,
        category: game.category,
        mode: currentGameMode,
        playedAt: Date.now()
    };

    // Remove if already exists
    const filteredGames = playedGames.filter(g => g.id !== game.id || g.mode !== currentGameMode);
    
    // Add to beginning
    filteredGames.unshift(gameData);
    
    // Keep only last 20 games
    const recentGames = filteredGames.slice(0, 20);
    
    localStorage.setItem('playedGames', JSON.stringify(recentGames));
}

function getPlayedGames() {
    try {
        const played = localStorage.getItem('playedGames');
        if (!played) return [];
        
        const games = JSON.parse(played);
        
        // Check if cache is expired (10 days)
        const cacheTime = localStorage.getItem('cacheTime');
        if (cacheTime) {
            const daysPassed = (Date.now() - parseInt(cacheTime)) / (1000 * 60 * 60 * 24);
            if (daysPassed > CACHE_EXPIRY_DAYS) {
                clearPlayedGamesCache();
                return [];
            }
        } else {
            localStorage.setItem('cacheTime', Date.now().toString());
        }
        
        return games;
    } catch (error) {
        console.error('Error getting played games:', error);
        return [];
    }
}

function clearPlayedGamesCache() {
    localStorage.removeItem('playedGames');
    localStorage.setItem('cacheTime', Date.now().toString());
}

// ===========================
// CONNECTION STATUS
// ===========================
function updateConnectionStatus() {
    isOnline = navigator.onLine;
    const statusElement = document.getElementById('connection-status');
    const statusText = statusElement.querySelector('.status-text');
    
    if (isOnline) {
        statusElement.classList.remove('offline');
        statusText.textContent = 'Online';
    } else {
        statusElement.classList.add('offline');
        statusText.textContent = 'Offline';
        
        // Switch to offline mode if online
        if (currentGameMode === 'online') {
            switchGameMode('offline');
        }
    }
}

// ===========================
// GAME MODE SWITCHING
// ===========================
function switchGameMode(mode) {
    currentGameMode = mode;
    
    // Update active tab
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.mode === mode) {
            btn.classList.add('active');
        }
    });
    
    // Reset and load games
    displayedGamesCount = 0;
    document.getElementById('games-grid').innerHTML = '';
    
    if (mode === 'online') {
        loadOnlineGames();
    } else {
        loadOfflineGames();
    }
}

// ===========================
// CATEGORY MANAGEMENT
// ===========================
function extractCategories(games) {
    const categories = new Set(['all']);
    games.forEach(game => {
        if (game.category) {
            categories.add(game.category.toLowerCase());
        }
    });
    return Array.from(categories);
}

function renderCategories(categories) {
    const container = document.getElementById('category-container');
    container.innerHTML = '';
    
    categories.forEach(category => {
        const btn = document.createElement('button');
        btn.className = 'category-btn';
        if (category === 'all') btn.classList.add('active');
        btn.dataset.category = category;
        btn.textContent = category.charAt(0).toUpperCase() + category.slice(1);
        btn.onclick = () => filterByCategory(category);
        container.appendChild(btn);
    });
}

function filterByCategory(category) {
    currentCategory = category;
    
    // Update active button
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.category === category) {
            btn.classList.add('active');
        }
    });
    
    applyFilters();
}

// ===========================
// SEARCH FUNCTIONALITY
// ===========================
function setupSearch() {
    const searchInput = document.getElementById('search-input');
    let debounceTimer;
    
    searchInput.addEventListener('input', (e) => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            currentSearchTerm = e.target.value.toLowerCase();
            applyFilters();
        }, 300);
    });
}

// ===========================
// FILTER & DISPLAY GAMES
// ===========================
function applyFilters() {
    filteredGames = allGames.filter(game => {
        const matchesCategory = currentCategory === 'all' || 
                               game.category?.toLowerCase() === currentCategory;
        const matchesSearch = !currentSearchTerm || 
                             game.name.toLowerCase().includes(currentSearchTerm) ||
                             game.description.toLowerCase().includes(currentSearchTerm);
        return matchesCategory && matchesSearch;
    });
    
    // Reset display
    displayedGamesCount = 0;
    document.getElementById('games-grid').innerHTML = '';
    
    if (filteredGames.length === 0) {
        showNoGamesMessage();
    } else {
        hideNoGamesMessage();
        loadMoreGames();
    }
}

// ===========================
// GAME CARD RENDERING
// ===========================
function createGameCard(game, isRecent = false) {
    const card = document.createElement('div');
    card.className = `game-card ${currentGameMode}-game`;
    if (isRecent) card.classList.add('featured');
    
    card.innerHTML = `
        <img class="game-card-image" 
             data-src="${game.icon}" 
             alt="${game.name}"
             src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='250' height='180'%3E%3Crect fill='%23ddd' width='250' height='180'/%3E%3C/svg%3E">
        <div class="game-card-content">
            <h3 class="game-card-title">${game.name}</h3>
            <p class="game-card-description">${game.description}</p>
            <span class="game-card-category">${game.category || 'Game'}</span>
        </div>
    `;
    
    card.onclick = () => openGame(game);
    
    return card;
}

function loadMoreGames() {
    const gamesGrid = document.getElementById('games-grid');
    const endIndex = Math.min(displayedGamesCount + GAMES_PER_PAGE, filteredGames.length);
    
    for (let i = displayedGamesCount; i < endIndex; i++) {
        const card = createGameCard(filteredGames[i]);
        gamesGrid.appendChild(card);
    }
    
    displayedGamesCount = endIndex;
    
    // Lazy load images
    lazyLoadImages();
    
    // Hide loading indicator if all games loaded
    if (displayedGamesCount >= filteredGames.length) {
        hideLoadingIndicator();
    }
}

// ===========================
// LAZY LOADING
// ===========================
function lazyLoadImages() {
    const images = document.querySelectorAll('img[data-src]');
    
    const imageObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const img = entry.target;
                img.src = img.dataset.src;
                img.removeAttribute('data-src');
                observer.unobserve(img);
            }
        });
    });
    
    images.forEach(img => imageObserver.observe(img));
}

// ===========================
// INFINITE SCROLL
// ===========================
function setupInfiniteScroll() {
    let isLoading = false;
    
    window.addEventListener('scroll', () => {
        if (isLoading) return;
        
        const scrollPosition = window.innerHeight + window.scrollY;
        const threshold = document.documentElement.scrollHeight - 500;
        
        if (scrollPosition >= threshold && displayedGamesCount < filteredGames.length) {
            isLoading = true;
            showLoadingIndicator();
            
            setTimeout(() => {
                loadMoreGames();
                isLoading = false;
            }, 500);
        }
    });
}

// ===========================
// RECENTLY PLAYED GAMES
// ===========================
function displayRecentlyPlayed() {
    const playedGames = getPlayedGames().filter(g => g.mode === currentGameMode);
    const recentSection = document.getElementById('recent-games-section');
    const recentGrid = document.getElementById('recent-games-grid');
    
    if (playedGames.length === 0) {
        recentSection.classList.add('hidden');
        return;
    }
    
    recentSection.classList.remove('hidden');
    recentGrid.innerHTML = '';
    
    playedGames.slice(0, 6).forEach(game => {
        const card = createGameCard(game, true);
        recentGrid.appendChild(card);
    });
    
    lazyLoadImages();
}

// ===========================
// GAME VIEWER (FULLSCREEN)
// ===========================
function openGame(game) {
    const viewer = document.getElementById('game-viewer');
    const iframe = document.getElementById('game-iframe');
    const title = document.getElementById('game-viewer-title');
    
    viewer.classList.remove('hidden');
    title.textContent = game.name;
    iframe.src = game.url;
    
    // Save to played games
    savePlayedGame(game);
    
    // Prevent body scroll
    document.body.style.overflow = 'hidden';
}

function closeGame() {
    const viewer = document.getElementById('game-viewer');
    const iframe = document.getElementById('game-iframe');
    
    viewer.classList.add('hidden');
    iframe.src = '';
    
    // Restore body scroll
    document.body.style.overflow = '';
    
    // Refresh recently played
    displayRecentlyPlayed();
}

function toggleFullscreen() {
    const iframe = document.getElementById('game-iframe');
    
    if (!document.fullscreenElement) {
        if (iframe.requestFullscreen) {
            iframe.requestFullscreen();
        } else if (iframe.webkitRequestFullscreen) {
            iframe.webkitRequestFullscreen();
        } else if (iframe.msRequestFullscreen) {
            iframe.msRequestFullscreen();
        }
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    }
}

// ===========================
// UI HELPERS
// ===========================
function showLoadingIndicator() {
    document.getElementById('loading-indicator').classList.remove('hidden');
}

function hideLoadingIndicator() {
    document.getElementById('loading-indicator').classList.add('hidden');
}

function showNoGamesMessage() {
    document.getElementById('no-games-message').classList.remove('hidden');
}

function hideNoGamesMessage() {
    document.getElementById('no-games-message').classList.add('hidden');
}

// ===========================
// EVENT LISTENERS
// ===========================
function setupEventListeners() {
    // Theme toggle
    document.getElementById('theme-toggle').addEventListener('click', toggleTheme);
    
    // Game mode tabs
    document.getElementById('online-tab').addEventListener('click', () => {
        if (isOnline || currentGameMode === 'offline') {
            switchGameMode('online');
        }
    });
    
    document.getElementById('offline-tab').addEventListener('click', () => {
        switchGameMode('offline');
    });
    
    // Game viewer controls
    document.getElementById('close-game-btn').addEventListener('click', closeGame);
    document.getElementById('fullscreen-btn').addEventListener('click', toggleFullscreen);
    
    // Connection status
    window.addEventListener('online', updateConnectionStatus);
    window.addEventListener('offline', updateConnectionStatus);
    
    // Close game viewer on ESC key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            const viewer = document.getElementById('game-viewer');
            if (!viewer.classList.contains('hidden')) {
                closeGame();
            }
        }
    });
}

// ===========================
// INITIALIZATION
// ===========================
function init() {
    initializeTheme();
    setupEventListeners();
    setupSearch();
    setupInfiniteScroll();
    updateConnectionStatus();
    
    // Load initial games based on connection
    if (isOnline) {
        switchGameMode('online');
    } else {
        switchGameMode('offline');
    }
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
