"use client";

import React, { useEffect, useState } from "react";

interface CircleSegmentLoaderProps {
  label?: string;
  fullScreen?: boolean;
  compact?: boolean;
  delayMs?: number;
  className?: string;
}

/**
 * Large smooth blue gradient ring with rounded leading cap and "Loading..." label
 * for dashboard and workspace page loading states.
 */
export const CircleSegmentLoader: React.FC<CircleSegmentLoaderProps> = ({
  label = "Loading...",
  fullScreen = false,
  compact = false,
  delayMs,
  className = "",
}) => {
  const effectiveDelay = delayMs !== undefined ? delayMs : fullScreen ? 0 : 150;
  const [visible, setVisible] = useState(effectiveDelay === 0);

  useEffect(() => {
    if (effectiveDelay === 0) {
      setVisible(true);
      return;
    }
    const timer = setTimeout(() => setVisible(true), effectiveDelay);
    return () => clearTimeout(timer);
  }, [effectiveDelay]);

  if (!visible) return null;

  const spinnerSize = compact ? "w-24 h-24 sm:w-28 sm:h-28" : "w-44 h-44 sm:w-56 sm:h-56";

  const content = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center select-none ${
        compact ? "py-8 px-4" : "min-h-[50vh] py-12 px-6"
      } ${
        !fullScreen && !compact
          ? "rounded-2xl bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff]"
          : ""
      } ${className}`}
    >
      <div
        aria-hidden="true"
        className={`${spinnerSize} rounded-full animate-spin`}
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, rgba(219,234,254,0.2) 65deg, #60b5ff 185deg, #1e80ff 285deg, #0052ff 352deg, transparent 360deg)",
          WebkitMask:
            "radial-gradient(farthest-side, transparent calc(100% - 16%), #000 calc(100% - 16% + 1px))",
          mask:
            "radial-gradient(farthest-side, transparent calc(100% - 16%), #000 calc(100% - 16% + 1px))",
          animationDuration: "0.95s",
          animationTimingFunction: "linear",
          willChange: "transform",
        }}
      />

      <span
        className={`font-bold tracking-tight text-[#0055ff] ${
          compact ? "text-sm mt-3" : "text-lg sm:text-xl mt-5"
        }`}
      >
        {label}
      </span>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff] font-sans p-6">
        {content}
      </div>
    );
  }

  return content;
};
