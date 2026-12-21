"use client";

import React from "react";
import { CheckCircle2, UploadCloud } from "lucide-react";
import DragOnlyZone from "./inward-drop/DragOnlyZone";
import type { Upload } from "./inward-drop/drop.js";

export type UploadAnimationStage = "idle" | "uploading" | "completing" | "uploaded";

interface FileUploadZoneProps {
  title: string;
  subtitle?: string;
  accept?: string;
  buttonLabel?: string;
  isLoading?: boolean;
  uploadStage?: UploadAnimationStage;
  progress?: number;
  loadingTitle?: string;
  loadingSubtitle?: string;
  onFileSelected: (file: File) => void;
  onDropUpload?: Upload;
  onDropComplete?: (file: File) => void;
  onDropError?: (error: unknown) => void;
  secondaryAction?: React.ReactNode;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  title,
  accept = ".xlsx,.xls,.csv,.txt,.pdf",
  buttonLabel = "Upload Excel / CSV / PDF File",
  isLoading = false,
  uploadStage = "idle",
  progress = 0,
  loadingTitle = "Uploading",
  onFileSelected,
  onDropUpload,
  onDropComplete,
  onDropError,
  secondaryAction,
}) => {
  const activeStage: UploadAnimationStage =
    uploadStage !== "idle" ? uploadStage : isLoading ? "uploading" : "idle";
  const clampedProgress = Math.max(0, Math.min(100, progress));

  if (activeStage === "uploaded") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="relative overflow-hidden min-h-[250px] sm:min-h-[290px] border-2 border-dashed border-blue-300 rounded-2xl px-4 py-10 sm:p-12 flex flex-col items-center justify-center text-center bg-gradient-to-r from-blue-50/80 via-white to-cyan-50/70 transition-colors animate-fadeIn"
      >
        <div className="inward-success-particles" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span /><span />
        </div>
        <div className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-md ring-4 ring-cyan-200/70 mb-3">
          <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12" />
        </div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-blue-700">
          Uploaded Successfully
        </h3>
      </div>
    );
  }

  if (activeStage === "uploading" || activeStage === "completing") {
    const isCompleting = activeStage === "completing";
    return (
      <div
        role="status"
        aria-live="polite"
        className="border border-blue-200 rounded-2xl px-4 py-8 sm:p-10 flex flex-col items-center justify-center text-center bg-blue-50/90 shadow-2xs transition-colors"
      >
        <div className="w-52 h-48 sm:w-60 sm:h-52 mx-auto relative flex flex-col items-center justify-center overflow-hidden">
          <div className={`${isCompleting ? "animate-arrow-fast-up" : "animate-arrow-gentle"} relative flex items-center justify-center`}>
            <svg
              viewBox="0 0 120 132"
              aria-hidden="true"
              className="w-36 h-40 sm:w-44 sm:h-48 shrink-0 drop-shadow-[0_6px_14px_rgba(37,99,235,0.16)]"
            >
              <defs>
                <linearGradient id="uploadArrowBodyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0044ff" />
                  <stop offset="45%" stopColor="#1e78ff" />
                  <stop offset="78%" stopColor="#7bc3ff" />
                  <stop offset="100%" stopColor="#cbe8ff" stopOpacity="0.85" />
                </linearGradient>
                <linearGradient id="vapourRibbonGrad" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#93c5fd" stopOpacity="0.1" />
                  <stop offset="45%" stopColor="#ffffff" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#dbeafe" stopOpacity="0" />
                </linearGradient>
                <filter id="vapourSoftBlur" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="2.2" />
                </filter>
                <clipPath id="uploadArrowClip">
                  <path d="M54.5 11.5C57.5 8.2 62.5 8.2 65.5 11.5L97 45C101 49.3 97.9 56.5 92 56.5H77V106C77 110.4 73.4 114 69 114H51C46.6 114 43 110.4 43 106V56.5H28C22.1 56.5 19 49.3 23 45L54.5 11.5Z" />
                </clipPath>
              </defs>

              {/* Soft arrow silhouette track */}
              <path
                d="M54.5 11.5C57.5 8.2 62.5 8.2 65.5 11.5L97 45C101 49.3 97.9 56.5 92 56.5H77V106C77 110.4 73.4 114 69 114H51C46.6 114 43 110.4 43 106V56.5H28C22.1 56.5 19 49.3 23 45L54.5 11.5Z"
                fill="#dbeafe"
              />

              {/* Functional upward fill driven by real uploadProgress */}
              <g clipPath="url(#uploadArrowClip)">
                <rect
                  x="0"
                  y={114 - (106 * clampedProgress) / 100}
                  width="120"
                  height={(106 * clampedProgress) / 100 + 8}
                  fill="url(#uploadArrowBodyGrad)"
                  style={{ transition: "y 280ms ease-out, height 280ms ease-out" }}
                />
              </g>

              {/* Flowing evaporating vapour wisps inside & below the arrow */}
              <g
                filter="url(#vapourSoftBlur)"
                className={`transition-opacity duration-200 ${isCompleting ? "opacity-0" : "opacity-100"}`}
              >
                <path
                  d="M58 124C52 108 66 92 59 74C54 61 65 48 61 34"
                  fill="none"
                  stroke="url(#vapourRibbonGrad)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="animate-vapour-rise"
                  style={{ animationDelay: "0s" }}
                />
                <path
                  d="M64 126C70 110 55 95 63 77C68 64 56 50 61 36"
                  fill="none"
                  stroke="url(#vapourRibbonGrad)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  className="animate-vapour-rise"
                  style={{ animationDelay: "0.45s" }}
                />
                <path
                  d="M54 122C60 105 49 90 57 72C62 60 54 49 58 38"
                  fill="none"
                  stroke="url(#vapourRibbonGrad)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  className="animate-vapour-rise"
                  style={{ animationDelay: "0.9s" }}
                />
              </g>
            </svg>
          </div>
        </div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-blue-600 mt-1 tabular-nums">
          {loadingTitle || "Uploading"}
          {clampedProgress > 0 ? ` ${Math.round(clampedProgress)}%` : ""}
        </h3>
      </div>
    );
  }

  const dropBox = (
    <div className="inward-drop-idle-box relative min-h-[250px] sm:min-h-[290px] overflow-hidden border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50/50 rounded-2xl px-4 py-6 sm:p-8 flex flex-col items-center justify-center text-center transition-colors">
      <div className="inward-drop-idle-content relative flex flex-col items-center justify-center text-center w-full">
        <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-snug max-w-md mx-auto">
          {title}
        </h3>

        <div className="mt-4 w-full sm:w-auto flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3">
          <label className="w-full max-w-xs sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer shadow-xs shadow-blue-600/20 transition-all flex items-center justify-center gap-2">
            <UploadCloud className="w-4 h-4" />
            <span>{buttonLabel}</span>
            <input
              type="file"
              accept={accept}
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) onFileSelected(selected);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
          {secondaryAction}
        </div>
      </div>
    </div>
  );

  if (!onDropUpload) {
    return dropBox;
  }

  return (
    <DragOnlyZone
      className="rounded-2xl overflow-hidden"
      upload={onDropUpload}
      onComplete={onDropComplete}
      onError={onDropError}
    >
      {dropBox}
    </DragOnlyZone>
  );
};

