// ===========================
// OFFLINE GAMES MANAGEMENT
// ===========================

let offlineGamesData = [];

// ===========================
// LOAD OFFLINE GAMES FROM JSON
// ===========================
async function loadOfflineGames() {
    try {
        showLoadingIndicator();
        
        const response = await fetch('offlinegameadd.json');
        
        if (!response.ok) {
            throw new Error('Failed to load offline games');
        }
        
        const data = await response.json();
        offlineGamesData = Array.isArray(data) ? data : [data];
        
        // Set global games array
        allGames = offlineGamesData;
        
        // Extract and render categories
        const categories = extractCategories(allGames);
        renderCategories(categories);
        
        // Apply filters and display games
        applyFilters();
        
        // Display recently played
        displayRecentlyPlayed();
        
        // Show offline mode banner if offline
        if (!navigator.onLine) {
            showOfflineModeBanner();
        }
        
        hideLoadingIndicator();
        
    } catch (error) {
        console.error('Error loading offline games:', error);
        hideLoadingIndicator();
        showOfflineError();
    }
}

// ===========================
// OFFLINE MODE BANNER
// ===========================
function showOfflineModeBanner() {
    const gamesSection = document.querySelector('.games-section');
    const existingBanner = document.querySelector('.offline-mode-banner');
    
    if (existingBanner) return;
    
    const banner = document.createElement('div');
    banner.className = 'offline-mode-banner';
    banner.innerHTML = '<p>You are offline. Playing cached offline games.</p>';
    gamesSection.insertBefore(banner, gamesSection.firstChild);
}

// ===========================
// ERROR HANDLING
// ===========================
function showOfflineError() {
    const gamesGrid = document.getElementById('games-grid');
    
    if (navigator.onLine) {
        gamesGrid.innerHTML = `
            <div class="offline-empty-state" style="grid-column: 1/-1;">
                <h3>No Offline Games Available</h3>
                <p>Offline games will be automatically cached when you browse them online.</p>
            </div>
        `;
    } else {
        gamesGrid.innerHTML = `
            <div class="offline-empty-state" style="grid-column: 1/-1;">
                <h3>No Cached Games Found</h3>
                <p>Please connect to the internet to download offline games first.</p>
            </div>
        `;
    }
}

// ===========================
// CACHE OFFLINE GAMES
// ===========================
function cacheOfflineGamesData() {
    if (offlineGamesData.length > 0) {
        try {
            localStorage.setItem('cachedOfflineGames', JSON.stringify(offlineGamesData));
            localStorage.setItem('offlineGamesCacheTime', Date.now().toString());
        } catch (error) {
            console.error('Error caching offline games:', error);
        }
    }
}

// ===========================
// LOAD CACHED OFFLINE GAMES
// ===========================
function loadCachedOfflineGames() {
    try {
        const cached = localStorage.getItem('cachedOfflineGames');
        
        if (!cached) return false;
        
        offlineGamesData = JSON.parse(cached);
        allGames = offlineGamesData;
        
        const categories = extractCategories(allGames);
        renderCategories(categories);
        applyFilters();
        displayRecentlyPlayed();
        
        if (!navigator.onLine) {
            showOfflineModeBanner();
        }
        
        return true;
    } catch (error) {
        console.error('Error loading cached offline games:', error);
        return false;
    }
}

// ===========================
// CHECK IF GAME IS CACHED
// ===========================
function isGameCached(gameUrl) {
    // This is a placeholder - actual implementation would check service worker cache
    return true; // Assume all offline games in JSON are cached
}

// ===========================
// SEARCH OFFLINE GAMES
// ===========================
function searchOfflineGames(query) {
    const searchResults = offlineGamesData.filter(game => 
        game.name.toLowerCase().includes(query.toLowerCase()) ||
        game.description.toLowerCase().includes(query.toLowerCase()) ||
        game.category?.toLowerCase().includes(query.toLowerCase())
    );
    return searchResults;
}

// ===========================
// SORT OFFLINE GAMES
// ===========================
function sortOfflineGames(sortBy = 'name') {
    switch (sortBy) {
        case 'name':
            return [...offlineGamesData].sort((a, b) => a.name.localeCompare(b.name));
        case 'category':
            return [...offlineGamesData].sort((a, b) => 
                (a.category || '').localeCompare(b.category || ''));
        default:
            return offlineGamesData;
    }
}

// ===========================
// OFFLINE GAME UTILITIES
// ===========================
function getOfflineGameById(id) {
    return offlineGamesData.find(game => game.id === id);
}

function getOfflineGamesByCategory(category) {
    if (category === 'all') return offlineGamesData;
    return offlineGamesData.filter(game => 
        game.category?.toLowerCase() === category.toLowerCase()
    );
}

// ===========================
// SHOW STORAGE INFO
// ===========================
function showStorageInfo() {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
        navigator.storage.estimate().then(estimate => {
            const used = (estimate.usage / (1024 * 1024)).toFixed(2);
            const quota = (estimate.quota / (1024 * 1024)).toFixed(2);
            
            const gamesSection = document.querySelector('.games-section');
            const storageInfo = document.createElement('div');
            storageInfo.className = 'storage-info';
            storageInfo.innerHTML = `
                <span class="storage-info-text">
                    Cached Data: <span class="storage-info-value">${used} MB</span>
                </span>
                <span class="storage-info-text">
                    Available: <span class="storage-info-value">${quota} MB</span>
                </span>
            `;
            gamesSection.insertBefore(storageInfo, gamesSection.firstChild);
        });
    }
}

// ===========================
// AUTO-CACHE OFFLINE GAMES
// ===========================
window.addEventListener('load', () => {
    // Cache offline games data for offline access
    if (navigator.onLine) {
        setTimeout(() => {
            fetch('offlinegameadd.json')
                .then(res => res.json())
                .then(data => {
                    localStorage.setItem('cachedOfflineGames', JSON.stringify(data));
                    localStorage.setItem('offlineGamesCacheTime', Date.now().toString());
                })
                .catch(err => console.error('Error pre-caching offline games:', err));
        }, 2000);
    }
});

// ===========================
// HANDLE OFFLINE MODE SWITCH
// ===========================
window.addEventListener('offline', () => {
    if (currentGameMode === 'offline') {
        // Try to load cached data
        if (!loadCachedOfflineGames()) {
            showOfflineError();
        }
    }
});
