"use client";

import { useEffect, useState } from "react";
import { RefreshLoadingOverlay } from "@/shared/ui/RefreshLoadingOverlay";
import { STOCK_YARD_FULL_MOBILE_SOURCES } from "@/shared/ui/refreshLoadingSources";

export default function AppLoading() {
  const [fromLogin, setFromLogin] = useState(true);

  useEffect(() => {
    try {
      const continuing =
        window.sessionStorage.getItem("mmc_login_bike_phase") === "continuing";
      setFromLogin(continuing);
    } catch {
      setFromLogin(false);
    }
  }, []);

  if (fromLogin) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff]" />
    );
  }

  return (
    <RefreshLoadingOverlay
      mobileBackgroundImage="/stock-yard-refresh-background-mobile-v2.webp"
      mobileBackgroundSources={STOCK_YARD_FULL_MOBILE_SOURCES}
    />
  );
}
