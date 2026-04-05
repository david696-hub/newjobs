const trimTrailingSlash = (value) => String(value || "").replace(/\/+$/, "");
const LOCAL_HOST_PATTERN = /^(localhost|127\.0\.0\.1)$/i;
const PRIVATE_IPV4_PATTERN =
  /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})$/;

const toAbsoluteUrl = (value) => {
  if (!value) return null;

  try {
    return new URL(value, window.location.origin);
  } catch {
    return null;
  }
};

const isLocalOnlyHost = (hostname) =>
  LOCAL_HOST_PATTERN.test(hostname) || PRIVATE_IPV4_PATTERN.test(hostname);

const shouldIgnoreExplicitUrl = (url) => {
  if (!url) return false;

  const currentUrl = new URL(window.location.origin);
  const explicitHost = url.hostname;
  const currentHost = currentUrl.hostname;

  return isLocalOnlyHost(explicitHost) && explicitHost !== currentHost;
};

const normalizeApiUrl = (url) => {
  if (!url) return null;

  const normalized = new URL(url.toString());
  const pathname = normalized.pathname.replace(/\/+$/, "");

  if (!pathname || pathname === "") {
    normalized.pathname = "/api";
    return trimTrailingSlash(normalized.toString());
  }

  if (pathname === "/") {
    normalized.pathname = "/api";
    return trimTrailingSlash(normalized.toString());
  }

  if (!pathname.endsWith("/api")) {
    normalized.pathname = `${pathname}/api`;
  }

  return trimTrailingSlash(normalized.toString());
};

export const getBackendOrigin = () => {
  const preferred =
    import.meta.env.VITE_SIGNALING_URL ||
    import.meta.env.VITE_SOCKET_URL ||
    import.meta.env.VITE_SERVER_URL ||
    "";

  const preferredUrl = toAbsoluteUrl(preferred);
  if (preferredUrl && !shouldIgnoreExplicitUrl(preferredUrl)) {
    return trimTrailingSlash(preferredUrl.origin);
  }

  const apiUrl = toAbsoluteUrl(import.meta.env.VITE_API_URL || "");
  if (apiUrl && !shouldIgnoreExplicitUrl(apiUrl)) {
    return trimTrailingSlash(apiUrl.origin);
  }

  const currentUrl = new URL(window.location.origin);
  const frontendPort = String(import.meta.env.VITE_PORT || "5173");
  if (currentUrl.port === frontendPort) {
    const backendProtocol = import.meta.env.VITE_SERVER_PROTOCOL || "http:";
    return `${backendProtocol}//${currentUrl.hostname}:5000`;
  }

  return trimTrailingSlash(window.location.origin);
};

export const getApiBaseUrl = () => {
  const explicitApiUrl = toAbsoluteUrl(import.meta.env.VITE_API_URL || "");
  if (explicitApiUrl && !shouldIgnoreExplicitUrl(explicitApiUrl)) {
    return normalizeApiUrl(explicitApiUrl);
  }

  return `${getBackendOrigin()}/api`;
};

export const getStaticIceServers = () => {
  const iceServers = [{ urls: "stun:stun.l.google.com:19302" }];
  const turnUrl = import.meta.env.VITE_TURN_URL;
  const turnUsername = import.meta.env.VITE_TURN_USER;
  const turnCredential = import.meta.env.VITE_TURN_PASS;

  if (turnUrl) {
    iceServers.push({
      urls: turnUrl,
      username: turnUsername || undefined,
      credential: turnCredential || undefined,
    });
  }

  return iceServers;
};

export const getIceServers = () => getStaticIceServers();

export const fetchIceServers = async () => {
  const useBackendConfig =
    String(import.meta.env.VITE_USE_BACKEND_ICE_CONFIG || "").toLowerCase() === "true";

  if (!useBackendConfig) {
    return getStaticIceServers();
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}/health/webrtc-config`, {
      credentials: "include",
      headers: {
        Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch ICE config: ${response.status}`);
    }

    const payload = await response.json();
    if (Array.isArray(payload?.iceServers) && payload.iceServers.length > 0) {
      return payload.iceServers;
    }
  } catch (error) {
    console.warn("Falling back to static ICE servers", error);
  }

  return getStaticIceServers();
};
