import { useEffect, useRef } from "react";
import { useDarkMode } from "../contexts/DarkModeContext";
import { useVideoRoom } from "../hooks/useVideoRoom";

export default function VideoRoomCall({ roomId, displayName, onStatusChange }) {
  const { isDarkMode } = useDarkMode();
  const {
    connectionStatus,
    iceTransportMode,
    mediaError,
    localVideoRef,
    remotePeers,
    muted,
    cameraOff,
    recording,
    toggleMute,
    toggleCamera,
    shareScreen,
    startRecording,
    stopRecording,
    leave,
  } = useVideoRoom({
    roomId,
    displayName,
    onStatusChange,
  });

  return (
    <div className="w-full">
      {mediaError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <div className="font-semibold">Camera or microphone error</div>
          <div className="mt-1 text-sm">{mediaError}</div>
          <div className="mt-2 text-sm">
            Use `http://localhost` for local development, or HTTPS/ngrok for non-localhost testing. Add a TURN server if peers are still unable to connect across strict NATs.
          </div>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="rounded bg-slate-100 px-3 py-1 text-sm text-slate-700">
          Status: {connectionStatus}
        </div>
        <div className="rounded bg-slate-100 px-3 py-1 text-sm text-slate-700">
          Transport: {iceTransportMode}
        </div>
        <button className="rounded bg-gray-200 px-3 py-1 hover:bg-gray-300" onClick={toggleMute}>
          {muted ? "Unmute" : "Mute"}
        </button>
        <button className="rounded bg-gray-200 px-3 py-1 hover:bg-gray-300" onClick={toggleCamera}>
          {cameraOff ? "Turn Camera On" : "Turn Camera Off"}
        </button>
        <button className="rounded bg-gray-200 px-3 py-1 hover:bg-gray-300" onClick={shareScreen}>
          Share Screen
        </button>
        {!recording ? (
          <button className="rounded bg-gray-200 px-3 py-1 hover:bg-gray-300" onClick={startRecording}>
            Start Recording
          </button>
        ) : (
          <button className="rounded bg-red-500 px-3 py-1 text-white hover:bg-red-600" onClick={stopRecording}>
            Stop Recording
          </button>
        )}
        <button className="ml-auto rounded bg-red-100 px-3 py-1 text-red-700 hover:bg-red-200" onClick={leave}>
          Leave
        </button>
      </div>

      <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        Room `{roomId}` is running in mesh mode. Each participant connects directly to every other participant, so reliability depends on working ICE negotiation and becomes expensive as the room grows.
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="relative overflow-hidden rounded bg-black">
          <video ref={localVideoRef} autoPlay playsInline muted className="h-56 w-full object-cover" />
          <div className="absolute bottom-1 left-2 rounded bg-black/40 px-2 py-0.5 text-sm text-white">
            {displayName || "Me"}
          </div>
        </div>

        {remotePeers.map((peer) => (
          <RemoteVideo key={peer.socketId} stream={peer.stream} label={peer.label} />
        ))}
      </div>

      <div
        className={`mt-4 rounded-lg border p-3 text-sm ${
          isDarkMode ? "border-slate-700 bg-slate-900 text-slate-300" : "border-slate-200 bg-white text-slate-700"
        }`}
      >
        TURN note: Google STUN is included automatically. Add `VITE_TURN_URL`, `VITE_TURN_USER`, and `VITE_TURN_PASS` when users are behind symmetric NAT, corporate firewalls, or mobile carriers that block direct peer-to-peer paths.
      </div>
    </div>
  );
}

function RemoteVideo({ stream, label }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative overflow-hidden rounded bg-black">
      <video ref={ref} autoPlay playsInline className="h-56 w-full object-cover" />
      <div className="absolute bottom-1 left-2 rounded bg-black/40 px-2 py-0.5 text-sm text-white">
        {label || "Participant"}
      </div>
    </div>
  );
}
