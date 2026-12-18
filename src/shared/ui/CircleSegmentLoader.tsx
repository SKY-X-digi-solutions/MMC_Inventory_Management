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
    const effectiveDelay = delayMs ?? 0;

    const [visible, setVisible] = useState(effectiveDelay <= 0);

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
        className={`flex flex-col items-center justify-center text-center ${
          fillContainer
            ? "absolute inset-0"
            : fullScreen
              ? "fixed inset-0 min-h-dvh px-4"
              : compact
                ? "w-full min-h-40 px-4 py-6"
                : "w-full min-h-[calc(100dvh-5rem)] px-4"
        } ${className}`}
      >
        <img
          src="/loading-circle.webp"
          alt=""
          aria-hidden="true"
          draggable={false}
          className={`loading-circle-rotate loading-circle-image block shrink-0 rounded-full origin-center object-cover ${compact ? "h-24 w-24" : "h-40 w-40"
            }`}
        />

        <span className="mt-4 font-semibold text-blue-700">
          {label}
        </span>
      </div>
    );
  };