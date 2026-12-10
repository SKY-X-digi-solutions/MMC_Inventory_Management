"use client";

import React, { useEffect, useState } from "react";

interface CircleSegmentLoaderProps {
  label?: string;
  fullScreen?: boolean;
  compact?: boolean;
  delayMs?: number;
  className?: string;
  fillContainer?: boolean;
}

export const CircleSegmentLoader: React.FC<
  CircleSegmentLoaderProps
> = ({
  label = "Loading...",
  fullScreen = false,
  compact = false,
  delayMs,
  className = "",
  fillContainer = false,
}) => {
    const effectiveDelay = delayMs ?? (fullScreen ? 0 : 150);

    const [visible, setVisible] = useState(effectiveDelay <= 0);
    const [imageError, setImageError] = useState(false);

    useEffect(() => {
      if (effectiveDelay <= 0) {
        setVisible(true);
        return;
      }

      setVisible(false);

      const timer = window.setTimeout(() => {
        setVisible(true);
      }, effectiveDelay);

      return () => window.clearTimeout(timer);
    }, [effectiveDelay]);

    if (!visible) return null;

    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        className={`flex w-full flex-col items-center justify-center text-center ${
          fillContainer
            ? "h-full min-h-full"
            : fullScreen
              ? "min-h-dvh px-4"
              : compact
                ? "min-h-40 px-4 py-6"
                : "min-h-[calc(100dvh-5rem)] px-4"
        } ${className}`}
      >
        {imageError ? (
          <div
            aria-hidden="true"
            className={`loading-circle-rotate rounded-full border-[8px] border-blue-200 border-t-blue-600 ${compact ? "h-16 w-16" : "h-24 w-24"
              }`}
          />
        ) : (
          <img
            src="/loading-circle.webp"
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => setImageError(true)}
            className={`loading-circle-rotate block object-contain ${compact ? "h-24 w-24" : "h-40 w-40"
              }`}
          />
        )}

        <span className="mt-4 font-semibold text-blue-700">
          {label}
        </span>
      </div>
    );
  };