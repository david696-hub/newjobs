import { useEffect, useRef, useState } from "react";
import Modal from "./ui/Modal";

const DEFAULT_AUTO_CLOSE_DELAY = 30000;

export default function IncomingCallModal({
  open,
  callerName,
  roomId,
  onAccept,
  onDecline,
  autoCloseDelay = DEFAULT_AUTO_CLOSE_DELAY,
}) {
  const [timeLeft, setTimeLeft] = useState(Math.ceil(autoCloseDelay / 1000));
  const autoDeclinedRef = useRef(false);
  const audioContextRef = useRef(null);
  const ringtoneIntervalRef = useRef(null);

  useEffect(() => {
    if (!open) {
      autoDeclinedRef.current = false;
      setTimeLeft(Math.ceil(autoCloseDelay / 1000));
      return;
    }

    autoDeclinedRef.current = false;
    setTimeLeft(Math.ceil(autoCloseDelay / 1000));

    const stopRingtone = () => {
      if (ringtoneIntervalRef.current) {
        window.clearInterval(ringtoneIntervalRef.current);
        ringtoneIntervalRef.current = null;
      }

      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }

      if (navigator.vibrate) {
        navigator.vibrate(0);
      }
    };

    const playBeep = () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      try {
        if (!audioContextRef.current || audioContextRef.current.state === "closed") {
          audioContextRef.current = new AudioContextClass();
        }

        const context = audioContextRef.current;
        if (context.state === "suspended") {
          context.resume().catch(() => {});
        }

        const oscillator = context.createOscillator();
        const gainNode = context.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(880, context.currentTime);
        gainNode.gain.setValueAtTime(0.0001, context.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.35);
        oscillator.connect(gainNode);
        gainNode.connect(context.destination);
        oscillator.start(context.currentTime);
        oscillator.stop(context.currentTime + 0.36);
      } catch (error) {
        console.warn("Unable to play incoming call ringtone", error);
      }
    };

    playBeep();
    ringtoneIntervalRef.current = window.setInterval(playBeep, 1800);
    if (navigator.vibrate) {
      navigator.vibrate([250, 150, 250, 800]);
    }

    const countdownTimer = window.setInterval(() => {
      setTimeLeft((current) => {
        if (current <= 1) {
          window.clearInterval(countdownTimer);
          stopRingtone();
          if (!autoDeclinedRef.current) {
            autoDeclinedRef.current = true;
            onDecline?.("missed");
          }
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(countdownTimer);
      stopRingtone();
    };
  }, [autoCloseDelay, onDecline, open]);

  const handleAccept = () => {
    autoDeclinedRef.current = true;
    onAccept?.();
  };

  const handleDecline = () => {
    autoDeclinedRef.current = true;
    onDecline?.("declined");
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <Modal open={open} onClose={handleDecline} title="Incoming Video Call">
      <div className="space-y-6">
        <div className="rounded-3xl border border-sky-200/60 bg-gradient-to-br from-sky-50 to-white p-6 text-center dark:border-sky-500/20 dark:from-sky-500/10 dark:to-slate-900">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-2xl font-bold text-white shadow-lg">
            {String(callerName || "C")
              .slice(0, 1)
              .toUpperCase()}
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{callerName || "Unknown caller"}</div>
          <div className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            is inviting you to join room <span className="font-semibold">{roomId}</span>
          </div>
          <div className="mt-4 inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
            Ringing {timeLeft > 0 ? `| ${formatTime(timeLeft)}` : ""}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            onClick={handleDecline}
            className="rounded-2xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Decline
          </button>
          <button
            onClick={handleAccept}
            className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-500"
          >
            Accept
          </button>
        </div>
      </div>
    </Modal>
  );
}
