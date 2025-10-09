// ===========================
// ONLINE GAMES MANAGEMENT
// ===========================

let onlineGamesData = [];

// ===========================
// LOAD ONLINE GAMES FROM JSON
// ===========================
async function loadOnlineGames() {
    try {
        showLoadingIndicator();
        
        const response = await fetch('onlinegameadd.json');
        
        if (!response.ok) {
            throw new Error('Failed to load online games');
        }
        
        const data = await response.json();
        onlineGamesData = Array.isArray(data) ? data : [data];
        
        // Set global games array
        allGames = onlineGamesData;
        
        // Extract and render categories
        const categories = extractCategories(allGames);
        renderCategories(categories);
        
        // Apply filters and display games
        applyFilters();
        
        // Display recently played
        displayRecentlyPlayed();
        
        hideLoadingIndicator();
        
    } catch (error) {
        console.error('Error loading online games:', error);
        hideLoadingIndicator();
        showOnlineError();
    }
}

// ===========================
// ERROR HANDLING
// ===========================
function showOnlineError() {
    const gamesGrid = document.getElementById('games-grid');
    gamesGrid.innerHTML = `
        <div class="network-error" style="grid-column: 1/-1;">
            <p>Unable to load online games. Please check your connection and try again.</p>
        </div>
    `;
}

// ===========================
// CACHE ONLINE GAMES DATA
// ===========================
function cacheOnlineGamesData() {
    if (onlineGamesData.length > 0) {
        try {
            localStorage.setItem('cachedOnlineGames', JSON.stringify(onlineGamesData));
            localStorage.setItem('onlineGamesCacheTime', Date.now().toString());
        } catch (error) {
            console.error('Error caching online games:', error);
        }
    }
}

// ===========================
// LOAD FROM CACHE IF OFFLINE
// ===========================
function loadCachedOnlineGames() {
    try {
        const cached = localStorage.getItem('cachedOnlineGames');
        const cacheTime = localStorage.getItem('onlineGamesCacheTime');
        
        if (!cached) return false;
        
        // Check if cache is still valid (24 hours)
        if (cacheTime) {
            const hoursPassed = (Date.now() - parseInt(cacheTime)) / (1000 * 60 * 60);
            if (hoursPassed > 24) {
                localStorage.removeItem('cachedOnlineGames');
                localStorage.removeItem('onlineGamesCacheTime');
                return false;
            }
        }
        
        onlineGamesData = JSON.parse(cached);
        allGames = onlineGamesData;
        
        const categories = extractCategories(allGames);
        renderCategories(categories);
        applyFilters();
        displayRecentlyPlayed();
        
        // Show cached data notice
        showCachedDataNotice();
        
        return true;
    } catch (error) {
        console.error('Error loading cached games:', error);
        return false;
    }
}

function showCachedDataNotice() {
    const gamesGrid = document.getElementById('games-grid');
    const notice = document.createElement('div');
    notice.className = 'network-error';
    notice.style.gridColumn = '1/-1';
    notice.innerHTML = '<p>⚠️ Showing cached data. Connect to internet for latest games.</p>';
    gamesGrid.insertBefore(notice, gamesGrid.firstChild);
}

// ===========================
// SEARCH ONLINE GAMES
// ===========================
function searchOnlineGames(query) {
    const searchResults = onlineGamesData.filter(game => 
        game.name.toLowerCase().includes(query.toLowerCase()) ||
        game.description.toLowerCase().includes(query.toLowerCase()) ||
        game.category?.toLowerCase().includes(query.toLowerCase())
    );
    return searchResults;
}

// ===========================
// SORT ONLINE GAMES
// ===========================
function sortOnlineGames(sortBy = 'name') {
    switch (sortBy) {
        case 'name':
            return [...onlineGamesData].sort((a, b) => a.name.localeCompare(b.name));
        case 'category':
            return [...onlineGamesData].sort((a, b) => 
                (a.category || '').localeCompare(b.category || ''));
        default:
            return onlineGamesData;
    }
}

// ===========================
// ONLINE GAME UTILITIES
// ===========================
function getOnlineGameById(id) {
    return onlineGamesData.find(game => game.id === id);
}

function getOnlineGamesByCategory(category) {
    if (category === 'all') return onlineGamesData;
    return onlineGamesData.filter(game => 
        game.category?.toLowerCase() === category.toLowerCase()
    );
}

// ===========================
// PREFETCH GAME ICONS
// ===========================
function prefetchGameIcons() {
    onlineGamesData.slice(0, 10).forEach(game => {
        const img = new Image();
        img.src = game.icon;
    });
}

// Auto-cache online games when loaded
window.addEventListener('load', () => {
    if (currentGameMode === 'online' && navigator.onLine) {
        setTimeout(() => {
            cacheOnlineGamesData();
            prefetchGameIcons();
        }, 1000);
    }
});
