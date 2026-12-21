"use client";

import React from "react";
import type { ActiveTab } from "@/components/layout/Sidebar";

interface AnimatedDashboardIconProps {
  id: ActiveTab;
  className?: string;
  playKey?: number;
}

/**
 * Lightweight Lucide-matched 24x24 SVG icons with per-element CSS micro-animations.
 * Each icon animates once on mount and replays when playKey increments (on hover).
 */
export const AnimatedDashboardIcon: React.FC<AnimatedDashboardIconProps> = ({
  id,
  className = "w-[17px] h-[17px] sm:w-5 sm:h-5",
  playKey = 0,
}) => {
  const svgKey = `${id}-${playKey}`;
  const baseProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    className: `anim-dash-icon anim-dash-${id} ${className}`,
  };

  switch (id) {
    case "stock-yard":
      return (
        <svg key={svgKey} {...baseProps}>
          <path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z" />
          <path d="M6 18h12" className="icon-shutter icon-shutter-3" />
          <path d="M6 14h12" className="icon-shutter icon-shutter-2" />
          <path d="M6 10h12" className="icon-shutter icon-shutter-1" />
          <rect width="12" height="12" x="6" y="10" rx="0" strokeOpacity="0.35" />
        </svg>
      );

    case "inward-upload":
      return (
        <svg key={svgKey} {...baseProps}>
          <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
          <g className="icon-upload-arrow">
            <path d="M12 13v8" />
            <path d="m8 17 4-4 4 4" />
          </g>
        </svg>
      );

    case "purchase-voucher":
      return (
        <svg key={svgKey} {...baseProps}>
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M8 13h8" className="icon-doc-line icon-doc-line-1" />
          <path d="M8 17h8" className="icon-doc-line icon-doc-line-2" />
          <path d="M12 13v4" className="icon-doc-line icon-doc-line-3" />
        </svg>
      );

    case "transfers":
      return (
        <svg key={svgKey} {...baseProps}>
          <g className="icon-transfer-top">
            <path d="m16 3 4 4-4 4" />
            <path d="M20 7H4" />
          </g>
          <g className="icon-transfer-bottom">
            <path d="m8 21-4-4 4-4" />
            <path d="M4 17h16" />
          </g>
        </svg>
      );

    case "vehicle-returns":
      return (
        <svg key={svgKey} {...baseProps}>
          <g className="icon-return-spin">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </g>
        </svg>
      );

    case "ybc-ledger":
      return (
        <svg key={svgKey} {...baseProps}>
          <polygon points="12 2 20 7 4 7" />
          <line x1="6" x2="6" y1="18" y2="11" className="icon-pillar icon-pillar-1" />
          <line x1="10" x2="10" y1="18" y2="11" className="icon-pillar icon-pillar-2" />
          <line x1="14" x2="14" y1="18" y2="11" className="icon-pillar icon-pillar-3" />
          <line x1="18" x2="18" y1="18" y2="11" className="icon-pillar icon-pillar-4" />
          <line x1="3" x2="21" y1="22" y2="22" />
        </svg>
      );

    case "pricing-master":
      return (
        <svg key={svgKey} {...baseProps}>
          <g className="icon-rupee-lift">
            <path d="M6 3h12" />
            <path d="M6 8h12" />
            <path d="m6 13 8.5 8" />
            <path d="M6 13h3" />
            <path d="M9 13c6.667 0 6.667-10 0-10" />
          </g>
        </svg>
      );

    case "model-masters":
      return (
        <svg key={svgKey} {...baseProps}>
          <g className="icon-wheel-right">
            <circle cx="18.5" cy="17.5" r="3.5" />
            <path d="M18.5 14v7M15 17.5h7" strokeWidth="1" strokeOpacity="0.45" />
          </g>
          <g className="icon-wheel-left">
            <circle cx="5.5" cy="17.5" r="3.5" />
            <path d="M5.5 14v7M2 17.5h7" strokeWidth="1" strokeOpacity="0.45" />
          </g>
          <circle cx="15" cy="5" r="1" />
          <path d="M12 17.5V14l-3-3 4-3 2 3h2" />
        </svg>
      );

    case "reports":
      return (
        <svg key={svgKey} {...baseProps}>
          <path d="M3 3v16a2 2 0 0 0 2 2h16" />
          <path d="M8 17v-3" className="icon-bar icon-bar-1" />
          <path d="M13 17V5" className="icon-bar icon-bar-2" />
          <path d="M18 17V9" className="icon-bar icon-bar-3" />
        </svg>
      );

    case "movement-audit":
      return (
        <svg key={svgKey} {...baseProps}>
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" className="icon-clock-hand" />
        </svg>
      );
  }
};
