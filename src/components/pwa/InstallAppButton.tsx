"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, Share, X } from "lucide-react";
import {
  BeforeInstallPromptEvent,
  MMC_INVENTORY_INSTALL_PROMPT_EVENT,
} from "./PwaRegistrar";

interface InstallAppButtonProps {
  variant?: "banner" | "header";
}

export const InstallAppButton: React.FC<InstallAppButtonProps> = ({
  variant = "header",
}) => {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(true);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) &&
      !(window as unknown as { MSStream?: unknown }).MSStream;
    setIsIos(iosDevice);

    const syncPrompt = () => {
      setInstallPrompt(window.__mmcInventoryDeferredInstallPrompt || null);
    };
    syncPrompt();

    window.addEventListener(MMC_INVENTORY_INSTALL_PROMPT_EVENT, syncPrompt);
    return () => {
      window.removeEventListener(MMC_INVENTORY_INSTALL_PROMPT_EVENT, syncPrompt);
    };
  }, []);

  if (isStandalone || isDismissed) return null;
  if (!installPrompt && !isIos) return null;

  const handleInstallClick = async () => {
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice.outcome === "accepted") {
          window.__mmcInventoryDeferredInstallPrompt = null;
          setInstallPrompt(null);
          window.dispatchEvent(new Event(MMC_INVENTORY_INSTALL_PROMPT_EVENT));
        }
      } catch {
        // Ignore user cancel or browser prompt error
      }
      return;
    }

    if (isIos) {
      setShowIosGuide((prev) => !prev);
    }
  };

  if (variant === "banner") {
    return (
      <div className="w-full max-w-[460px] lg:max-w-[500px] mx-auto rounded-2xl border border-blue-200/80 bg-blue-50/70 px-4 py-3 text-xs shadow-2xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <Smartphone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 truncate">Install MMC Inventory App</p>
              <p className="text-[11px] text-slate-600 font-medium">
                {installPrompt
                  ? "Add shortcut & open full-screen like a native app."
                  : "Tap Share and Add to Home Screen."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition cursor-pointer whitespace-nowrap"
            >
              {installPrompt ? (
                <Download className="h-3.5 w-3.5" />
              ) : (
                <Share className="h-3.5 w-3.5" />
              )}
              <span>{installPrompt ? "Install" : "How to Install"}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              aria-label="Dismiss install banner"
              className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showIosGuide && isIos && (
          <p className="mt-2 pt-2 border-t border-blue-200/70 text-[11px] text-blue-900 font-medium">
            In Safari, tap the <strong>Share</strong> icon in the toolbar, then select{" "}
            <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={handleInstallClick}
        title="Install Maruthi Motors Inventory as an App"
        className="flex h-9 items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-all shadow-2xs cursor-pointer"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline whitespace-nowrap">Install App</span>
      </button>

      {showIosGuide && isIos && (
        <div className="absolute right-0 top-full mt-2 w-64 rounded-xl bg-white p-3 shadow-xl border border-slate-200 z-50 text-[11px] text-slate-700 font-medium">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-slate-900">Install on iPhone / iPad</span>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              aria-label="Close install guide"
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          Tap Safari&apos;s <strong>Share</strong> button, then tap{" "}
          <strong>Add to Home Screen</strong>.
        </div>
      )}
    </div>
  );
};

