# Project Modifications for HTTPS Frontend and HTTP Backend

## Completed Changes

### Frontend (Vite)

- [x] Enabled HTTPS in `vite.config.js` using localhost certificates
- [x] Added proxy configuration to forward `/api` requests to backend on `http://localhost:5000`
- [x] Updated `api.js` to use relative path `/api` (proxied by Vite)
- [x] Updated `socketClient.js` to connect directly to backend on `http://localhost:5000`

### Backend (Express)

- [x] Updated CORS configuration to allow HTTPS origins for frontend
- [x] Backend continues to run on HTTP as required

## Architecture Overview

- Frontend runs on HTTPS (port 5173) with Vite proxying `/api` to backend
- Backend runs on HTTP (port 5000) on localhost
- Browser only talks to one origin (HTTPS frontend), with Vite secretly forwarding API calls
- WebSockets connect directly to backend HTTP server

## Next Steps

- [ ] Test the setup by running both frontend and backend
- [ ] Verify API calls work through Vite proxy
- [ ] Verify WebSocket connections work
- [ ] Check browser console for any mixed content warnings

## Commands to Run

```bash
# Terminal 1: Start backend
cd backend
npm run dev

# Terminal 2: Start frontend
cd backend/frontend
npm run dev
```

Frontend should be accessible at: http://localhost:5173
Backend API accessible through frontend proxy at: /api/\*
