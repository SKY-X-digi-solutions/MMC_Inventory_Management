"use client";

import { useEffect } from "react";

export function CancelHoverEffects() {
  useEffect(() => {
    const applyCancelStyles = () => {
      document.querySelectorAll<HTMLButtonElement>("button").forEach((button) => {
        const text = button.textContent?.replace(/\s+/g, " ").trim() || "";
        if (text === "Cancel" || text.startsWith("Cancel ")) {
          button.classList.add("cancel-hover-glow");
        }
      });
    };

    applyCancelStyles();
    const observer = new MutationObserver(applyCancelStyles);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    return () => observer.disconnect();
  }, []);

  return null;
}
