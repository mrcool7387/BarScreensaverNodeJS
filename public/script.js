let lastData = null;
let lastFetchTime = 0;
let lastBarUpdate = 0;
const FETCH_INTERVAL = 2000; 
const BAR_SPEED = 0.05; // Kleiner = Langsamer/Smoother (vorher 0.15)

const viz = document.getElementById('viz');
const consoleContent = document.getElementById('console-content');

// Erstelle 60 Bars
const bars = Array.from({ length: 60 }, () => {
    const b = document.createElement('div');
    b.className = 'bar flex-1 bg-orange-500 rounded-full';
    b.style.height = '4px';
    // Startwert setzen für Interpolation
    b.dataset.target = "4";
    viz.appendChild(b);
    return b;
});

function log(msg, type = 'info') {
    const time = new Date().toLocaleTimeString('de-DE', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const colors = {
        info: 'text-blue-400',
        warn: 'text-yellow-500',
        error: 'text-red-500',
        success: 'text-green-400'
    };
    
    const entry = document.createElement('div');
    entry.className = `${colors[type]} mb-1`;
    entry.innerHTML = `<span class="text-gray-400">[${time}]</span> ${msg}`;
    
    consoleContent.prepend(entry);
    if (consoleContent.children.length > 5) {
        consoleContent.lastChild.remove();
    }
}

async function fetchSpotifyData() {
    try {
        const res = await fetch('/api/now-playing');
        if (res.status === 401) {
            log("Fehler: Auth erforderlich", "error");
            window.location.href = '/login';
            return;
        }
        const data = await res.json();
        
        if (!lastData || (data.playing && lastData.title !== data.title)) {
            log(`Track: ${data.title}`, "success");
        }
        
        lastData = data;
    } catch (e) {
        log("API-Verbindungsfehler", "error");
    }
}

function animate() {
    const now = Date.now();
    const player = document.getElementById('player');

    // 1. Daten holen
    if (now - lastFetchTime > FETCH_INTERVAL) {
        lastFetchTime = now;
        fetchSpotifyData();
    }

    // 2. Balken-Logik
    if (lastData && lastData.playing) {
        player.style.opacity = "1";
        document.getElementById('title').innerText = lastData.title;
        document.getElementById('artist').innerText = lastData.artist;

        if (lastData.is_ad) {
            bars.forEach(b => {
                b.style.height = '10px';
                b.style.backgroundColor = '#ef4444';
            });
            document.getElementById('art').style.filter = "grayscale(1)";
        } else {
            document.getElementById('art').src = lastData.album_art;
            document.getElementById('art').style.filter = "none";
            
            // Nur alle 100ms einen neuen Zielwert für die Bars würfeln (bremst die Hektik)
            const shouldUpdateTarget = now - lastBarUpdate > 100;
            if (shouldUpdateTarget) lastBarUpdate = now;

            bars.forEach(b => {
                if (shouldUpdateTarget) {
                    b.dataset.target = (Math.random() * 220 + 10).toString();
                }

                const currentHeight = parseFloat(b.style.height) || 4;
                const targetHeight = parseFloat(b.dataset.target);
                
                // Interpolation für flüssige, langsame Bewegung
                const smoothedHeight = currentHeight + (targetHeight - currentHeight) * BAR_SPEED;
                
                b.style.height = `${smoothedHeight}px`;
                b.style.backgroundColor = '#f97316';
            });
        }
    } else {
        player.style.opacity = "0";
        bars.forEach(b => {
            const currentHeight = parseFloat(b.style.height) || 2;
            const smoothedHeight = currentHeight + (2 - currentHeight) * 0.1;
            b.style.height = `${smoothedHeight}px`;
            b.style.backgroundColor = '#222';
        });
    }

    // 3. Uhrzeit
    const timeNow = new Date();
    document.getElementById('clock').innerText = timeNow.toLocaleTimeString('de-DE');
    document.getElementById('date').innerText = timeNow.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

    requestAnimationFrame(animate);
}

log("System-Bootvorgang...", "info");
log("Verbinde mit Spotify...", "info");
requestAnimationFrame(animate);