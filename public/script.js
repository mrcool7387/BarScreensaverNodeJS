let counter = 0;
let lastData = null;
const viz = document.getElementById('viz');
const bars = Array.from({ length: 60 }, () => {
    const b = document.createElement('div');
    b.className = 'bar flex-1 bg-orange-500 rounded-full';
    b.style.height = '4px';
    viz.appendChild(b);
    return b;
});

function updateClock() {
    const now = new Date();
    document.getElementById('clock').innerText = now.toLocaleTimeString('de-DE');
    document.getElementById('date').innerText = now.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
}

async function updateSpotify() {
    // FIX: res außerhalb definieren, damit es überall im Scope ist
    let res = null;

    if (counter === 0) {
        try {
            res = await fetch('/api/now-playing');
            if (res.status === 401) { 
                window.location.href = '/login'; 
                return; 
            }
            lastData = await res.json();
        } catch (e) {
            console.error("Fetch failed", e);
        }
    }

    // Counter Logik
    counter = (counter >= 10) ? 0 : counter + 1;

    // UI Update basierend auf lastData
    const player = document.getElementById('player');
    if (lastData && lastData.playing) {
        player.style.opacity = "1";
        document.getElementById('title').innerText = lastData.title;
        document.getElementById('artist').innerText = lastData.artist;
        
        if (lastData.is_ad) {
            bars.forEach(b => { b.style.height = '4px'; b.style.backgroundColor = '#ef4444'; });
            document.getElementById('art').style.filter = "grayscale(1)";
        } else {
            document.getElementById('art').src = lastData.album_art;
            document.getElementById('art').style.filter = "none";
            bars.forEach(b => { 
                b.style.height = (Math.random() * 150 + 10) + 'px'; 
                b.style.backgroundColor = '#f97316';
            });
        }
    } else {
        player.style.opacity = "0";
        bars.forEach(b => b.style.height = '2px');
    }
}

setInterval(updateSpotify, 100); // Schnelles Update für Animationen
setInterval(updateClock, 1000);
updateClock();