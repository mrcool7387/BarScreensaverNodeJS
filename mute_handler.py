import sys
from pycaw.pycaw import AudioUtilities, ISimpleAudioVolume

def set_spotify_mute(mute_status):
    sessions = AudioUtilities.GetAllSessions()
    for session in sessions:
        volume = session._ctl.QueryInterface(ISimpleAudioVolume)
        if session.Process and session.Process.name().lower() == "spotify.exe":
            volume.SetMute(1 if mute_status else 0, None)

if __name__ == "__main__":
    # Sofortiger Flush für die Kommunikation mit Node
    for line in sys.stdin:
        command = line.strip()
        if command == "MUTE":
            set_spotify_mute(True)
        elif command == "UNMUTE":
            set_spotify_mute(False)