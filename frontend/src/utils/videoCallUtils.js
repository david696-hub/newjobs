// Video Call Utility Functions
// Helper utilities for managing video calls and WebRTC connections

import { getIceConfig } from '../config/webrtcConfig.js';

export const VideoCallUtils = {
  // Generate unique room ID
  generateRoomId: () => {
    return `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  },

  // Validate room ID format
  isValidRoomId: (roomId) => {
    return typeof roomId === 'string' && 
           roomId.startsWith('room-') && 
           roomId.length > 10;
  },

  // Get media constraints based on quality
  getMediaConstraints: (quality = 'hd') => {
    const configs = {
      ultraHD: { 
        video: { 
          width: { ideal: 3840 }, 
          height: { ideal: 2160 }, 
          frameRate: { ideal: 60 } 
        },
        audio: { 
          sampleRate: 48000, 
          channelCount: 2, 
          echoCancellation: true, 
          noiseSuppression: true 
        }
      },
      fullHD: { 
        video: { 
          width: { ideal: 1920 }, 
          height: { ideal: 1080 }, 
          frameRate: { ideal: 60 } 
        },
        audio: { 
          sampleRate: 48000, 
          channelCount: 2, 
          echoCancellation: true, 
          noiseSuppression: true 
        }
      },
      hd: { 
        video: { 
          width: { ideal: 1280 }, 
          height: { ideal: 720 }, 
          frameRate: { ideal: 30 } 
        },
        audio: { 
          sampleRate: 44100, 
          channelCount: 1, 
          echoCancellation: true, 
          noiseSuppression: true 
        }
      },
      sd: { 
        video: { 
          width: { ideal: 640 }, 
          height: { ideal: 480 }, 
          frameRate: { ideal: 30 } 
        },
        audio: { 
          sampleRate: 22050, 
          channelCount: 1, 
          echoCancellation: false, 
          noiseSuppression: false 
        }
      }
    };

    return configs[quality] || configs.hd;
  },

  // Test camera access
  testCameraAccess: async () => {
    try {
      console.log('Testing camera access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: false 
      });
      console.log('✅ Camera access successful');
      stream.getTracks().forEach(track => track.stop());
      return { success: true };
    } catch (error) {
      console.error('❌ Camera test failed:', error);
      return { success: false, error };
    }
  },

  // Test microphone access
  testMicrophoneAccess: async () => {
    try {
      console.log('Testing microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: false, 
        audio: true 
      });
      console.log('✅ Microphone access successful');
      stream.getTracks().forEach(track => track.stop());
      return { success: true };
    } catch (error) {
      console.error('❌ Microphone test failed:', error);
      return { success: false, error };
    }
  },

  // Get available media devices
  getMediaDevices: async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      
      const videoInputs = devices.filter(device => device.kind === 'videoinput');
      const audioInputs = devices.filter(device => device.kind === 'audioinput');
      
      return {
        videoInputs,
        audioInputs,
        hasCamera: videoInputs.length > 0,
        hasMicrophone: audioInputs.length > 0,
        defaultVideo: videoInputs.find(device => device.deviceId === 'default') || videoInputs[0],
        defaultAudio: audioInputs.find(device => device.deviceId === 'default') || audioInputs[0]
      };
    } catch (error) {
      console.error('Error enumerating devices:', error);
      return {
        videoInputs: [],
        audioInputs: [],
        hasCamera: false,
        hasMicrophone: false,
        error
      };
    }
  },

  // Create peer connection with optimal config
  createPeerConnection: (iceConfig = null) => {
    const config = iceConfig || getIceConfig(process.env.NODE_ENV);
    
    console.log('Creating peer connection with config:', config);
    
    const peerConnection = new RTCPeerConnection(config);
    
    // Add connection quality monitoring
    peerConnection.onconnectionstatechange = () => {
      console.log('Connection state:', peerConnection.connectionState);
    };
    
    peerConnection.oniceconnectionstatechange = () => {
      console.log('ICE connection state:', peerConnection.iceConnectionState);
    };
    
    peerConnection.onicegatheringstatechange = () => {
      console.log('ICE gathering state:', peerConnection.iceGatheringState);
    };
    
    return peerConnection;
  },

  // Format call duration
  formatCallDuration: (startTime) => {
    const now = new Date();
    const duration = Math.floor((now - startTime) / 1000);
    
    const hours = Math.floor(duration / 3600);
    const minutes = Math.floor((duration % 3600) / 60);
    const seconds = duration % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  },

  // Check WebRTC support
  checkWebRTCSupport: () => {
    const isSupported = !!(
      window.RTCPeerConnection ||
      window.webkitRTCPeerConnection ||
      window.mozRTCPeerConnection ||
      window.RTCIceGatherer ||
      window.webkitRTCIceGatherer ||
      window.mozRTCIceGatherer
    );

    const support = {
      isSupported,
      hasGetUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      hasGetUserMediaLegacy: !!(navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia),
      hasWebSocket: 'WebSocket' in window,
      hasDataChannel: 'RTCDataChannel' in window
    };

    console.log('WebRTC Support:', support);
    return support;
  },

  // Network quality assessment
  assessNetworkQuality: (peerConnection) => {
    if (!peerConnection) return 'unknown';

    const stats = peerConnection.getStats();
    // This would need to be implemented with proper statistics collection
    
    // Basic assessment based on connection state
    switch (peerConnection.connectionState) {
      case 'connected':
        return 'excellent';
      case 'connecting':
        return 'good';
      case 'disconnected':
        return 'poor';
      default:
        return 'fair';
    }
  },

  // Screen sharing utilities
  shareScreen: async () => {
    try {
      console.log('Starting screen share...');
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          cursor: 'always'
        },
        audio: false
      });
      
      console.log('✅ Screen sharing started');
      return { success: true, stream };
    } catch (error) {
      console.error('❌ Screen sharing failed:', error);
      return { success: false, error };
    }
  },

  // Stop screen sharing
  stopScreenShare: (stream) => {
    if (stream) {
      stream.getTracks().forEach(track => {
        track.stop();
      });
      console.log('🛑 Screen sharing stopped');
    }
  },

  // Recording utilities
  startRecording: (stream, mimeType = 'video/webm') => {
    try {
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: mimeType
      });
      
      const chunks = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        
        // Download the recording
        const a = document.createElement('a');
        a.href = url;
        a.download = `recording-${Date.now()}.webm`;
        a.click();
        
        // Cleanup
        URL.revokeObjectURL(url);
      };
      
      mediaRecorder.start();
      console.log('🔴 Recording started');
      
      return { success: true, mediaRecorder };
    } catch (error) {
      console.error('❌ Recording failed:', error);
      return { success: false, error };
    }
  },

  // Stop recording
  stopRecording: (mediaRecorder) => {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      mediaRecorder.stop();
      console.log('⏹️ Recording stopped');
    }
  },

  // Error recovery
  handleMediaError: (error, fallbackAction = null) => {
    console.error('Media error:', error);
    
    const errorMessages = {
      'NotAllowedError': 'Camera/microphone permission denied. Please allow access in your browser.',
      'NotFoundError': 'No camera or microphone found. Please check your devices.',
      'NotReadableError': 'Camera/microphone is already in use by another application.',
      'OverconstrainedError': 'Camera does not meet the constraints.',
      'SecurityError': 'Camera access blocked. Please use HTTPS or localhost.',
      'TypeError': 'Browser does not support camera access.'
    };
    
    const message = errorMessages[error.name] || `Camera error: ${error.message}`;
    
    if (fallbackAction) {
      fallbackAction(message);
    }
    
    return message;
  },

  // Device switching
  switchCamera: async (currentStream, deviceId) => {
    try {
      if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
      }
      
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId } },
        audio: true
      });
      
      console.log('📹 Camera switched to:', deviceId);
      return { success: true, stream: newStream };
    } catch (error) {
      console.error('❌ Camera switch failed:', error);
      return { success: false, error };
    }
  }
};

export default VideoCallUtils;
