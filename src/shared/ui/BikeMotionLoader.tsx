"use client";

import React, { useEffect, useState } from "react";

interface BikeMotionLoaderProps {
  label?: string;
  fullScreen?: boolean;
  compact?: boolean;
  exitToRight?: boolean;
  passOnce?: boolean;
  startHalf?: boolean;
  delayMs?: number;
  onAnimationEnd?: () => void;
  className?: string;
}

/**
 * Extra-large blue sportbike driving from left to right while a page loads.
 * Uses the exact bike image and renders only the moving bike.
 */
export const BikeMotionLoader: React.FC<BikeMotionLoaderProps> = ({
  label = "Loading...",
  fullScreen = false,
  compact = false,
  exitToRight = false,
  passOnce = false,
  startHalf = false,
  delayMs,
  onAnimationEnd,
  className = "",
}) => {
  const effectiveDelay =
    delayMs !== undefined ? delayMs : fullScreen || exitToRight || passOnce || startHalf ? 0 : 150;
  const [visible, setVisible] = useState(effectiveDelay === 0);

  useEffect(() => {
    if (effectiveDelay === 0) {
      setVisible(true);
      return;
    }
    const timer = setTimeout(() => setVisible(true), effectiveDelay);
    return () => clearTimeout(timer);
  }, [effectiveDelay]);

  if (!visible) {
    return null;
  }
  const bikeSize = compact
    ? "w-[64vw] max-w-[640px] min-w-[280px] h-auto"
    : "w-[78vw] max-w-[980px] min-w-[320px] h-auto";

  const animClass = startHalf
    ? "animate-bike-start-half"
    : passOnce
    ? "animate-bike-pass-once"
    : exitToRight
    ? "animate-bike-exit-right"
    : "animate-bike-ride";

  const bikeVisual = (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`relative w-full overflow-hidden flex items-center justify-center select-none ${
        compact ? "min-h-[220px]" : "min-h-[52vh]"
      } ${
        !fullScreen && !exitToRight
          ? "rounded-2xl bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff]"
          : ""
      } ${className}`}
    >
      <div
        onAnimationEnd={onAnimationEnd}
        className={`${animClass} mix-blend-multiply flex items-center justify-center`}
      >
        <img
          src="/loading-bike-v3.jpg"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          className={`${bikeSize} object-contain pointer-events-none`}
          style={{
            filter: "brightness(1.09) contrast(1.2) saturate(1.25)",
          }}
        />
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff] overflow-hidden">
        {bikeVisual}
      </div>
    );
  }

  return bikeVisual;
};
