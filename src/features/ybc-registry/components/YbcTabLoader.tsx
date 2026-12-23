"use client";

import React, { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";

interface YbcTabLoaderProps {
  containerRef: React.RefObject<HTMLElement | null>;
  isLoading: boolean;
  label?: string;
}

interface OverlayBounds {
  top: number;
  left: number;
  width: number;
  height: number;
}

function measureYbcContentBounds(rootEl: HTMLElement | null): OverlayBounds | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const mainEl = rootEl?.closest("main") ?? document.querySelector("main");
  if (mainEl) {
    const mainRect = mainEl.getBoundingClientRect();
    const rootRect = rootEl ? rootEl.getBoundingClientRect() : null;
    const hasVisibleRoot = Boolean(
      rootRect && (rootRect.width > 0 || rootRect.height > 0)
    );
    const top =
      hasVisibleRoot && rootRect
        ? Math.max(mainRect.top, Math.min(rootRect.top, mainRect.bottom))
        : mainRect.top;
    return {
      top: Math.round(top),
      left: Math.round(mainRect.left),
      width: Math.round(mainRect.width),
      height: Math.max(160, Math.round(mainRect.bottom - top)),
    };
  }

  return {
    top: 0,
    left: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

/**
 * YBC-scoped portal loader that renders CircleSegmentLoader centered inside the
 * visible `<main>` area below the YBC tab switcher, outside both the blurred
 * workspace wrapper and the transformed `.ybc-panel-enter` container.
 */
export const YbcTabLoader: React.FC<YbcTabLoaderProps> = React.memo(function YbcTabLoader({
  containerRef,
  isLoading,
  label = "Loading...",
}) {
  const [bounds, setBounds] = useState<OverlayBounds | null>(null);

  useLayoutEffect(() => {
    if (!isLoading) {
      setBounds(null);
      return;
    }

    const rootEl = containerRef.current;
    const mainEl = rootEl?.closest("main") ?? document.querySelector("main");
    let prevMainOverflow: string | null = null;
    let rafId: number | null = null;

    if (mainEl) {
      prevMainOverflow = mainEl.style.overflowY;
      mainEl.style.overflowY = "hidden";
    }

    const measureNow = () => {
      const next = measureYbcContentBounds(containerRef.current);
      if (!next) return;
      setBounds((prev) =>
        prev &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : next
      );
    };

    const scheduleMeasure = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measureNow();
      });
    };

    measureNow();

    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleMeasure) : null;
    if (mainEl) ro?.observe(mainEl);
    window.addEventListener("resize", scheduleMeasure);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (mainEl && prevMainOverflow !== null) {
        mainEl.style.overflowY = prevMainOverflow;
      }
      ro?.disconnect();
      window.removeEventListener("resize", scheduleMeasure);
    };
  }, [containerRef, isLoading]);

  if (!isLoading || typeof document === "undefined") {
    return null;
  }

  const effectiveBounds = bounds ?? measureYbcContentBounds(containerRef.current);
  if (!effectiveBounds) return null;

  return createPortal(
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        top: effectiveBounds.top,
        left: effectiveBounds.left,
        width: effectiveBounds.width,
        height: effectiveBounds.height,
        zIndex: 55,
        backgroundColor: "rgba(248, 250, 252, 0.35)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        touchAction: "none",
        overscrollBehavior: "none",
      }}
    >
      <CircleSegmentLoader fillContainer label={label} />
    </div>,
    document.body
  );
});
