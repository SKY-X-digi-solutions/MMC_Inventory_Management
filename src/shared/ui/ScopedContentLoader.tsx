"use client";

import React, { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";

interface ScopedContentLoaderProps {
  /** Ref to the workspace root container (below any page-level tab bars). */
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

// Module-level coordinator so at most ONE scoped CircleSegmentLoader renders at a time
// and `<main>` scroll locking stays balanced even across overlapping mount/unmount cycles.
const activeLoaderIds: symbol[] = [];
const activeLoaderListeners = new Set<() => void>();
const mainScrollLockState = new WeakMap<
  HTMLElement,
  { count: number; prevOverflow: string }
>();

function notifyActiveLoaders() {
  activeLoaderListeners.forEach((fn) => fn());
}

function registerActiveLoader(id: symbol) {
  if (!activeLoaderIds.includes(id)) {
    activeLoaderIds.push(id);
    notifyActiveLoaders();
  }
}

function unregisterActiveLoader(id: symbol) {
  const idx = activeLoaderIds.indexOf(id);
  if (idx !== -1) {
    activeLoaderIds.splice(idx, 1);
    notifyActiveLoaders();
  }
}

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

/**
 * Renders CircleSegmentLoader via portal centered in the visible portion of
 * `<main>` below `containerRef`'s top edge — avoiding ancestor transform traps
 * while keeping the sidebar, header, and tab bar completely clear and unblurred.
 * Coordinated globally so only a single loader circle ever renders at once.
 */
export const ScopedContentLoader: React.FC<ScopedContentLoaderProps> = ({
  containerRef,
  isLoading,
  label = "Loading...",
}) => {
  const loaderIdRef = useRef<symbol | null>(null);
  if (loaderIdRef.current === null) {
    loaderIdRef.current = Symbol("ScopedContentLoader");
  }
  const loaderId = loaderIdRef.current;

  const [bounds, setBounds] = useState<OverlayBounds | null>(null);
  const [isPrimaryOwner, setIsPrimaryOwner] = useState(false);

  const isVisibleCandidate = isLoading && bounds !== null;

  useLayoutEffect(() => {
    const syncOwner = () => {
      setIsPrimaryOwner(activeLoaderIds[0] === loaderId);
    };
    activeLoaderListeners.add(syncOwner);
    if (isVisibleCandidate) {
      registerActiveLoader(loaderId);
    } else {
      unregisterActiveLoader(loaderId);
    }
    syncOwner();
    return () => {
      activeLoaderListeners.delete(syncOwner);
      unregisterActiveLoader(loaderId);
    };
  }, [isVisibleCandidate, loaderId]);

  useLayoutEffect(() => {
    if (!isLoading) {
      setBounds(null);
      return;
    }

    const rootEl = containerRef.current;
    if (!rootEl) return;

    const mainEl = rootEl.closest("main");
    let hasScrollLock = false;

    const lockMainScroll = () => {
      if (mainEl && !hasScrollLock) {
        acquireMainScrollLock(mainEl);
        hasScrollLock = true;
      }
    };

    const unlockMainScroll = () => {
      if (mainEl && hasScrollLock) {
        releaseMainScrollLock(mainEl);
        hasScrollLock = false;
      }
    };

    const measure = () => {
      // Skip when the tab panel is hidden (e.g. inactive mounted tab with display: none)
      const rootRect = rootEl.getBoundingClientRect();
      if (rootRect.width === 0 && rootRect.height === 0) {
        unlockMainScroll();
        setBounds(null);
        return;
      }

      lockMainScroll();

      if (mainEl) {
        const mainRect = mainEl.getBoundingClientRect();
        const top = Math.max(mainRect.top, Math.min(rootRect.top, mainRect.bottom));
        const height = Math.max(120, mainRect.bottom - top);
        const next: OverlayBounds = {
          top: Math.round(top),
          left: Math.round(mainRect.left),
          width: Math.round(mainRect.width),
          height: Math.round(height),
        };
        setBounds((prev) =>
          prev &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.height === next.height
            ? prev
            : next
        );
      } else {
        const top = Math.max(0, Math.min(rootRect.top, window.innerHeight));
        const height = Math.max(120, window.innerHeight - top);
        const next: OverlayBounds = {
          top: Math.round(top),
          left: 0,
          width: window.innerWidth,
          height: Math.round(height),
        };
        setBounds((prev) =>
          prev &&
          prev.top === next.top &&
          prev.left === next.left &&
          prev.width === next.width &&
          prev.height === next.height
            ? prev
            : next
        );
      }
    };

    measure();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (mainEl) ro?.observe(mainEl);
    ro?.observe(rootEl);
    window.addEventListener("resize", measure);

    return () => {
      unlockMainScroll();
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, isLoading]);

  if (!isLoading || !bounds || !isPrimaryOwner || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        top: bounds.top,
        left: bounds.left,
        width: bounds.width,
        height: bounds.height,
      }}
      className="z-[55] flex items-center justify-center bg-slate-50/35 touch-none overscroll-none"
    >
      <CircleSegmentLoader fillContainer label={label} />
    </div>,
    document.body
  );
};
