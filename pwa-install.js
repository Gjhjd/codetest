// ===========================
// PWA INSTALLATION HANDLER
// ===========================

let deferredPrompt;
let isPWAInstalled = false;

// ===========================
// CHECK IF PWA IS INSTALLED
// ===========================
function checkPWAInstalled() {
    // Check if running as PWA
    if (window.matchMedia('(display-mode: standalone)').matches || 
        window.navigator.standalone === true) {
        isPWAInstalled = true;
        return true;
    }
    
    // Check if installation was previously dismissed
    const installDismissed = localStorage.getItem('pwa-install-dismissed');
    const dismissTime = localStorage.getItem('pwa-dismiss-time');
    
    if (installDismissed === 'true' && dismissTime) {
        // Show prompt again after 7 days
        const daysPassed = (Date.now() - parseInt(dismissTime)) / (1000 * 60 * 60 * 24);
        if (daysPassed < 7) {
            return true;
        } else {
            localStorage.removeItem('pwa-install-dismissed');
            localStorage.removeItem('pwa-dismiss-time');
        }
    }
    
    return false;
}

// ===========================
// SHOW INSTALL PROMPT
// ===========================
function showInstallPrompt() {
    if (checkPWAInstalled()) return;
    
    const installPrompt = document.getElementById('pwa-install-prompt');
    if (installPrompt && deferredPrompt) {
        installPrompt.classList.remove('hidden');
    }
}

// ===========================
// HANDLE INSTALL BUTTON CLICK
// ===========================
function handleInstallClick() {
    const installPrompt = document.getElementById('pwa-install-prompt');
    
    if (!deferredPrompt) {
        console.log('Install prompt not available');
        return;
    }
    
    // Hide the prompt
    installPrompt.classList.add('hidden');
    
    // Show the install prompt
    deferredPrompt.prompt();
    
    // Wait for the user to respond to the prompt
    deferredPrompt.userChoice.then((choiceResult) => {
        if (choiceResult.outcome === 'accepted') {
            console.log('User accepted the install prompt');
            localStorage.setItem('pwa-installed', 'true');
        } else {
            console.log('User dismissed the install prompt');
        }
        deferredPrompt = null;
    });
}

// ===========================
// HANDLE DISMISS BUTTON CLICK
// ===========================
function handleDismissClick() {
    const installPrompt = document.getElementById('pwa-install-prompt');
    installPrompt.classList.add('hidden');
    
    // Save dismissal state
    localStorage.setItem('pwa-install-dismissed', 'true');
    localStorage.setItem('pwa-dismiss-time', Date.now().toString());
}

// ===========================
// REGISTER SERVICE WORKER
// ===========================
async function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        try {
            const registration = await navigator.serviceWorker.register('/service-worker.js', {
                scope: '/'
            });
            
            console.log('Service Worker registered successfully:', registration.scope);
            
            // Check for updates
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                
                newWorker.addEventListener('statechange', () => {
                    if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                        // New service worker available, show update notification
                        showUpdateNotification();
                    }
                });
            });
            
        } catch (error) {
            console.error('Service Worker registration failed:', error);
        }
    }
}

// ===========================
// SHOW UPDATE NOTIFICATION
// ===========================
function showUpdateNotification() {
    const notification = document.createElement('div');
    notification.className = 'pwa-prompt';
    notification.innerHTML = `
        <div class="pwa-prompt-content">
            <h3>🔄 Update Available</h3>
            <p>A new version of the app is available. Refresh to update.</p>
            <div class="pwa-buttons">
                <button class="btn-primary" onclick="window.location.reload()">Refresh</button>
                <button class="btn-secondary" onclick="this.closest('.pwa-prompt').remove()">Later</button>
            </div>
        </div>
    `;
    document.body.appendChild(notification);
}

// ===========================
// HANDLE APP INSTALLED
// ===========================
function handleAppInstalled() {
    console.log('PWA was installed successfully');
    isPWAInstalled = true;
    localStorage.setItem('pwa-installed', 'true');
    
    const installPrompt = document.getElementById('pwa-install-prompt');
    if (installPrompt) {
        installPrompt.classList.add('hidden');
    }
}

// ===========================
// INITIALIZE PWA
// ===========================
function initPWA() {
    // Register service worker
    registerServiceWorker();
    
    // Listen for beforeinstallprompt event
    window.addEventListener('beforeinstallprompt', (e) => {
        // Prevent the mini-infobar from appearing on mobile
        e.preventDefault();
        
        // Stash the event so it can be triggered later
        deferredPrompt = e;
        
        // Show install prompt after 5 seconds
        setTimeout(() => {
            showInstallPrompt();
        }, 5000);
    });
    
    // Listen for app installed event
    window.addEventListener('appinstalled', handleAppInstalled);
    
    // Setup install button
    const installBtn = document.getElementById('pwa-install-btn');
    const dismissBtn = document.getElementById('pwa-dismiss-btn');
    
    if (installBtn) {
        installBtn.addEventListener('click', handleInstallClick);
    }
    
    if (dismissBtn) {
        dismissBtn.addEventListener('click', handleDismissClick);
    }
    
    // iOS specific handling
    if (isIOS() && !isInStandaloneMode()) {
        showIOSInstallInstructions();
    }
}

// ===========================
// IOS DETECTION
// ===========================
function isIOS() {
    return /iphone|ipad|ipod/.test(window.navigator.userAgent.toLowerCase());
}

function isInStandaloneMode() {
    return window.navigator.standalone === true || 
           window.matchMedia('(display-mode: standalone)').matches;
}

function showIOSInstallInstructions() {
    if (localStorage.getItem('ios-install-shown') === 'true') return;
    
    setTimeout(() => {
        const iosPrompt = document.createElement('div');
        iosPrompt.className = 'pwa-prompt';
        iosPrompt.innerHTML = `
            <div class="pwa-prompt-content">
                <h3>📱 Install App</h3>
                <p>Tap the Share button <span style="font-size: 20px;">⎙</span> and then "Add to Home Screen"</p>
                <div class="pwa-buttons">
                    <button class="btn-primary" onclick="this.closest('.pwa-prompt').remove(); localStorage.setItem('ios-install-shown', 'true')">Got it</button>
                </div>
            </div>
        `;
        document.body.appendChild(iosPrompt);
    }, 6000);
}

// ===========================
// HANDLE PWA MODE QUERY PARAMS
// ===========================
function handleModeQueryParam() {
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    
    if (mode === 'online' || mode === 'offline') {
        setTimeout(() => {
            switchGameMode(mode);
        }, 500);
    }
}

// ===========================
// START PWA INITIALIZATION
// ===========================
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initPWA();
        handleModeQueryParam();
    });
} else {
    initPWA();
    handleModeQueryParam();
}

// ===========================
// HANDLE OFFLINE/ONLINE EVENTS
// ===========================
window.addEventListener('online', () => {
    console.log('App is online');
    
    // Update UI to show online status
    const offlineBanner = document.querySelector('.offline-mode-banner');
    if (offlineBanner) {
        offlineBanner.remove();
    }
});

window.addEventListener('offline', () => {
    console.log('App is offline');
    
    // Show offline message if on online games tab
    if (currentGameMode === 'online') {
        const notification = document.createElement('div');
        notification.className = 'offline-mode-banner';
        notification.innerHTML = '<p>You are offline. Switch to Offline Games to continue playing.</p>';
        
        const gamesSection = document.querySelector('.games-section');
        if (gamesSection && !document.querySelector('.offline-mode-banner')) {
            gamesSection.insertBefore(notification, gamesSection.firstChild);
        }
    }
});
