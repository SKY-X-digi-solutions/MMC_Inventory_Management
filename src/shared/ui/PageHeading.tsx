"use client";

import React, { useState } from "react";
import {
  ArrowRightLeft,
  BarChart3,
  Bike,
  FileSpreadsheet,
  History,
  IndianRupee,
  Landmark,
  RotateCcw,
  UploadCloud,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { ActiveTab } from "@/components/layout/Sidebar";
import { AnimatedDashboardIcon } from "./AnimatedDashboardIcon";

/** Exact sidebar icon mapping reused across dashboard page headings. */
export const DASHBOARD_PAGE_ICONS: Record<ActiveTab, LucideIcon> = {
  "stock-yard": Warehouse,
  "inward-upload": UploadCloud,
  "purchase-voucher": FileSpreadsheet,
  transfers: ArrowRightLeft,
  "vehicle-returns": RotateCcw,
  "ybc-ledger": Landmark,
  "pricing-master": IndianRupee,
  "model-masters": Bike,
  reports: BarChart3,
  "movement-audit": History,
};

const ICON_TO_TAB_ID = new Map<LucideIcon, ActiveTab>(
  (Object.entries(DASHBOARD_PAGE_ICONS) as [ActiveTab, LucideIcon][]).map(([id, icon]) => [
    icon,
    id,
  ])
);

interface PageHeadingProps {
  icon: LucideIcon;
  iconId?: ActiveTab;
  children: React.ReactNode;
  as?: "h1" | "h2";
  className?: string;
  headingClassName?: string;
  iconBoxClassName?: string;
  iconSizeClassName?: string;
}

export const PageHeading: React.FC<PageHeadingProps> = ({
  icon: Icon,
  iconId,
  children,
  as = "h1",
  className = "",
  headingClassName = "text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate",
  iconBoxClassName = "w-[30px] h-[30px] sm:w-9 sm:h-9 rounded-[8px] sm:rounded-[10px]",
  iconSizeClassName = "w-[17px] h-[17px] sm:w-5 sm:h-5",
}) => {
  const Tag = as;
  const resolvedId = iconId ?? ICON_TO_TAB_ID.get(Icon);
  const [playKey, setPlayKey] = useState(0);

  const handleMouseEnter = () => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      setPlayKey((k) => k + 1);
    }
  };

  return (
    <div className={`flex items-center gap-2.5 min-w-0 ${className}`}>
      <span
        aria-hidden="true"
        onMouseEnter={handleMouseEnter}
        className={`page-heading-icon ${iconBoxClassName} bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0 cursor-default select-none`}
      >
        {resolvedId ? (
          <AnimatedDashboardIcon
            id={resolvedId}
            playKey={playKey}
            className={`relative z-10 ${iconSizeClassName}`}
          />
        ) : (
          <Icon className={`relative z-10 ${iconSizeClassName}`} />
        )}
      </span>
      <Tag className={`page-heading-text min-w-0 ${headingClassName}`}>{children}</Tag>
    </div>
  );
};
