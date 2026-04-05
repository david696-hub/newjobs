import { useEffect, useRef, useState, useCallback } from "react";
import { Phone, PhoneOff, Mic, MicOff, Video, VideoOff, Monitor, Users, Settings } from "lucide-react";
import { useDarkMode } from "../contexts/DarkModeContext";
import EnhancedIncomingCallModal from "./EnhancedIncomingCallModal";

// ICE Servers Configuration with TURN support
const ICE_SERVERS = {
  iceServers: [
    // STUN server (free)
    { urls: "stun:stun.l.google.com:19302" },
    
    // TURN server configuration (replace with your TURN server)
    // {
    //   urls: "turn:your-turn-server.com:3478",
    //   username: "your-username",
    //   credential: "your-password"
    // },
    
    // Coturn (public TURN server for testing)
    {
      urls: "turn:openrelay.metered.ca:80",
      username: "openrelayproject",
      credential: "openrelayproject"
    }
  ]
};

const VideoTile = ({ stream, muted, name, isLocal, onToggleMute, onToggleVideo }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative bg-surface-strong rounded-2xl overflow-hidden shadow-professional border border-border">
      {/* Video element */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={`w-full h-full object-cover ${isLocal ? 'transform scale-x-[-1]' : ''}`}
      />
      
      {/* Muted indicator */}
      {muted && (
        <div className="absolute top-4 left-4 bg-danger/90 text-white px-2 py-1 rounded-full text-xs font-semibold flex items-center gap-1">
          <MicOff className="w-3 h-3" />
          Muted
        </div>
      )}
      
      {/* Name overlay */}
      <div className="absolute bottom-4 left-4 right-4 bg-black/60 text-white px-3 py-2 rounded-lg">
        <div className="flex items-center justify-between">
          <span className="font-medium truncate">{name || 'Unknown'}</span>
          {isLocal && <span className="text-xs bg-primary-600 px-2 py-1 rounded">You</span>}
        </div>
      </div>
      
      {/* Local controls overlay */}
      {isLocal && (
        <div className="absolute top-4 right-4 flex gap-2">
          <button
            onClick={onToggleMute}
            className="bg-black/60 hover:bg-black/80 text-white p-2 rounded-full transition-colors"
            title={muted ? "Unmute" : "Mute"}
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            onClick={onToggleVideo}
            className="bg-black/60 hover:bg-black/80 text-white p-2 rounded-full transition-colors"
            title="Toggle Video"
          >
            <Video className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

export default function EnhancedVideoRoom({ roomId, displayName, onStatusChange }) {
  const { isDarkMode } = useDarkMode();
  
  // State management
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const [participants, setParticipants] = useState([]);
  const [isMuted, setIsMuted] = useState(true); // Muted by default
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [incomingCall, setIncomingCall] = useState(null);
  const [mediaError, setMediaError] = useState(null);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  
  // Refs
  const socketRef = useRef(null);
  const localVideoRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const localStreamRef = useRef(null);

  // Get socket connection
  const getSocket = useCallback(() => {
    if (!socketRef.current) {
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('userId');
      const username = localStorage.getItem('username');
      
      socketRef.current = io(process.env.REACT_APP_SIGNALING_URL || 'http://localhost:5000', {
        auth: { token, userId, username },
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
      });
      
      // Socket event handlers
      socketRef.current.on('connect', () => {
        console.log('Connected to signaling server');
        setConnectionStatus('connected');
      });
      
      socketRef.current.on('disconnect', () => {
        console.log('Disconnected from signaling server');
        setConnectionStatus('disconnected');
      });
      
      // Incoming call handler
      socketRef.current.on('incoming-call', ({ from, roomId: callRoomId, callerName, callerAvatar }) => {
        console.log('Incoming call from:', callerName);
        setIncomingCall({
          from,
          roomId: callRoomId,
          callerName,
          callerAvatar
        });
      });
      
      // Call accepted handler
      socketRef.current.on('call-accepted', ({ roomId: acceptedRoomId }) => {
        if (acceptedRoomId === roomId) {
          console.log('Call accepted, joining room:', roomId);
          setIncomingCall(null);
          joinRoom();
        }
      });
      
      // Call declined handler
      socketRef.current.on('call-declined', ({ roomId: declinedRoomId, reason }) => {
        if (declinedRoomId === roomId) {
          console.log('Call declined:', reason);
          setIncomingCall(null);
        }
      });
      
      // WebRTC signaling handlers
      socketRef.current.on('offer', async ({ from, sdp }) => {
        console.log('Received offer from:', from);
        await handleOffer(from, sdp);
      });
      
      socketRef.current.on('answer', async ({ from, sdp }) => {
        console.log('Received answer from:', from);
        await handleAnswer(from, sdp);
      });
      
      socketRef.current.on('ice-candidate', async ({ from, candidate }) => {
        console.log('Received ICE candidate from:', from);
        await handleIceCandidate(from, candidate);
      });
      
      // Room state updates
      socketRef.current.on('room-users', ({ users }) => {
        console.log('Room users updated:', users);
        setParticipants(users);
      });
      
      socketRef.current.on('user-joined', ({ user }) => {
        console.log('User joined room:', user.displayName);
        setParticipants(prev => [...prev.filter(p => p.socketId !== user.socketId), user]);
      });
      
      socketRef.current.on('user-left', ({ user }) => {
        console.log('User left room:', user.displayName);
        setParticipants(prev => prev.filter(p => p.socketId !== user.socketId));
        
        // Clean up peer connection
        const peerConnection = peerConnectionsRef.current.get(user.socketId);
        if (peerConnection) {
          peerConnection.close();
          peerConnectionsRef.current.delete(user.socketId);
        }
        
        // Remove remote stream
        setRemoteStreams(prev => {
          const newStreams = new Map(prev);
          newStreams.delete(user.socketId);
          return newStreams;
        });
      });
    }
    
    return socketRef.current;
  }, [roomId]);

  // Initialize local media
  const initializeLocalStream = useCallback(async () => {
    try {
      console.log('Requesting camera and microphone access...');
      
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        },
        audio: true
      });
      
      console.log('Local stream obtained successfully');
      setLocalStream(stream);
      localStreamRef.current = stream;
      
      // Set local video
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      
      setMediaError(null);
      return stream;
    } catch (error) {
      console.error('Error accessing media devices:', error);
      setMediaError(`Camera/Microphone access denied: ${error.message}`);
      throw error;
    }
  }, []);

  // Create peer connection
  const createPeerConnection = useCallback((socketId) => {
    console.log('Creating peer connection for:', socketId);
    
    const peerConnection = new RTCPeerConnection(ICE_SERVERS);
    
    // Add local stream tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        peerConnection.addTrack(track, localStreamRef.current);
      });
    }
    
    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        console.log('Sending ICE candidate to:', socketId);
        getSocket().emit('ice-candidate', {
          to: socketId,
          candidate: event.candidate
        });
      }
    };
    
    // Handle remote streams
    peerConnection.ontrack = (event) => {
      console.log('Received remote stream from:', socketId);
      if (event.streams[0]) {
        setRemoteStreams(prev => {
          const newStreams = new Map(prev);
          newStreams.set(socketId, event.streams[0]);
          return newStreams;
        });
      }
    };
    
    peerConnectionsRef.current.set(socketId, peerConnection);
    return peerConnection;
  }, []);

  // Handle offer
  const handleOffer = useCallback(async (from, sdp) => {
    try {
      const peerConnection = createPeerConnection(from);
      
      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      
      console.log('Sending answer to:', from);
      getSocket().emit('answer', {
        to: from,
        sdp: answer
      });
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  }, [createPeerConnection]);

  // Handle answer
  const handleAnswer = useCallback(async (from, sdp) => {
    try {
      const peerConnection = peerConnectionsRef.current.get(from);
      if (!peerConnection) return;
      
      await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
      console.log('Answer set for peer:', from);
    } catch (error) {
      console.error('Error handling answer:', error);
    }
  }, []);

  // Handle ICE candidate
  const handleIceCandidate = useCallback(async (from, candidate) => {
    try {
      const peerConnection = peerConnectionsRef.current.get(from);
      if (!peerConnection) return;
      
      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      console.log('ICE candidate added for peer:', from);
    } catch (error) {
      console.error('Error handling ICE candidate:', error);
    }
  }, []);

  // Join room
  const joinRoom = useCallback(async () => {
    try {
      if (!localStreamRef.current) {
        await initializeLocalStream();
      }
      
      console.log('Joining room:', roomId);
      const socket = getSocket();
      
      socket.emit('join-room', {
        roomId,
        displayName: displayName || 'Guest'
      });
      
      setConnectionStatus('connecting');
    } catch (error) {
      console.error('Error joining room:', error);
      setMediaError('Failed to join room. Please check camera permissions.');
    }
  }, [roomId, displayName, getSocket, initializeLocalStream]);

  // Start call
  const startCall = useCallback((targetUserId) => {
    const socket = getSocket();
    const newRoomId = `room-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    socket.emit('call-user', {
      targetUserId,
      roomId: newRoomId,
      displayName: displayName || 'Guest'
    });
    
    setConnectionStatus('calling');
  }, [getSocket, displayName]);

  // Accept call
  const acceptCall = useCallback(() => {
    if (incomingCall) {
      const socket = getSocket();
      socket.emit('call-accept', {
        to: incomingCall.from,
        roomId: incomingCall.roomId
      });
    }
  }, [incomingCall, getSocket]);

  // Decline call
  const declineCall = useCallback(() => {
    if (incomingCall) {
      const socket = getSocket();
      socket.emit('call-decline', {
        to: incomingCall.from,
        roomId: incomingCall.roomId,
        reason: 'declined'
      });
      setIncomingCall(null);
    }
  }, [incomingCall, getSocket]);

  // Leave room
  const leaveRoom = useCallback(() => {
    const socket = getSocket();
    socket.emit('leave-room', { roomId });
    
    // Close all peer connections
    peerConnectionsRef.current.forEach((peerConnection) => {
      peerConnection.close();
    });
    peerConnectionsRef.current.clear();
    
    // Stop local stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => track.stop());
    }
    
    setRemoteStreams(new Map());
    setParticipants([]);
    setConnectionStatus('disconnected');
  }, [roomId, getSocket]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  }, [isMuted, localStreamRef]);

  // Toggle video
  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach(track => {
        track.enabled = !track.enabled;
      });
      setIsVideoOff(!isVideoOff);
    }
  }, [isVideoOff, localStreamRef]);

  // Share screen
  const shareScreen = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true
      });
      
      // Replace video track in all peer connections
      peerConnectionsRef.current.forEach((peerConnection) => {
        const videoTrack = screenStream.getVideoTracks()[0];
        const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
        if (sender) {
          sender.replaceTrack(videoTrack);
        }
      });
      
      setIsSharingScreen(true);
      
      // Handle screen share end
      screenStream.getVideoTracks()[0].onended = async () => {
        // Restore camera
        if (localStreamRef.current) {
          const videoTrack = localStreamRef.current.getVideoTracks()[0];
          peerConnectionsRef.current.forEach((peerConnection) => {
            const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
            if (sender) {
              sender.replaceTrack(videoTrack);
            }
          });
        }
        setIsSharingScreen(false);
      };
    } catch (error) {
      console.error('Error sharing screen:', error);
    }
  }, [peerConnectionsRef, localStreamRef]);

  // Initialize media on mount
  useEffect(() => {
    initializeLocalStream().catch(console.error);
  }, [initializeLocalStream]);

  // Calculate grid layout
  const getGridClass = (count) => {
    if (count === 0) return 'col-span-12';
    if (count === 1) return 'col-span-12';
    if (count === 2) return 'col-span-6';
    if (count === 3) return 'col-span-4';
    if (count <= 4) return 'col-span-6';
    return 'col-span-4';
  };

  const totalParticipants = participants.length + 1; // +1 for local user

  return (
    <div className="min-h-screen bg-bg-primary text-text-primary">
      {/* Header */}
      <div className="bg-surface-strong border-b border-border p-4 shadow-professional">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold">Video Room: {roomId}</h1>
            <div className="flex items-center gap-2 text-sm text-text-secondary">
              <Users className="w-4 h-4" />
              {totalParticipants} participant{totalParticipants !== 1 ? 's' : ''}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              connectionStatus === 'connected' ? 'bg-success text-white' : 
              connectionStatus === 'connecting' ? 'bg-warning text-white' : 
              'bg-danger text-white'
            }`}>
              {connectionStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Video Grid */}
      <div className="flex-1 p-4">
        <div className="max-w-7xl mx-auto h-full">
          <div className={`grid grid-cols-12 gap-4 h-full ${getGridClass(totalParticipants)}`}>
            {/* Local video */}
            <div className="relative">
              <VideoTile
                stream={localStream}
                muted={isMuted}
                name={displayName || 'You'}
                isLocal={true}
                onToggleMute={toggleMute}
                onToggleVideo={toggleVideo}
              />
            </div>
            
            {/* Remote videos */}
            {Array.from(remoteStreams.entries()).map(([socketId, stream]) => {
              const participant = participants.find(p => p.socketId === socketId);
              return (
                <div key={socketId} className="relative">
                  <VideoTile
                    stream={stream}
                    muted={false}
                    name={participant?.displayName || 'Unknown'}
                    isLocal={false}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-surface-strong border-t border-border p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-4">
          <button
            onClick={leaveRoom}
            className="flex items-center gap-2 px-6 py-3 bg-danger text-white rounded-2xl font-semibold hover:bg-red-600 transition-all"
          >
            <PhoneOff className="w-5 h-5" />
            Leave Call
          </button>
          
          <button
            onClick={toggleMute}
            className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold transition-all ${
              isMuted 
                ? 'bg-warning text-white hover:bg-yellow-600' 
                : 'bg-surface border border-border hover:bg-surface-soft'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            {isMuted ? 'Unmute' : 'Mute'}
          </button>
          
          <button
            onClick={toggleVideo}
            className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold transition-all ${
              isVideoOff 
                ? 'bg-warning text-white hover:bg-yellow-600' 
                : 'bg-surface border border-border hover:bg-surface-soft'
            }`}
          >
            <Video className="w-5 h-5" />
            {isVideoOff ? 'Start Video' : 'Stop Video'}
          </button>
          
          <button
            onClick={shareScreen}
            className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-semibold transition-all ${
              isSharingScreen 
                ? 'bg-success text-white hover:bg-green-600' 
                : 'bg-surface border border-border hover:bg-surface-soft'
            }`}
          >
            <Monitor className="w-5 h-5" />
            {isSharingScreen ? 'Stop Share' : 'Share Screen'}
          </button>
        </div>
      </div>

      {/* Incoming Call Modal */}
      <EnhancedIncomingCallModal
        open={!!incomingCall}
        callerName={incomingCall?.callerName}
        callerAvatar={incomingCall?.callerAvatar}
        roomId={incomingCall?.roomId}
        onAccept={acceptCall}
        onDecline={declineCall}
      />

      {/* Media Error Display */}
      {mediaError && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="bg-surface-strong rounded-2xl p-6 max-w-md w-full mx-4 border-2 border-danger">
            <div className="text-center">
              <div className="w-16 h-16 bg-danger rounded-full flex items-center justify-center mx-auto mb-4">
                <Video className="w-8 h-8 text-white" />
              </div>
              <h3 className="text-xl font-bold text-text-primary mb-2">Camera Access Required</h3>
              <p className="text-text-secondary mb-4">{mediaError}</p>
              <button
                onClick={() => window.location.reload()}
                className="px-6 py-3 bg-primary text-white rounded-2xl font-semibold hover:bg-primary-600 transition-all"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
