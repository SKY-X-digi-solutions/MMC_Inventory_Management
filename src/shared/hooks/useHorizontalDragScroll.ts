"use client";

import { useEffect, useRef, type RefObject } from "react";

export interface HorizontalDragScrollOptions {
  /** Minimum horizontal movement (px) before drag scrolling activates. Default: 5. */
  threshold?: number;
  /** Whether drag scrolling is currently enabled. Default: true. */
  enabled?: boolean;
}

const DEFAULT_THRESHOLD = 5;

const EXCLUDED_TARGET_SELECTOR = [
  "input",
  "textarea",
  "select",
  "option",
  "[contenteditable='true']",
  "[contenteditable='']",
  "[role='slider']",
  "[draggable='true']",
  "[data-no-drag-scroll]",
  "[data-drop-active]",
  "yamaha-inward-drop",
].join(", ");

const EXCLUDED_CONTAINER_SELECTOR = [
  "[data-no-drag-scroll]",
  "[data-drop-active]",
  "yamaha-inward-drop",
].join(", ");

interface DragSession {
  container: HTMLElement;
  pointerId: number;
  startX: number;
  startY: number;
  startScrollLeft: number;
  isDragging: boolean;
}

/** Returns true when an element currently has horizontal scroll overflow enabled. */
export function isHorizontallyScrollable(el: HTMLElement | null): boolean {
  if (!el || el === document.body || el === document.documentElement) return false;
  if (el.matches(EXCLUDED_CONTAINER_SELECTOR)) return false;
  if (el.scrollWidth <= el.clientWidth + 1) return false;

  const overflowX = window.getComputedStyle(el).overflowX;
  return overflowX === "auto" || overflowX === "scroll";
}

/** Walks up from a DOM event target to find the nearest horizontally scrollable container. */
export function findHorizontalScrollContainer(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  let current: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  while (current && current !== document.body && current !== document.documentElement) {
    if (current.matches(EXCLUDED_CONTAINER_SELECTOR)) return null;
    if (isHorizontallyScrollable(current)) return current;
    current = current.parentElement;
  }
  return null;
}

function isPointerOnNativeScrollbar(el: HTMLElement, e: PointerEvent): boolean {
  const rect = el.getBoundingClientRect();
  const verticalBarWidth = el.offsetWidth - el.clientWidth;
  const horizontalBarHeight = el.offsetHeight - el.clientHeight;
  if (verticalBarWidth > 0 && e.clientX >= rect.right - verticalBarWidth) return true;
  if (horizontalBarHeight > 0 && e.clientY >= rect.bottom - horizontalBarHeight) return true;
  return false;
}

function shouldIgnoreTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest(EXCLUDED_TARGET_SELECTOR)) return true;
  return false;
}

function activateDragVisuals(container: HTMLElement): void {
  container.setAttribute("data-hdrag-active", "true");
  document.body.classList.add("hdrag-grabbing");
  window.getSelection()?.removeAllRanges();
}

function deactivateDragVisuals(container: HTMLElement): void {
  container.removeAttribute("data-hdrag-active");
  document.body.classList.remove("hdrag-grabbing");
}

/**
 * Attaches mouse drag-to-scroll behavior to a single horizontally scrollable element.
 * Preserves native clicks (< threshold), buttons/links/inputs, scrollbars, touch swipe,
 * trackpad scroll, and Shift + wheel scroll.
 */
export function attachHorizontalDragScroll(
  container: HTMLElement,
  options: HorizontalDragScrollOptions = {}
): () => void {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  if (options.enabled === false) return () => {};

  let session: DragSession | null = null;
  let suppressClickUntil = 0;

  const syncHoverAttribute = () => {
    if (isHorizontallyScrollable(container)) {
      container.setAttribute("data-hdrag-scrollable", "true");
    } else {
      container.removeAttribute("data-hdrag-scrollable");
    }
  };

  const endSession = () => {
    if (!session) return;
    const { container: el, pointerId, isDragging } = session;
    session = null;
    if (isDragging) {
      suppressClickUntil = performance.now() + 140;
      deactivateDragVisuals(el);
      try {
        if (el.hasPointerCapture(pointerId)) {
          el.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture was already released by the browser.
      }
    }
  };

  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    syncHoverAttribute();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (!isHorizontallyScrollable(container)) {
      container.removeAttribute("data-hdrag-scrollable");
      return;
    }
    if (shouldIgnoreTarget(e.target) || isPointerOnNativeScrollbar(container, e)) return;

    session = {
      container,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: container.scrollLeft,
      isDragging: false,
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!session || e.pointerId !== session.pointerId) return;
    if ((e.buttons & 1) === 0) {
      endSession();
      return;
    }

    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;

    if (!session.isDragging) {
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        session = null;
        return;
      }
      session.isDragging = true;
      activateDragVisuals(container);
      try {
        container.setPointerCapture(e.pointerId);
      } catch {
        // Fallback smoothly if pointer capture is unavailable.
      }
    }

    e.preventDefault();
    container.scrollLeft = session.startScrollLeft - dx;
  };

  const onPointerUpOrCancel = (e: PointerEvent) => {
    if (!session || e.pointerId !== session.pointerId) return;
    endSession();
  };

  const onClickCapture = (e: MouseEvent) => {
    if (performance.now() <= suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onDragStart = (e: DragEvent) => {
    if (session) {
      e.preventDefault();
    }
  };

  syncHoverAttribute();

  container.addEventListener("pointerenter", onPointerEnter);
  container.addEventListener("pointerdown", onPointerDown);
  container.addEventListener("pointermove", onPointerMove);
  container.addEventListener("pointerup", onPointerUpOrCancel);
  container.addEventListener("pointercancel", onPointerUpOrCancel);
  container.addEventListener("lostpointercapture", onPointerUpOrCancel);
  container.addEventListener("dragstart", onDragStart);
  container.addEventListener("click", onClickCapture, true);
  window.addEventListener("blur", endSession);

  return () => {
    endSession();
    container.removeAttribute("data-hdrag-scrollable");
    container.removeEventListener("pointerenter", onPointerEnter);
    container.removeEventListener("pointerdown", onPointerDown);
    container.removeEventListener("pointermove", onPointerMove);
    container.removeEventListener("pointerup", onPointerUpOrCancel);
    container.removeEventListener("pointercancel", onPointerUpOrCancel);
    container.removeEventListener("lostpointercapture", onPointerUpOrCancel);
    container.removeEventListener("dragstart", onDragStart);
    container.removeEventListener("click", onClickCapture, true);
    window.removeEventListener("blur", endSession);
  };
}

/**
 * Reusable React hook that enables mouse drag-to-scroll on any horizontally overflowing container.
 */
export function useHorizontalDragScroll<T extends HTMLElement = HTMLDivElement>(
  externalRef?: RefObject<T | null>,
  options?: HorizontalDragScrollOptions
): RefObject<T | null> {
  const internalRef = useRef<T | null>(null);
  const targetRef = externalRef ?? internalRef;
  const threshold = options?.threshold ?? DEFAULT_THRESHOLD;
  const enabled = options?.enabled ?? true;

  useEffect(() => {
    const el = targetRef.current;
    if (!el || !enabled) return;
    return attachHorizontalDragScroll(el, { threshold, enabled });
  }, [targetRef, threshold, enabled]);

  return targetRef;
}

/**
 * Globally enables mouse click-and-drag horizontal scrolling across all horizontally
 * overflowing containers in the document (tables, KPI strips, cards, etc.) using
 * delegated Pointer Events and pointer capture.
 */
export function enableGlobalHorizontalDragScroll(
  options: HorizontalDragScrollOptions = {}
): () => void {
  const threshold = options.threshold ?? DEFAULT_THRESHOLD;
  if (options.enabled === false) return () => {};

  let session: DragSession | null = null;
  let hoveredContainer: HTMLElement | null = null;
  let suppressClickUntil = 0;

  const setHoveredContainer = (next: HTMLElement | null) => {
    if (hoveredContainer === next) return;
    if (hoveredContainer) {
      hoveredContainer.removeAttribute("data-hdrag-scrollable");
    }
    hoveredContainer = next;
    if (hoveredContainer) {
      hoveredContainer.setAttribute("data-hdrag-scrollable", "true");
    }
  };

  const endSession = () => {
    if (!session) return;
    const { container, pointerId, isDragging } = session;
    session = null;
    if (isDragging) {
      suppressClickUntil = performance.now() + 140;
      deactivateDragVisuals(container);
      try {
        if (container.hasPointerCapture(pointerId)) {
          container.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if capture was already released.
      }
    }
  };

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || session?.isDragging) return;
    const found = findHorizontalScrollContainer(e.target);
    setHoveredContainer(found);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (shouldIgnoreTarget(e.target)) return;

    const container = findHorizontalScrollContainer(e.target);
    if (!container) return;
    if (isPointerOnNativeScrollbar(container, e)) return;

    setHoveredContainer(container);
    session = {
      container,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: container.scrollLeft,
      isDragging: false,
    };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!session || e.pointerId !== session.pointerId) return;
    if ((e.buttons & 1) === 0) {
      endSession();
      return;
    }

    const dx = e.clientX - session.startX;
    const dy = e.clientY - session.startY;

    if (!session.isDragging) {
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        session = null;
        return;
      }
      session.isDragging = true;
      activateDragVisuals(session.container);
      try {
        session.container.setPointerCapture(e.pointerId);
      } catch {
        // Fallback smoothly to window pointermove listener.
      }
    }

    e.preventDefault();
    session.container.scrollLeft = session.startScrollLeft - dx;
  };

  const onPointerUpOrCancel = (e: PointerEvent) => {
    if (!session || e.pointerId !== session.pointerId) return;
    endSession();
  };

  const onClickCapture = (e: MouseEvent) => {
    if (performance.now() <= suppressClickUntil) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onDragStart = (e: DragEvent) => {
    if (session) {
      e.preventDefault();
    }
  };

  const onResize = () => {
    if (hoveredContainer && !isHorizontallyScrollable(hoveredContainer)) {
      setHoveredContainer(null);
    }
  };

  document.addEventListener("pointerover", onPointerOver, { passive: true });
  document.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUpOrCancel);
  window.addEventListener("pointercancel", onPointerUpOrCancel);
  document.addEventListener("lostpointercapture", onPointerUpOrCancel, true);
  document.addEventListener("dragstart", onDragStart);
  document.addEventListener("click", onClickCapture, true);
  window.addEventListener("blur", endSession);
  window.addEventListener("resize", onResize, { passive: true });

  return () => {
    endSession();
    setHoveredContainer(null);
    document.removeEventListener("pointerover", onPointerOver);
    document.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUpOrCancel);
    window.removeEventListener("pointercancel", onPointerUpOrCancel);
    document.removeEventListener("lostpointercapture", onPointerUpOrCancel, true);
    document.removeEventListener("dragstart", onDragStart);
    document.removeEventListener("click", onClickCapture, true);
    window.removeEventListener("blur", endSession);
    window.removeEventListener("resize", onResize);
  };
}
