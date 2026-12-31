"use client";

import React from "react";
import { WifiOff, RefreshCw } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 font-sans">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-7 shadow-xl text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
          <WifiOff className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-lg font-extrabold text-slate-900">
            No Internet Connection
          </h1>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            Maruthi Motors Inventory requires an active network connection to load live yard stock, transfers, and ledgers from Firebase.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-3 px-4 transition shadow-sm cursor-pointer"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Retry Connection</span>
        </button>
      </div>
    </div>
  );
}

