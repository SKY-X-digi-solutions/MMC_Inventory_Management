"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Warehouse,
  UploadCloud,
  FileSpreadsheet,
  ArrowRightLeft,
  RotateCcw,
  Landmark,
  IndianRupee,
  Bike,
  BarChart3,
  History,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  type LucideIcon,
} from "lucide-react";

export type ActiveTab =
  | "stock-yard"
  | "inward-upload"
  | "purchase-voucher"
  | "transfers"
  | "vehicle-returns"
  | "ybc-ledger"
  | "pricing-master"
  | "model-masters"
  | "reports"
  | "movement-audit";

interface SidebarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  inTransitCount?: number;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
  mobileReturnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

interface SidebarMenuItem {
  id: ActiveTab;
  label: string;
  icon: LucideIcon;
  badge: string | null;
  badgeTone?: "blue" | "emerald";
  countBadge?: number;
}

interface TooltipState {
  targetId: string;
  label: string;
  badge?: string | null;
  badgeTone?: "blue" | "emerald";
  top: number;
  left: number;
}

const RESIZE_CURSOR =
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'%3E%3Cpath d='M11 9l-8 7 8 7v-4.5h10V23l8-7-8-7v4.5H11V9z' fill='%23000000' stroke='%23ffffff' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E") 16 16, ew-resize`;

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  inTransitCount = 0,
  isCollapsed = false,
  onToggleCollapse,
  isMobileOpen = false,
  onCloseMobile,
  mobileReturnFocusRef,
}) => {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState<number>(288);
  const [isResizing, setIsResizing] = useState(false);
  const asideRef = useRef<HTMLElement>(null);

  useEffect(() => {
    document.body.style.cursor = "";
    document.body.style.userSelect = "";
    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("mmc_sidebar_width");
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 220 && parsed <= 380) {
          setSidebarWidth(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleStartResize = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isCollapsed) return;
    e.preventDefault();
    setIsResizing(true);
    setTooltip(null);
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    let latestWidth = startWidth;

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = RESIZE_CURSOR;
    document.body.style.userSelect = "none";

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientX - startX;
      latestWidth = Math.min(380, Math.max(220, startWidth + delta));
      setSidebarWidth(latestWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleMouseUp);
      try {
        window.localStorage.setItem("mmc_sidebar_width", String(latestWidth));
      } catch {
        // Ignore storage errors
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleMouseUp);
  };
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement>(null);
  const wasMobileOpenRef = useRef(false);
  const onCloseMobileRef = useRef(onCloseMobile);

  useEffect(() => {
    onCloseMobileRef.current = onCloseMobile;
  }, [onCloseMobile]);

  const menuItems: SidebarMenuItem[] = [
    {
      id: "stock-yard",
      label: "Stock Yard (Current Stock)",
      icon: Warehouse,
      badge: null,
    },
    {
      id: "inward-upload",
      label: "Vehicle Inward",
      icon: UploadCloud,
      badge: null,
    },
    {
      id: "purchase-voucher",
      label: "Purchase Vouchers",
      icon: FileSpreadsheet,
      badge: null,
    },
    {
      id: "transfers",
      label: "Stock Transfers",
      icon: ArrowRightLeft,
      badge: inTransitCount > 0 ? `${inTransitCount} In Transit` : null,
      badgeTone: "blue",
      countBadge: inTransitCount > 0 ? inTransitCount : undefined,
    },
    {
      id: "vehicle-returns",
      label: "Vehicle Returns",
      icon: RotateCcw,
      badge: null,
    },
    {
      id: "ybc-ledger",
      label: "YBC & Sub-Dealers",
      icon: Landmark,
      badge: "Ledger",
      badgeTone: "emerald",
    },
    {
      id: "pricing-master",
      label: "Pricing & On-Road",
      icon: IndianRupee,
      badge: "GST 28%",
      badgeTone: "emerald",
    },
    {
      id: "model-masters",
      label: "Model Masters",
      icon: Bike,
      badge: null,
    },
    {
      id: "reports",
      label: "Inventory Reports",
      icon: BarChart3,
      badge: "PDF / XLSX",
      badgeTone: "blue",
    },
    {
      id: "movement-audit",
      label: "Movement Audit Log",
      icon: History,
      badge: null,
    },
  ];

  // Clear floating tooltip whenever sidebar layout state changes
  useEffect(() => {
    setTooltip(null);
  }, [isCollapsed, isMobileOpen]);

  // Dismiss desktop tooltip on Escape (WCAG 1.4.13)
  useEffect(() => {
    if (!tooltip || isMobileOpen) return;
    const handleTooltipEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setTooltip(null);
      }
    };
    document.addEventListener("keydown", handleTooltipEscape);
    return () => document.removeEventListener("keydown", handleTooltipEscape);
  }, [tooltip, isMobileOpen]);

  // Close mobile drawer automatically if resized up to desktop breakpoint
  useEffect(() => {
    if (!isMobileOpen) return;
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    if (mediaQuery.matches) {
      onCloseMobileRef.current?.();
      return;
    }
    const handleViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        onCloseMobileRef.current?.();
      }
    };
    mediaQuery.addEventListener("change", handleViewportChange);
    return () => mediaQuery.removeEventListener("change", handleViewportChange);
  }, [isMobileOpen]);

  // Manage mobile drawer Escape key, focus trap, and focus restoration
  useEffect(() => {
    if (isMobileOpen) {
      wasMobileOpenRef.current = true;
      const frame = requestAnimationFrame(() => {
        mobileCloseBtnRef.current?.focus();
      });

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onCloseMobileRef.current?.();
          return;
        }

        if (e.key === "Tab" && mobileDrawerRef.current) {
          const focusable = mobileDrawerRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];

          if (!mobileDrawerRef.current.contains(document.activeElement)) {
            e.preventDefault();
            (e.shiftKey ? last : first).focus();
            return;
          }

          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };

      document.addEventListener("keydown", handleKeyDown);
      return () => {
        cancelAnimationFrame(frame);
        document.removeEventListener("keydown", handleKeyDown);
      };
    } else if (wasMobileOpenRef.current) {
      wasMobileOpenRef.current = false;
      const frame = requestAnimationFrame(() => {
        mobileReturnFocusRef?.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [isMobileOpen, mobileReturnFocusRef]);

  const showTooltipForElement = (
    targetId: string,
    el: HTMLElement,
    label: string,
    badge?: string | null,
    badgeTone?: "blue" | "emerald"
  ) => {
    const rect = el.getBoundingClientRect();
    const isExpandedItem = rect.width > 80;
    setTooltip({
      targetId,
      label,
      badge,
      badgeTone,
      top: rect.bottom + 2,
      left: isExpandedItem ? rect.right - 16 : rect.right + 4,
    });
  };

  const renderBadgePill = (
    badge: string,
    tone: "blue" | "emerald" | undefined,
    isActive: boolean
  ) => {
    if (isActive) {
      return "bg-blue-600 text-white border-transparent";
    }
    if (tone === "emerald") {
      return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    }
    return "bg-blue-50 text-blue-700 border-blue-200/80";
  };

  const renderNavigationItems = (collapsed: boolean, isMobileDrawer: boolean) => (
    <nav
      id={isMobileDrawer ? "mobile-sidebar-nav" : "desktop-sidebar-nav"}
      aria-label="Inventory navigation"
      onScroll={() => setTooltip(null)}
      className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain sidebar-scroll ${
        collapsed ? "px-2 py-2.5" : "px-3 py-2"
      }`}
    >
      <ul className="space-y-1 w-full">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          if (collapsed) {
            return (
              <li key={item.id} className="flex justify-center">
                <button
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  onMouseEnter={(e) =>
                    showTooltipForElement(
                      item.id,
                      e.currentTarget,
                      item.label,
                      item.badge,
                      item.badgeTone
                    )
                  }
                  onMouseLeave={() => setTooltip(null)}
                  onFocus={(e) =>
                    showTooltipForElement(
                      item.id,
                      e.currentTarget,
                      item.label,
                      item.badge,
                      item.badgeTone
                    )
                  }
                  onBlur={() => setTooltip(null)}
                  aria-label={item.badge ? `${item.label} (${item.badge})` : item.label}
                  aria-describedby={
                    tooltip?.targetId === item.id ? "sidebar-floating-tooltip" : undefined
                  }
                  aria-current={isActive ? "page" : undefined}
                  className="group relative h-11 w-11 rounded-xl flex items-center justify-center focus:outline-none"
                >
                  <span
                    className={`relative h-9 w-9 rounded-xl flex items-center justify-center transition-colors duration-150 motion-reduce:transition-none group-focus-visible:ring-2 group-focus-visible:ring-blue-600 group-focus-visible:ring-offset-2 ${
                      isActive
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-600/25 group-hover:bg-blue-700"
                        : "bg-[#F8F9FA] text-slate-700 ring-1 ring-inset ring-slate-200/70 group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:ring-blue-200/75 group-focus-visible:bg-blue-50 group-focus-visible:text-blue-600"
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                    {item.countBadge ? (
                      <span
                        aria-hidden="true"
                        className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ${
                          isActive
                            ? "bg-white text-blue-700 ring-blue-600"
                            : "bg-blue-600 text-white ring-white"
                        }`}
                      >
                        {item.countBadge > 99 ? "99+" : item.countBadge}
                      </span>
                    ) : item.badge ? (
                      <span
                        aria-hidden="true"
                        className={`absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ${
                          isActive
                            ? "bg-white ring-blue-600"
                            : "bg-emerald-500 ring-white"
                        }`}
                      />
                    ) : null}
                  </span>
                </button>
              </li>
            );
          }

          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  if (isMobileDrawer) {
                    onCloseMobile?.();
                  }
                }}
                onMouseEnter={(e) =>
                  !isMobileDrawer &&
                  showTooltipForElement(
                    item.id,
                    e.currentTarget,
                    item.label,
                    item.badge,
                    item.badgeTone
                  )
                }
                onMouseLeave={() => setTooltip(null)}
                onFocus={(e) =>
                  !isMobileDrawer &&
                  showTooltipForElement(
                    item.id,
                    e.currentTarget,
                    item.label,
                    item.badge,
                    item.badgeTone
                  )
                }
                onBlur={() => setTooltip(null)}
                aria-describedby={
                  !isMobileDrawer && tooltip?.targetId === item.id
                    ? "sidebar-floating-tooltip"
                    : undefined
                }
                aria-current={isActive ? "page" : undefined}
                className={`group relative w-full min-h-[44px] flex items-center justify-between gap-2 rounded-xl px-2.5 py-1 text-left border transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                  isActive
                    ? "bg-blue-50/90 border-blue-200 text-blue-950 shadow-2xs"
                    : "bg-transparent border-transparent text-slate-700 hover:bg-slate-50/80 hover:border-slate-200/80 hover:text-slate-900"
                }`}
              >
                {/* Left active accent bar */}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-blue-600"
                  />
                )}

                <div className="flex items-center gap-2.5 min-w-0 flex-1 pl-0.5">
                  <span
                    aria-hidden="true"
                    className={`flex items-center justify-center h-9 w-9 rounded-xl shrink-0 transition-colors duration-150 motion-reduce:transition-none ${
                      isActive
                        ? "bg-blue-600 text-white shadow-xs shadow-blue-600/20"
                        : "bg-[#F8F9FA] text-slate-700 ring-1 ring-inset ring-slate-200/70 group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:ring-blue-200/75 group-focus-visible:bg-blue-50 group-focus-visible:text-blue-600"
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={1.85} />
                  </span>

                  <span
                    data-nav-label
                    className={`text-sm leading-snug truncate ${
                      isActive ? "font-semibold text-blue-950" : "font-medium text-slate-700 group-hover:text-slate-900"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>

                {item.badge && (
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full border shrink-0 tabular-nums whitespace-nowrap ${renderBadgePill(
                      item.badge,
                      item.badgeTone,
                      isActive
                    )}`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        ref={asideRef}
        aria-label="Primary sidebar"
        style={{ width: isCollapsed ? 74 : sidebarWidth }}
        className={`ipad-sidebar relative hidden md:flex flex-col h-dvh shrink-0 bg-white text-slate-800 border-r border-slate-200/90 select-none overflow-hidden ${
          isResizing ? "transition-none" : "transition-[width] duration-200 ease-out motion-reduce:transition-none"
        }`}
      >
        {!isCollapsed && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize sidebar"
            aria-valuemin={220}
            aria-valuemax={380}
            aria-valuenow={sidebarWidth}
            title="Drag to resize sidebar (double-click to reset)"
            onMouseDown={handleStartResize}
            onDoubleClick={() => {
              setSidebarWidth(288);
              try {
                window.localStorage.setItem("mmc_sidebar_width", "288");
              } catch {
                // Ignore storage errors
              }
            }}
            style={{ cursor: RESIZE_CURSOR }}
            className={`group absolute top-0 -right-0.5 bottom-0 w-1.5 z-30 flex items-center justify-center transition-colors ${
              isResizing ? "bg-blue-500/20" : "hover:bg-blue-500/15"
            }`}
          >
            <span
              aria-hidden="true"
              className={`w-[2px] rounded-full transition-all ${
                isResizing ? "h-full bg-blue-600" : "h-12 bg-transparent group-hover:bg-blue-500"
              }`}
            />
          </div>
        )}
        {/* Brand Header */}
        <div
          className={`h-16 border-b border-slate-200 flex items-center shrink-0 bg-white ${
            isCollapsed ? "justify-center px-2" : "px-4"
          }`}
        >
          {!isCollapsed ? (
            <div className="flex items-center min-w-0">
              <Image
                src="/logo.png"
                alt="Maruthi Motors Yamaha"
                width={160}
                height={40}
                className="h-8 w-auto max-w-full object-contain"
                priority
              />
            </div>
          ) : (
            <div className="flex items-center justify-center w-full">
              <Image
                src="/mm-emblem.png"
                alt="Maruthi Motors Yamaha"
                width={48}
                height={40}
                className="h-9 w-auto max-w-[44px] object-contain"
                priority
              />
            </div>
          )}
        </div>

        {/* Section Heading */}
        {!isCollapsed ? (
          <div className="px-4 pt-3.5 pb-1 shrink-0 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-slate-400 truncate">
              Inventory Workflows
            </span>
          </div>
        ) : (
          <div className="px-3 pt-2.5 pb-0.5 shrink-0" aria-hidden="true">
            <div className="h-px bg-slate-100" />
          </div>
        )}

        {/* Scrollable Navigation Section */}
        {renderNavigationItems(isCollapsed, false)}

        {/* Footer Collapse / Expand Toggle */}
        {onToggleCollapse && (
          <div className="border-t border-slate-200/90 bg-white p-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleCollapse}
              onMouseEnter={(e) =>
                showTooltipForElement(
                  "collapse-toggle",
                  e.currentTarget,
                  isCollapsed ? "Expand sidebar" : "Collapse sidebar"
                )
              }
              onMouseLeave={() => setTooltip(null)}
              onFocus={(e) =>
                showTooltipForElement(
                  "collapse-toggle",
                  e.currentTarget,
                  isCollapsed ? "Expand sidebar" : "Collapse sidebar"
                )
              }
              onBlur={() => setTooltip(null)}
              aria-expanded={!isCollapsed}
              aria-controls="desktop-sidebar-nav"
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-describedby={
                tooltip?.targetId === "collapse-toggle" ? "sidebar-floating-tooltip" : undefined
              }
              className={`group h-11 w-11 flex items-center justify-center rounded-xl focus:outline-none ${
                isCollapsed ? "mx-auto" : "ml-auto"
              }`}
            >
              <span className="h-9 w-9 rounded-xl flex items-center justify-center bg-[#F8F9FA] ring-1 ring-inset ring-slate-200/80 text-slate-700 transition-colors duration-150 motion-reduce:transition-none group-hover:bg-blue-50 group-hover:text-blue-600 group-hover:ring-blue-200/80 group-focus-visible:bg-blue-50 group-focus-visible:text-blue-600 group-focus-visible:ring-2 group-focus-visible:ring-blue-600 group-focus-visible:ring-offset-2">
                {isCollapsed ? (
                  <PanelLeftOpen className="w-5 h-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="w-5 h-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
                )}
              </span>
            </button>
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Off-Canvas Drawer */}
      <div
        id="mobile-sidebar-drawer"
        inert={!isMobileOpen || undefined}
        aria-hidden={!isMobileOpen}
        className={`fixed inset-0 z-[60] md:hidden ${
          isMobileOpen ? "visible" : "invisible pointer-events-none"
        }`}
      >
        {/* Backdrop */}
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className={`fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] transition-opacity duration-200 ease-out motion-reduce:transition-none ${
            isMobileOpen ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Drawer Panel */}
        <div
          ref={mobileDrawerRef}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className={`relative z-10 flex flex-col w-[296px] max-w-[85vw] h-dvh bg-white border-r border-slate-200 shadow-2xl select-none transition-transform duration-200 ease-out motion-reduce:transition-none ${
            isMobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {/* Drawer Brand Header + Close Button */}
          <div className="h-16 px-4 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0 bg-white">
            <div className="flex items-center min-w-0">
              <Image
                src="/logo.png"
                alt="Maruthi Motors Yamaha"
                width={156}
                height={38}
                className="h-8 w-auto object-contain"
                priority
              />
            </div>

            <button
              ref={mobileCloseBtnRef}
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex items-center justify-center h-9 w-9 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Section Label */}
          <div className="px-4 pt-3.5 pb-1 shrink-0">
            <span className="text-xs font-semibold tracking-wide text-slate-400">
              Inventory Workflows
            </span>
          </div>

          {/* Drawer Scrollable Navigation */}
          {renderNavigationItems(false, true)}
        </div>
      </div>

      {/* Fixed Floating Tooltip Below Hovered Item (Dark Theme Matching Screenshot) */}
      {tooltip && (
        <div
          id="sidebar-floating-tooltip"
          role="tooltip"
          style={{ top: tooltip.top, left: tooltip.left }}
          className="fixed z-[70] pointer-events-none hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-xl whitespace-nowrap"
        >
          <span
            aria-hidden="true"
            className="absolute -top-1 left-4 w-2 h-2 rotate-45 bg-slate-900"
          />
          <span>{tooltip.label}</span>
          {tooltip.badge && (
            <span
              className={`text-xs font-medium px-1.5 py-0.5 rounded-full tabular-nums ${
                tooltip.badgeTone === "emerald"
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "bg-blue-500 text-white"
              }`}
            >
              {tooltip.badge}
            </span>
          )}
        </div>
      )}
    </>
  );
};
