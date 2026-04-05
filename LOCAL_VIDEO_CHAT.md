# Local Video Chat Demo

This project now includes a lightweight peer-to-peer WebRTC demo for localhost and LAN testing.

## URLs

- Frontend page: `http://localhost:5173/local-video`
- Backend signaling server: `http://localhost:5000`

You can also open a named room directly:

- `http://localhost:5173/local-video/test-room`

## What it does

- Captures camera and microphone with `getUserMedia()`
- Connects to the existing Socket.IO server for signaling
- Uses STUN only: `stun:stun.l.google.com:19302`
- Exchanges:
  - `p2p:offer`
  - `p2p:answer`
  - `p2p:ice-candidate`
- Displays local and remote video streams
- Handles users joining and leaving the room

## Localhost testing

1. Start the backend on port `5000`.
2. Start the frontend on port `5173`.
3. Open `http://localhost:5173/local-video/test-room` in two browser windows.
4. Enter different display names and join the same room.
5. Allow camera and microphone access.

## LAN testing

1. Find your computer's LAN IP address, for example `192.168.1.10`.
2. Make sure the backend is listening on `0.0.0.0:5000`.
3. Make sure the frontend dev server is reachable on `0.0.0.0:5173`.
4. On another device on the same network, open:
   - `http://192.168.1.10:5173/local-video/test-room`
5. Join the same room from both devices.

## Notes

- TURN is not required for localhost or same-LAN testing.
- This is a mesh peer-to-peer demo intended for development and debugging.
- For remote internet usage across different networks, add TURN support.
