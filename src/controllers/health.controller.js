import { getDatabaseStatus } from "../config/db.js";

// Simple health-check controller
export function getHealth(req, res) {
  try {
    const database = getDatabaseStatus();

    return res.json({
      ok: database.state === "connected",
      env: process.env.NODE_ENV || "development",
      database,
      uptime: process.uptime(),
      time: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ ok: false, message: 'Health check failed' });
  }
}

const splitCsv = (value = "") =>
  String(value)
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

const normalizeUrls = (urls) => {
  const entries = Array.isArray(urls) ? urls : splitCsv(urls);
  return entries.filter(Boolean);
};

let cachedIceConfig = null;

const buildStaticIceServers = () => {
  const stunUrls = normalizeUrls(process.env.STUN_URLS || "stun:stun.l.google.com:19302");
  const turnUrls = normalizeUrls(process.env.TURN_URLS || process.env.TURN_URL || "");
  const turnUsername = process.env.TURN_USER || "";
  const turnCredential = process.env.TURN_PASS || "";

  const iceServers = [];

  if (stunUrls.length > 0) {
    iceServers.push({ urls: stunUrls });
  }

  if (turnUrls.length > 0) {
    iceServers.push({
      urls: turnUrls,
      username: turnUsername || undefined,
      credential: turnCredential || undefined,
    });
  }

  return iceServers;
};

const getTwilioIceServers = async () => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;

  if (!accountSid || !authToken) return null;

  const ttl = process.env.TWILIO_NTS_TTL || "3600";
  const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Tokens.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ Ttl: ttl }),
  });

  if (!response.ok) {
    throw new Error(`Twilio token request failed with ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload?.ice_servers) ? payload.ice_servers : null;
};

const getMeteredIceServers = async () => {
  const appName = process.env.METERED_APP_NAME;
  const secretKey = process.env.METERED_SECRET_KEY;

  if (!appName || !secretKey) return null;

  const expiryInSeconds = process.env.METERED_EXPIRY_SECONDS || "3600";
  const response = await fetch(
    `https://${appName}.metered.live/api/v1/turn/credential?secretKey=${encodeURIComponent(secretKey)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        expiryInSeconds: Number(expiryInSeconds),
        label: "jobportal-webrtc",
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Metered credential request failed with ${response.status}`);
  }

  const payload = await response.json();
  if (!payload?.username || !payload?.password) {
    return null;
  }

  return [
    { urls: "stun:stun.relay.metered.ca:80" },
    {
      urls: [
        "turn:global.relay.metered.ca:80",
        "turn:global.relay.metered.ca:80?transport=tcp",
        "turn:global.relay.metered.ca:443",
        "turns:global.relay.metered.ca:443?transport=tcp",
      ],
      username: payload.username,
      credential: payload.password,
    },
  ];
};

const getMeteredIceServersFromApiKey = async () => {
  const appName = process.env.METERED_APP_NAME;
  const apiKey = process.env.METERED_API_KEY;

  if (!appName || !apiKey) return null;

  const response = await fetch(
    `https://${appName}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(apiKey)}`,
  );

  if (!response.ok) {
    throw new Error(`Metered credentials request failed with ${response.status}`);
  }

  const payload = await response.json();
  return Array.isArray(payload) ? payload : null;
};

export async function getWebRtcConfig(req, res) {
  try {
    if (cachedIceConfig && cachedIceConfig.expiresAt > Date.now()) {
      return res.json({
        ok: true,
        provider: cachedIceConfig.provider,
        iceServers: cachedIceConfig.iceServers,
        cached: true,
      });
    }

    let iceServers = null;
    let provider = "static";
    let cacheTtlMs = 5 * 60 * 1000;

    const turnProvider = String(process.env.TURN_PROVIDER || "").toLowerCase();

    if (turnProvider === "twilio") {
      iceServers = await getTwilioIceServers();
      provider = "twilio";
      cacheTtlMs = Math.max(60, Number(process.env.TWILIO_NTS_TTL || "3600") - 60) * 1000;
    }

    if ((!Array.isArray(iceServers) || iceServers.length === 0) && turnProvider === "metered") {
      iceServers = await getMeteredIceServersFromApiKey();
      provider = "metered-api-key";
      cacheTtlMs = 10 * 60 * 1000;
    }

    if ((!Array.isArray(iceServers) || iceServers.length === 0) && turnProvider === "metered") {
      iceServers = await getMeteredIceServers();
      provider = "metered";
      cacheTtlMs = Math.max(60, Number(process.env.METERED_EXPIRY_SECONDS || "3600") - 60) * 1000;
    }

    if (!Array.isArray(iceServers) || iceServers.length === 0) {
      iceServers = buildStaticIceServers();
      provider = "static";
      cacheTtlMs = 60 * 60 * 1000;
    }

    cachedIceConfig = {
      provider,
      iceServers,
      expiresAt: Date.now() + cacheTtlMs,
    };

    return res.json({
      ok: true,
      provider,
      iceServers,
      cached: false,
    });
  } catch (error) {
    console.error("getWebRtcConfig error:", error);
    return res.status(500).json({
      ok: false,
      message: "Failed to resolve WebRTC configuration",
    });
  }
}
