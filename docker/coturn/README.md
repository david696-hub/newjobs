coturn (TURN server) quickstart for this project

This folder provides a minimal Docker Compose scaffold to run a TURN server for WebRTC NAT traversal.

1) Secure credentials
   - The example `turnserver.conf` contains `static-auth-secret=CHANGEME_CHANGE_THIS_TO_A_STRONG_SECRET` and `realm=example.com`.
   - Replace `CHANGEME_CHANGE_THIS_TO_A_STRONG_SECRET` with a cryptographically strong secret or use dynamic HMAC credential mechanism.

2) Fill environment variables
   - Create a `.env.turn` file next to `docker-compose.yml` with values for:
     TURN_REALM, TURN_EXTERNAL_IP, TURN_MIN_PORT, TURN_MAX_PORT
   - Example `.env.turn`:
     TURN_REALM=yourdomain.com
     TURN_EXTERNAL_IP=203.0.113.5
     TURN_MIN_PORT=49152
     TURN_MAX_PORT=65535

3) Run the server
   - From `backend/docker/coturn` run:
     docker-compose up -d

4) Obtain TURN credentials for clients
   - Option A (static creds): add `user=username:password` entries to `turnserver.conf` (insecure for production)
   - Option B (recommended): use `use-auth-secret` and generate short-lived HMAC credentials server-side. See coturn docs for `turn REST API`.

5) Configure frontend env
   - Once you have a TURN URL and credentials, set these in `backend/frontend/.env` (or your environment):
     VITE_TURN_URL=turn:turn.yourdomain.com:3478
     VITE_TURN_USER=generatedUser
     VITE_TURN_PASS=generatedPassword

6) Notes
   - For production, secure TLS and firewall NAT rules are required.
   - If running on a local LAN for dev, you can still use this container and set `TURN_EXTERNAL_IP` to your LAN IP.

If you want, I can add a small Node utility in `backend/scripts/` to generate HMAC credentials for coturn (REST mode) and return temporary username/password pairs to clients.