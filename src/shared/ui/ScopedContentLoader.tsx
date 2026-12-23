"use client";

import React, { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";

interface ScopedContentLoaderProps {
  /** Ref to the workspace root container inside `<main>`. */
  containerRef: React.RefObject<HTMLElement | null>;
  isLoading: boolean;
  label?: string;
  /** Keep true only when a persistent tab bar sits above `containerRef` inside `<main>`. */
  clipToRootTop?: boolean;
}

interface OverlayBounds {
  top: number;
  left: number;
  width: number;
  height: number;
}

const mainScrollLockState = new WeakMap<
  HTMLElement,
  { count: number; prevOverflow: string }
>();

function acquireMainScrollLock(mainEl: HTMLElement) {
  const existing = mainScrollLockState.get(mainEl);
  if (existing) {
    existing.count += 1;
    return;
  }
  mainScrollLockState.set(mainEl, {
    count: 1,
    prevOverflow: mainEl.style.overflowY,
  });
  mainEl.style.overflowY = "hidden";
}

function releaseMainScrollLock(mainEl: HTMLElement) {
  const existing = mainScrollLockState.get(mainEl);
  if (!existing) return;
  existing.count -= 1;
  if (existing.count <= 0) {
    mainEl.style.overflowY = existing.prevOverflow;
    mainScrollLockState.delete(mainEl);
  }
}

function measureVisibleContentBounds(
  rootEl: HTMLElement | null,
  clipToRootTop: boolean
): OverlayBounds | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const mainEl = rootEl?.closest("main") ?? document.querySelector("main");
  if (mainEl) {
    const mainRect = mainEl.getBoundingClientRect();
    let top = mainRect.top;
    if (clipToRootTop && rootEl) {
      const rootRect = rootEl.getBoundingClientRect();
      if (rootRect.width > 0 || rootRect.height > 0) {
        top = Math.max(mainRect.top, Math.min(rootRect.top, mainRect.bottom));
      }
    }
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
 * Renders CircleSegmentLoader via portal centered inside the visible `<main>`
 * dashboard viewport (leaving sidebar and header clear and unblurred).
 * Computes bounds synchronously on first render so the loader always appears
 * immediately alongside the blurred content without missing or off-center frames.
 */
export const ScopedContentLoader: React.FC<ScopedContentLoaderProps> = React.memo(
  function ScopedContentLoader({
    containerRef,
    isLoading,
    label = "Loading...",
    clipToRootTop = false,
  }) {
    const [bounds, setBounds] = useState<OverlayBounds | null>(null);

    useLayoutEffect(() => {
      if (!isLoading) {
        setBounds(null);
        return;
      }

      const rootEl = containerRef.current;
      const mainEl = rootEl?.closest("main") ?? document.querySelector("main");
      let hasLock = false;
      let rafId: number | null = null;

      if (mainEl) {
        acquireMainScrollLock(mainEl);
        hasLock = true;
      }

      const measureNow = () => {
        const next = measureVisibleContentBounds(containerRef.current, clipToRootTop);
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
      if (clipToRootTop && rootEl) ro?.observe(rootEl);
      window.addEventListener("resize", scheduleMeasure);

      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        if (mainEl && hasLock) {
          releaseMainScrollLock(mainEl);
        }
        ro?.disconnect();
        window.removeEventListener("resize", scheduleMeasure);
      };
    }, [containerRef, isLoading, clipToRootTop]);

    if (!isLoading || typeof document === "undefined") {
      return null;
    }

    const effectiveBounds =
      bounds ?? measureVisibleContentBounds(containerRef.current, clipToRootTop);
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
  }
);
