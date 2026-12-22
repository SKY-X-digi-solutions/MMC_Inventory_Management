"use client";

import { useEffect } from "react";
import { enableGlobalHorizontalDragScroll } from "@/shared/hooks/useHorizontalDragScroll";

/**
 * Mounts global mouse click-and-drag horizontal scrolling across all
 * horizontally overflowing containers in the application.
 */
export function GlobalHorizontalDragScroll() {
  useEffect(() => enableGlobalHorizontalDragScroll({ threshold: 5 }), []);
  return null;
}
