let lastData = null;
let lastFetchTime = 0;
let lastBarUpdate = 0;
let isManualAdMode = false;
const FETCH_INTERVAL = 2000;
const BAR_SPEED = 0.05;

const viz = document.getElementById('viz');
const consoleContent = document.getElementById('console-content');
const player = document.getElementById('player');

// Erstelle 60 Bars
const bars = Array.from({ length: 60 }, () => {
    const b = document.createElement('div');
    b.className = 'bar flex-1 bg-orange-500 rounded-full';
    b.style.height = '4px';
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
        success: 'text-green-400',
        ad: 'text-purple-400'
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
            if (data.title !== "Werbung") {
                log(`Track: ${data.title}`, "success");
            } else {
                log(`WERBUNG: ${data.title}`, "ad");
            }
        }

        lastData = data;
    } catch (e) {
        log("API-Verbindungsfehler", "error");
    }
}

async function animate() {
    const now = Date.now();

    // 1. Daten holen
    if (now - lastFetchTime > FETCH_INTERVAL) {
        lastFetchTime = now;
        fetchSpotifyData();
    }

    // 2. Balken- und Player-Logik
    if (lastData && lastData.playing) {
        // Player anzeigen
        player.style.opacity = "1";
        document.getElementById('title').innerText = lastData.title;
        document.getElementById('artist').innerText = lastData.artist;

        const isAd = lastData.is_ad || isManualAdMode;

        if (isAd) {
            player.classList.add("bg-orange-800");
            document.getElementById('art').classList.add("grayscale");

            bars.forEach(b => {
                const currentHeight = parseFloat(b.style.height) || 4;
                const targetHeight = 10; // Flache rote Balken bei Werbung
                const smoothedHeight = currentHeight + (targetHeight - currentHeight) * BAR_SPEED;

                b.style.height = `${smoothedHeight}px`;
                b.style.backgroundColor = '#ef4444'; // Rot
            });
        } else {
            player.classList.remove("bg-orange-800");
            if (lastData.album_art) {
                document.getElementById('art').src = lastData.album_art;
            }
            document.getElementById('art').classList.remove("grayscale");

            const shouldUpdateTarget = now - lastBarUpdate > 100;
            if (shouldUpdateTarget) lastBarUpdate = now;

            bars.forEach(b => {
                if (shouldUpdateTarget) {
                    b.dataset.target = (Math.random() * 220 + 10).toString();
                }

                const currentHeight = parseFloat(b.style.height) || 4;
                const targetHeight = parseFloat(b.dataset.target);
                const smoothedHeight = currentHeight + (targetHeight - currentHeight) * BAR_SPEED;

                b.style.height = `${smoothedHeight}px`;
                b.style.backgroundColor = '#f97316'; // Orange
            });
        }
    } else {
        // Player ausblenden
        player.style.opacity = "0";

        bars.forEach(b => {
            const currentHeight = parseFloat(b.style.height) || 2;
            const smoothedHeight = currentHeight + (4 - currentHeight) * 0.1;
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

window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'm') {
        e.preventDefault();
        isManualAdMode = !isManualAdMode;
        log(isManualAdMode ? "Manueller Werbe-Modus AKTIVIERT" : "Manueller Werbe-Modus DEAKTIVIERT", isManualAdMode ? "ad" : "info");
    }
});

log("System-Bootvorgang...", "info");
log("Verbinde mit Spotify...", "info");
requestAnimationFrame(animate);