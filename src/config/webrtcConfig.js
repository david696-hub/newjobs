// WebRTC Configuration for STUN/TURN servers
// This file provides configuration for NAT traversal and peer connection establishment

// STUN Servers (Free)
export const STUN_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun3.l.google.com:19302" },
  { urls: "stun:stun4.l.google.com:19302" }
];

// TURN Servers (Production - Replace with your own TURN server)
export const TURN_SERVERS = [
  {
    urls: "turn:your-turn-server.com:3478",
    username: "your-username",
    credential: "your-password"
  }
];

// Public TURN Servers (For Development/Testing Only)
export const PUBLIC_TURN_SERVERS = [
  {
    urls: "turn:openrelay.metered.ca:80",
    username: "openrelayproject",
    credential: "openrelayproject"
  },
  {
    urls: "turn:numb.viagenie.ca:3478",
    username: "free",
    credential: "free"
  }
];

// Default ICE Configuration
export const DEFAULT_ICE_CONFIG = {
  iceServers: [
    ...STUN_SERVERS,
    // Uncomment and add your TURN server for production
    // ...TURN_SERVERS,
    
    // Use public TURN for development (rate limited)
    ...PUBLIC_TURN_SERVERS
  ],
  iceCandidatePoolSize: 10,
  iceTransportPolicy: 'all', // 'all' or 'relay'
  bundlePolicy: 'max-bundle', // 'max-bundle', 'max-compat', or 'balanced'
  rtcpMuxPolicy: 'require', // 'require' or 'negotiate'
  iceConnectionReceivingTimeout: 15000, // 15 seconds
  iceConnectionTimeout: 10000 // 10 seconds
};

// Environment-specific configurations
export const getIceConfig = (environment = 'development') => {
  const config = { ...DEFAULT_ICE_CONFIG };
  
  switch (environment) {
    case 'production':
      // Production: Use your own TURN server
      config.iceServers = [
        ...STUN_SERVERS,
        ...TURN_SERVERS
      ];
      config.iceTransportPolicy = 'all';
      break;
      
    case 'staging':
      // Staging: Mix of STUN and public TURN
      config.iceServers = [
        ...STUN_SERVERS,
        ...PUBLIC_TURN_SERVERS.slice(0, 1) // Use one public TURN to avoid rate limits
      ];
      break;
      
    case 'development':
    default:
      // Development: Use public TURN servers
      config.iceServers = [
        ...STUN_SERVERS,
        ...PUBLIC_TURN_SERVERS
      ];
      break;
  }
  
  return config;
};

// Connection Quality Settings
export const CONNECTION_QUALITY = {
  // Video constraints for different quality levels
  video: {
    ultraHD: { width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 60 } },
    fullHD: { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
    hd: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    sd: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
    low: { width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } }
  },
  
  // Audio constraints
  audio: {
    high: { sampleRate: 48000, channelCount: 2, echoCancellation: true, noiseSuppression: true },
    medium: { sampleRate: 44100, channelCount: 1, echoCancellation: true, noiseSuppression: true },
    low: { sampleRate: 22050, channelCount: 1, echoCancellation: false, noiseSuppression: false }
  }
};

// Network diagnostics
export const NETWORK_DIAGNOSTICS = {
  timeout: 30000, // 30 seconds
  retryAttempts: 3,
  retryDelay: 1000, // 1 second
  
  // Connection quality thresholds
  quality: {
    excellent: { rtt: 0, packetLoss: 0, bandwidth: 2000000 }, // 2Mbps
    good: { rtt: 100, packetLoss: 1, bandwidth: 1000000 }, // 1Mbps
    fair: { rtt: 200, packetLoss: 3, bandwidth: 500000 }, // 500kbps
    poor: { rtt: 500, packetLoss: 5, bandwidth: 250000 } // 250kbps
  }
};

// Helper function to get optimal configuration based on network conditions
export const getOptimalConfig = (networkSpeed = 'good') => {
  const config = getIceConfig(process.env.NODE_ENV);
  
  // Adjust based on network speed
  switch (networkSpeed) {
    case 'slow':
      config.videoConstraints = CONNECTION_QUALITY.video.sd;
      config.audioConstraints = CONNECTION_QUALITY.audio.low;
      config.iceCandidatePoolSize = 5;
      break;
      
    case 'fast':
      config.videoConstraints = CONNECTION_QUALITY.video.fullHD;
      config.audioConstraints = CONNECTION_QUALITY.audio.high;
      config.iceCandidatePoolSize = 15;
      break;
      
    case 'excellent':
      config.videoConstraints = CONNECTION_QUALITY.video.ultraHD;
      config.audioConstraints = CONNECTION_QUALITY.audio.high;
      config.iceCandidatePoolSize = 20;
      break;
      
    default: // 'good'
      config.videoConstraints = CONNECTION_QUALITY.video.hd;
      config.audioConstraints = CONNECTION_QUALITY.audio.medium;
      config.iceCandidatePoolSize = 10;
      break;
  }
  
  return config;
};

// Export default configuration
export default {
  ...DEFAULT_ICE_CONFIG,
  STUN_SERVERS,
  TURN_SERVERS,
  PUBLIC_TURN_SERVERS,
  CONNECTION_QUALITY,
  getIceConfig,
  getOptimalConfig,
  NETWORK_DIAGNOSTICS
};
