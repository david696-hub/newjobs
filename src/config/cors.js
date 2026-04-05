import os from "os";

const DEFAULT_ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"];
const DEFAULT_ALLOWED_HEADERS = ["Content-Type", "Authorization"];
const DEV_TUNNEL_HOST_PATTERNS = [
  /\.ngrok-free\.dev$/i,
  /\.ngrok\.io$/i,
  /\.ngrok\.app$/i,
];

const splitCsv = (value = "") =>
  value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const wildcardHostToRegex = (pattern) => {
  const normalized = pattern.trim().toLowerCase();
  if (!normalized) return null;

  const escaped = escapeRegex(normalized).replace(/\\\*/g, "[^.]+");
  return new RegExp(`^${escaped}$`, "i");
};

const isLoopbackHost = (hostname) => hostname === "localhost" || hostname === "127.0.0.1";

const isPrivateIpv4Host = (hostname) =>
  /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})$/.test(
    hostname,
  );

const getLocalNetworkOrigins = (ports) => {
  const interfaces = os.networkInterfaces();
  const origins = [];

  for (const iface of Object.values(interfaces)) {
    for (const address of iface || []) {
      if (address.family !== "IPv4" || address.internal) continue;

      for (const port of ports) {
        origins.push(`http://${address.address}:${port}`);
      }
    }
  }

  return origins;
};

const buildAllowedOrigins = () => {
  const frontendPort = String(process.env.FRONTEND_PORT || process.env.VITE_PORT || "5173");
  const backendPort = String(process.env.PORT || "5000");
  const localPorts = [...new Set([frontendPort, backendPort])];
  const explicitOrigins = splitCsv(process.env.FRONTEND_ORIGINS);

  const defaultDevOrigins = [];
  for (const port of localPorts) {
    defaultDevOrigins.push(`http://localhost:${port}`);
    defaultDevOrigins.push(`http://127.0.0.1:${port}`);
  }

  return new Set([
    ...explicitOrigins,
    ...defaultDevOrigins,
    ...getLocalNetworkOrigins(localPorts),
  ]);
};

const buildTunnelHostPatterns = () => {
  const extraPatterns = splitCsv(process.env.CORS_ALLOWED_TUNNEL_HOSTS).map(wildcardHostToRegex).filter(Boolean);
  return [...DEV_TUNNEL_HOST_PATTERNS, ...extraPatterns];
};

const isAllowedDevelopmentOrigin = (url, tunnelHostPatterns) => {
  if (!["http:", "https:"].includes(url.protocol)) return false;
  if (isLoopbackHost(url.hostname) || isPrivateIpv4Host(url.hostname)) return true;

  return tunnelHostPatterns.some((pattern) => pattern.test(url.hostname));
};

export const createCorsConfig = () => {
  const environment = process.env.NODE_ENV || "development";
  const isProduction = environment === "production";
  const allowedOrigins = buildAllowedOrigins();
  const tunnelHostPatterns = buildTunnelHostPatterns();
  const loggedOrigins = new Set();

  const isAllowedOrigin = (origin) => {
    if (!origin) return true;

    if (allowedOrigins.has(origin)) return true;

    try {
      const url = new URL(origin);

      if (!isProduction && isAllowedDevelopmentOrigin(url, tunnelHostPatterns)) {
        return true;
      }
    } catch {
      return false;
    }

    return false;
  };

  const origin = (requestOrigin, callback) => {
    const allowed = isAllowedOrigin(requestOrigin);

    if (!isProduction && requestOrigin && !loggedOrigins.has(requestOrigin)) {
      console.log(`[CORS] origin=${requestOrigin} allowed=${allowed}`);
      loggedOrigins.add(requestOrigin);
    }

    if (allowed) {
      return callback(null, true);
    }

    return callback(new Error("CORS policy: Origin not allowed"));
  };

  const corsOptions = {
    origin,
    credentials: true,
    methods: DEFAULT_ALLOWED_METHODS,
    allowedHeaders: DEFAULT_ALLOWED_HEADERS,
    optionsSuccessStatus: 204,
  };

  const socketCorsOptions = {
    origin,
    credentials: true,
    methods: ["GET", "POST"],
    allowedHeaders: DEFAULT_ALLOWED_HEADERS,
  };

  if (!isProduction) {
    console.log("[CORS] explicit origins:", [...allowedOrigins]);
    console.log(
      "[CORS] tunnel host patterns:",
      tunnelHostPatterns.map((pattern) => pattern.toString()),
    );
  }

  return {
    corsOptions,
    socketCorsOptions,
    isAllowedOrigin,
    allowedHeaders: DEFAULT_ALLOWED_HEADERS,
    allowedMethods: DEFAULT_ALLOWED_METHODS,
  };
};
