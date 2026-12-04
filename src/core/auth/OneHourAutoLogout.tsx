"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Clock, ShieldAlert } from "lucide-react";
import { APP_CONFIG } from "@/core/config";

const ACTIVITY_KEY = "mmc_inv_last_activity_at";
const THROTTLE_MS = 60_000;

interface OneHourAutoLogoutProps {
  onLogout: () => void;
}

/**
 * Tracks wall-clock activity (Date.now) so continuous work stays signed in
 * and unattended sessions log out cleanly after 60 minutes.
 */
export const OneHourAutoLogout: React.FC<OneHourAutoLogoutProps> = ({ onLogout }) => {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastWriteRef = useRef<number>(0);

  const touchActivity = useCallback((force = false) => {
    if (typeof window === "undefined") return;
    const now = Date.now();
    if (force || now - lastWriteRef.current >= THROTTLE_MS) {
      lastWriteRef.current = now;
      localStorage.setItem(ACTIVITY_KEY, String(now));
    }
  }, []);

  useEffect(() => {
    touchActivity(true);

    const handleUserActivity = () => {
      if (secondsLeft === null) touchActivity(false);
    };

    const events = ["mousedown", "keydown", "scroll", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, handleUserActivity, { passive: true }));

    const checkElapsed = () => {
      const stored = Number(localStorage.getItem(ACTIVITY_KEY) || Date.now());
      const elapsed = Date.now() - stored;
      const remaining = APP_CONFIG.sessionIdleTimeoutMs - elapsed;

      if (remaining <= 0) {
        localStorage.removeItem(ACTIVITY_KEY);
        onLogout();
      } else if (remaining <= APP_CONFIG.sessionWarningBeforeMs) {
        setSecondsLeft(Math.ceil(remaining / 1000));
      } else {
        setSecondsLeft(null);
      }
    };

    const timer = window.setInterval(checkElapsed, 10_000);
    window.addEventListener("focus", checkElapsed);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkElapsed);
      events.forEach((ev) => window.removeEventListener(ev, handleUserActivity));
    };
  }, [onLogout, secondsLeft, touchActivity]);

  if (secondsLeft === null) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-white border-2 border-amber-400 rounded-2xl p-4 shadow-xl flex items-start gap-3">
      <div className="p-2 bg-amber-50 text-amber-600 rounded-xl shrink-0">
        <ShieldAlert className="w-5 h-5" />
      </div>
      <div className="space-y-2 text-sm">
        <div className="font-semibold text-slate-900 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          <span>Inactive session ending in {Math.max(1, Math.ceil(secondsLeft / 60))} min</span>
        </div>
        <p className="text-[13px] text-slate-600">
          Click below to continue working without signing out.
        </p>
        <button
          type="button"
          onClick={() => {
            touchActivity(true);
            setSecondsLeft(null);
          }}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg cursor-pointer"
        >
          Stay Signed In
        </button>
      </div>
    </div>
  );
};

