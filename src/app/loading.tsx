"use client";

import { useEffect, useState } from "react";
import { BikeMotionLoader } from "@/shared/ui/BikeMotionLoader";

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

  return <BikeMotionLoader fullScreen label="Loading..." />;
}
