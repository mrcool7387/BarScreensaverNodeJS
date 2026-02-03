require('dotenv').config();
const express = require('express');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 3000;
const TOKEN_FILE = path.join(__dirname, 'spotify_token.json');

// --- PYTHON MUTE HANDLER INITIALISIERUNG ---
// Wir starten das Python-Skript als Child-Process
const pythonMuter = spawn('uv', ['run', 'mute_handler.py']);

pythonMuter.stdout.on('data', (data) => console.log(`Python: ${data}`));
pythonMuter.stderr.on('data', (data) => console.error(`Python-Fehler: ${data}`));

function sendToMuter(command) {
    if (pythonMuter.stdin.writable) {
        pythonMuter.stdin.write(command + "\n");
    }
}

// --- EXPRESS MIDDLEWARE ---
app.use(express.static('public'));

// Hilfsfunktion für Spotify Auth-Header
const getAuthHeader = () => {
    return {
        'Authorization': 'Basic ' + Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded'
    };
};

// --- ROUTES ---

// 1. Login-Route: Schickt den Nutzer zu Spotify
app.get('/login', (req, res) => {
    const scope = 'user-read-currently-playing user-read-playback-state';
    const params = new URLSearchParams({
        response_type: 'code',
        client_id: process.env.SPOTIFY_CLIENT_ID,
        scope: scope,
        redirect_uri: `http://localhost:${PORT}/callback`
    });
    res.redirect(`https://accounts.spotify.com/authorize?${params.toString()}`);
});

// 2. Callback-Route: Empfängt den Code und speichert Tokens
app.get('/callback', async (req, res) => {
    const code = req.query.code;
    try {
        const response = await axios.post('https://accounts.spotify.com/api/token', 
            new URLSearchParams({
                grant_type: 'authorization_code',
                code: code,
                redirect_uri: `http://localhost:${PORT}/callback`
            }).toString(),
            { headers: getAuthHeader() }
        );

        fs.writeFileSync(TOKEN_FILE, JSON.stringify(response.data, null, 4));
        console.log("Tokens erfolgreich gespeichert.");
        res.redirect('/');
    } catch (error) {
        console.error("Fehler im Callback:", error.response?.data || error.message);
        res.status(500).send("Authentifizierung fehlgeschlagen.");
    }
});

// 3. Token Refresh Funktion
async function refreshAccessToken(refreshToken) {
    try {
        const response = await axios.post('https://accounts.spotify.com/api/token',
            new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: refreshToken
            }).toString(),
            { headers: getAuthHeader() }
        );
        
        const currentTokens = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
        const updatedTokens = {
            ...currentTokens,
            access_token: response.data.access_token,
            refresh_token: response.data.refresh_token || currentTokens.refresh_token
        };
        
        fs.writeFileSync(TOKEN_FILE, JSON.stringify(updatedTokens, null, 4));
        return updatedTokens.access_token;
    } catch (error) {
        console.error("Refresh-Fehler:", error.response?.data || error.message);
        throw error;
    }
}

// 4. API: Aktueller Status & Mute-Logik
app.get('/api/now-playing', async (req, res) => {
    if (!fs.existsSync(TOKEN_FILE)) {
        return res.status(401).json({ error: 'no_token' });
    }

    let tokens = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));

    const getSpotifyData = (token) => axios.get('https://api.spotify.com/v1/me/player/currently-playing', {
        headers: { 'Authorization': `Bearer ${token}` }
    });

    try {
        let response = await getSpotifyData(tokens.access_token);

        // Fall: Nichts wird abgespielt
        if (response.status === 204 || !response.data) {
            sendToMuter("UNMUTE");
            return res.json({ playing: false });
        }

        const isAd = response.data.currently_playing_type === 'ad';
        
        // Mute-Befehl an Python senden
        if (isAd) {
            sendToMuter("MUTE");
        } else {
            sendToMuter("UNMUTE");
        }

        res.json({
            playing: true,
            is_ad: isAd,
            title: isAd ? "Werbung" : response.data.item.name,
            artist: isAd ? "Spotify" : response.data.item.artists.map(a => a.name).join(', '),
            album_art: isAd ? null : response.data.item.album.images[0].url
        });

    } catch (error) {
        // Falls Token abgelaufen (401)
        if (error.response && error.response.status === 401) {
            console.log("Token abgelaufen, erneuere...");
            try {
                const newToken = await refreshAccessToken(tokens.refresh_token);
                const retryResponse = await getSpotifyData(newToken);
                
                // Nach Refresh Daten senden
                if (retryResponse.status === 204 || !retryResponse.data) return res.json({ playing: false });
                
                res.json({
                    playing: true,
                    is_ad: retryResponse.data.currently_playing_type === 'ad',
                    title: retryResponse.data.item.name,
                    artist: retryResponse.data.item.artists.map(a => a.name).join(', '),
                    album_art: retryResponse.data.item.album.images[0].url
                });
            } catch (refreshErr) {
                res.status(401).json({ error: 'reauth_needed' });
            }
        } else {
            res.status(500).json({ error: error.message });
        }
    }
});

app.post("/api/manual-mute", (req, res) => {
    sendToMuter("MUTE");
    res.sendStatus(200).json({ isMuted: true});
});

app.post("/api/manual-unmute", (req, res) => {
    sendToMuter("UNMUTE");
    res.status(200).json({ isMuted: false});
});

app.listen(PORT, () => {
    console.log(`🚀 Server läuft auf http://localhost:${PORT}`);
});

// Beim Beenden des Node-Servers auch Python schließen
process.on('exit', () => pythonMuter.kill());