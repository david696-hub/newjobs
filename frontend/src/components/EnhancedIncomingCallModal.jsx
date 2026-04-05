import { useEffect, useState } from "react";
import { Phone, X, Video, User } from "lucide-react";

export default function EnhancedIncomingCallModal({ 
  open, 
  callerName, 
  callerAvatar, 
  roomId, 
  onAccept, 
  onDecline,
  autoCloseDelay = 30000 // Auto close after 30 seconds
}) {
  const [timeLeft, setTimeLeft] = useState(autoCloseDelay / 1000);
  const [isRinging, setIsRinging] = useState(false);

  useEffect(() => {
    if (!open) {
      setTimeLeft(autoCloseDelay / 1000);
      setIsRinging(false);
      return;
    }

    setIsRinging(true);
    
    // Countdown timer
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          onDecline(); // Auto decline when time runs out
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [open, onDecline, autoCloseDelay]);

  if (!open) return null;

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center">
      <div className="bg-surface-strong rounded-3xl p-8 max-w-md w-full mx-4 border-2 border-accent shadow-professional-lg animate-pulse">
        {/* Header with caller info */}
        <div className="text-center mb-6">
          <div className="relative inline-block">
            {/* Avatar or initials */}
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white text-3xl font-bold shadow-lg mb-4">
              {callerAvatar ? (
                <img 
                  src={callerAvatar} 
                  alt={callerName}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="flex items-center justify-center w-full h-full">
                  <User className="w-12 h-12" />
                </div>
              )}
            </div>
            
            {/* Ringing indicator */}
            {isRinging && (
              <div className="absolute -top-2 -right-2">
                <div className="w-6 h-6 bg-green-500 rounded-full animate-ping">
                  <Phone className="w-4 h-4 text-white m-1" />
                </div>
              </div>
            )}
          </div>
          
          <h2 className="text-2xl font-bold text-text-primary mb-2">
            {callerName || "Unknown Caller"}
          </h2>
          
          <p className="text-text-secondary mb-4">
            is inviting you to video call
            <span className="block text-sm text-accent mt-1">Room: {roomId}</span>
          </p>
        </div>

        {/* Timer */}
        <div className="text-center mb-6">
          <div className="text-4xl font-mono font-bold text-text-primary mb-2">
            {formatTime(timeLeft)}
          </div>
          <p className="text-sm text-text-secondary">
            {timeLeft > 10 ? 'Ring...' : timeLeft > 5 ? 'Answer soon...' : 'Ending...'}
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex gap-4 justify-center">
          <button
            onClick={onDecline}
            className="flex items-center gap-2 px-8 py-4 bg-danger text-white rounded-2xl font-semibold hover:bg-red-600 transition-all transform hover:scale-105 shadow-lg"
          >
            <X className="w-5 h-5" />
            Decline
          </button>
          
          <button
            onClick={onAccept}
            className="flex items-center gap-2 px-8 py-4 bg-success text-white rounded-2xl font-semibold hover:bg-green-600 transition-all transform hover:scale-105 shadow-lg animate-pulse"
          >
            <Video className="w-5 h-5" />
            Accept
          </button>
        </div>

        {/* Additional info */}
        <div className="mt-6 text-center">
          <p className="text-xs text-text-secondary">
            Click Accept to join the video call
          </p>
        </div>
      </div>
    </div>
  );
}
