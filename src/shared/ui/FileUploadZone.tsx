"use client";

import React from "react";
import { CheckCircle2, FileSpreadsheet, FileText, UploadCloud } from "lucide-react";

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
  onDropStart?: () => void;
  onDropAnimEnd?: () => void;
  secondaryAction?: React.ReactNode;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  title,
  subtitle,
  accept = ".xlsx,.xls,.csv,.txt,.pdf",
  buttonLabel = "Upload Excel / CSV / PDF File",
  isLoading = false,
  uploadStage = "idle",
  progress = 0,
  loadingTitle = "Uploading",
  loadingSubtitle,
  onFileSelected,
  onDropStart,
  onDropAnimEnd,
  secondaryAction,
}) => {
  const activeStage: UploadAnimationStage =
    uploadStage !== "idle" ? uploadStage : isLoading ? "uploading" : "idle";
  const clampedProgress = Math.max(0, Math.min(100, progress));
  const [isDragging, setIsDragging] = React.useState(false);
  const [dropStep, setDropStep] = React.useState<"idle" | "suction" | "impact">("idle");
  const [wasDropped, setWasDropped] = React.useState(false);
  const [droppedFileName, setDroppedFileName] = React.useState<string | null>(null);
  const dragEnterCount = React.useRef(0);

  const containsFiles = (dataTransfer: DataTransfer | null) => {
    if (!dataTransfer) return false;
    return (
      Array.from(dataTransfer.types || []).includes("Files") ||
      Array.from(dataTransfer.items || []).some((item) => item.kind === "file") ||
      (dataTransfer.files?.length ?? 0) > 0
    );
  };

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activeStage !== "idle" || !containsFiles(e.dataTransfer)) return;
    dragEnterCount.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activeStage !== "idle" || !containsFiles(e.dataTransfer)) return;
    e.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    dragEnterCount.current = Math.max(0, dragEnterCount.current - 1);
    if (dragEnterCount.current === 0) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activeStage !== "idle") return;
    dragEnterCount.current = 0;
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      setWasDropped(true);
      setDroppedFileName(dropped.name);
      setDropStep("suction");
      onDropStart?.();
      onFileSelected(dropped);
      window.setTimeout(() => {
        setDropStep("impact");
        window.setTimeout(() => {
          setDropStep("idle");
          onDropAnimEnd?.();
        }, 500);
      }, 450);
    }
  };

  const renderSwirlBackdrop = () => (
    <div className="inward-suction-swirl" aria-hidden="true">
      <svg viewBox="0 0 800 320" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        <defs>
          <radialGradient id="suctionGlow" cx="50%" cy="50%" r="48%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
            <stop offset="22%" stopColor="#7dd3fc" stopOpacity="0.85" />
            <stop offset="52%" stopColor="#0284c7" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#eff6ff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="suctionTrail" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="45%" stopColor="#0284c7" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="1" />
          </linearGradient>
          <filter id="portalGlow" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g filter="url(#portalGlow)" fill="none" strokeLinecap="round" className="inward-suction-swirl__group">
          <path d="M-20,35 C150,60 280,120 400,160" stroke="url(#suctionTrail)" strokeWidth="9" className="inward-suction-swirl__trail" />
          <path d="M820,40 C650,65 520,122 400,160" stroke="url(#suctionTrail)" strokeWidth="9" className="inward-suction-swirl__trail inward-suction-swirl__trail--d2" />
          <path d="M820,285 C645,260 518,198 400,160" stroke="url(#suctionTrail)" strokeWidth="9" className="inward-suction-swirl__trail inward-suction-swirl__trail--d3" />
          <path d="M-20,280 C155,255 282,198 400,160" stroke="url(#suctionTrail)" strokeWidth="9" className="inward-suction-swirl__trail inward-suction-swirl__trail--d4" />
          <path d="M170,-20 C240,68 318,120 400,160" stroke="url(#suctionTrail)" strokeWidth="6" className="inward-suction-swirl__trail inward-suction-swirl__trail--d2" />
          <path d="M630,340 C560,252 482,200 400,160" stroke="url(#suctionTrail)" strokeWidth="6" className="inward-suction-swirl__trail inward-suction-swirl__trail--d3" />
        </g>
      </svg>
    </div>
  );

  if (dropStep === "suction") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="relative overflow-hidden min-h-[250px] sm:min-h-[290px] border-2 border-blue-400 rounded-2xl flex flex-col items-center justify-center text-center bg-[#F0F7FF] shadow-2xs"
      >
        {renderSwirlBackdrop()}
        <div className="relative z-10 w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
          <UploadCloud className="w-6 h-6" />
        </div>
        {droppedFileName && (
          <div className="inward-drop-file-absorb">
            <FileSpreadsheet className="w-4 h-4 shrink-0 text-blue-600" />
            <span className="truncate">{droppedFileName}</span>
          </div>
        )}
      </div>
    );
  }

  if (dropStep === "impact") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="relative overflow-hidden min-h-[250px] sm:min-h-[290px] border-2 border-blue-300 rounded-2xl flex flex-col items-center justify-center text-center bg-[#E0F2FE] shadow-2xs"
      >
        <div className="inward-drop-ripple" aria-hidden="true">
          <span className="inward-drop-ripple__ring" />
          <span className="inward-drop-ripple__ring inward-drop-ripple__ring--2" />
          <span className="inward-drop-ripple__ring inward-drop-ripple__ring--3" />
        </div>
        <div className="relative z-10 w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md ring-4 ring-blue-300/60">
          <UploadCloud className="w-6 h-6" />
        </div>
      </div>
    );
  }

  if (activeStage === "uploaded") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="relative overflow-hidden min-h-[250px] sm:min-h-[290px] border-2 border-dashed border-emerald-300 rounded-2xl px-4 py-10 sm:p-12 flex flex-col items-center justify-center text-center bg-gradient-to-r from-emerald-50/80 via-white to-emerald-50/80 transition-colors animate-fadeIn"
      >
        <div className="inward-success-particles" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span /><span />
        </div>
        <div className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shadow-xs mb-3">
          <CheckCircle2 className="w-10 h-10 sm:w-12 sm:h-12" />
        </div>
        <h3 className="text-lg sm:text-xl font-bold tracking-tight text-emerald-700">
          Uploaded Successfully
        </h3>
      </div>
    );
  }

  if (activeStage === "uploading" || activeStage === "completing") {
    if (wasDropped) {
      return (
        <div
          role="status"
          aria-live="polite"
          className="min-h-[250px] sm:min-h-[290px] border border-blue-200 rounded-2xl px-4 py-8 sm:p-10 flex flex-col items-center justify-center text-center bg-blue-50/90 shadow-2xs transition-colors duration-300"
        >
          <div className="relative w-16 h-16 flex items-center justify-center mb-3">
            <div className="absolute inset-0 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
              <UploadCloud className="w-5 h-5" />
            </div>
          </div>
          <div className="w-full max-w-xs space-y-2">
            <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
              <span>{loadingTitle || "Uploading..."}</span>
              {clampedProgress > 0 && (
                <span className="text-blue-600 tabular-nums">{Math.round(clampedProgress)}%</span>
              )}
            </div>
            <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
              {clampedProgress > 0 ? (
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${clampedProgress}%` }}
                />
              ) : (
                <div className="h-full w-1/2 bg-blue-500 rounded-full animate-pulse" />
              )}
            </div>
            {droppedFileName && (
              <div className="flex items-center justify-center gap-2 pt-1 text-xs font-medium text-slate-600">
                <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-600" />
                <span className="truncate">{droppedFileName}</span>
              </div>
            )}
          </div>
        </div>
      );
    }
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

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative min-h-[250px] sm:min-h-[290px] overflow-hidden border-2 border-dashed rounded-2xl px-4 py-6 sm:p-8 flex flex-col items-center justify-center text-center transition-colors ${
        !isDragging
          ? "border-slate-300 hover:border-blue-500 bg-slate-50/50"
          : "inward-drag-box--dragging border-blue-400 bg-[#F0F7FF]"
      }`}
    >
      {isDragging && renderSwirlBackdrop()}
      <div className={`relative z-10 flex flex-col items-center justify-center text-center transition-opacity duration-200 ${!isDragging ? "" : "opacity-0 pointer-events-none"}`}>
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
};

