"use client";

import { useEffect } from "react";

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  prompt(): Promise<void>;
}

declare global {
  interface Window {
    __mmcInventoryDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export const MMC_INVENTORY_INSTALL_PROMPT_EVENT = "mmc-inventory-install-prompt-changed";

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      window.__mmcInventoryDeferredInstallPrompt = event as BeforeInstallPromptEvent;
      window.dispatchEvent(new Event(MMC_INVENTORY_INSTALL_PROMPT_EVENT));
    };

    const handleAppInstalled = () => {
      window.__mmcInventoryDeferredInstallPrompt = null;
      window.dispatchEvent(new Event(MMC_INVENTORY_INSTALL_PROMPT_EVENT));
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if ("serviceWorker" in navigator) {
      const isSecureOrigin =
        window.location.protocol === "https:" ||
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1";

      if (isSecureOrigin) {
        navigator.serviceWorker
          .register("/sw.js", {
            scope: "/",
            updateViaCache: "none",
          })
          .catch((err) => {
            console.warn("Service worker registration skipped:", err);
          });
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  return null;
}

