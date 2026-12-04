"use client";

import React from "react";
import { UploadCloud, FileSpreadsheet } from "lucide-react";

interface FileUploadZoneProps {
  title: string;
  subtitle?: string;
  accept?: string;
  buttonLabel?: string;
  onFileSelected: (file: File) => void;
  secondaryAction?: React.ReactNode;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  title,
  subtitle,
  accept = ".xlsx,.xls,.csv,.txt",
  buttonLabel = "Upload Excel / CSV File",
  onFileSelected,
  secondaryAction,
}) => {
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) onFileSelected(dropped);
  };

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-8 text-center bg-slate-50/50 transition-colors"
    >
      <FileSpreadsheet className="w-12 h-12 mx-auto text-blue-600 mb-3" />
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      {subtitle && (
        <p className="text-sm font-normal text-slate-500 mt-1 max-w-xl mx-auto">{subtitle}</p>
      )}

      <div className={`${subtitle ? "mt-5" : "mt-4"} flex flex-wrap items-center justify-center gap-3`}>
        <label className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer shadow-xs shadow-blue-600/20 transition-all flex items-center gap-2">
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
  );
};

