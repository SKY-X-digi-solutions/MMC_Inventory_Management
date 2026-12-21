"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { PricingColorVariant } from "../pricingModels.schema";
import { inferColorHex } from "../pricingModels.service";

interface ModelColorsDropdownProps {
  colors: PricingColorVariant[];
  compact?: boolean;
}

export function formatColorDisplayName(colorName: string): string {
  return colorName === colorName.toUpperCase()
    ? colorName.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())
    : colorName;
}

export function resolveColorSwatchHex(c: PricingColorVariant): string {
  const isGenericDark =
    !c.hexCode ||
    c.hexCode.toUpperCase() === "#1F2937" ||
    (c.hexCode.toUpperCase() === "#111827" && !/black|dark/i.test(c.colorName));
  return isGenericDark ? inferColorHex(c.colorName, c.colorCode) : c.hexCode;
}

/**
 * Compact dropdown button displaying a model's color variants with true swatch dots,
 * opening a portal menu so it never clips inside cards or horizontally scrollable tables.
 */
export const ModelColorsDropdown: React.FC<ModelColorsDropdownProps> = ({
  colors,
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 240,
  });

  const list = colors.length > 0
    ? colors
    : [{ colorId: "STD", colorCode: "STD", colorName: "Standard", hexCode: "#111827" }];

  const primary = list[0];
  const extraCount = list.length - 1;
  const primaryHex = resolveColorSwatchHex(primary);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = Math.max(230, Math.min(290, rect.width + 40));
    const clampedLeft = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - menuWidth - 8)
    );
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(220, list.length * 36 + 34);
    const top =
      spaceBelow >= estimatedHeight || spaceBelow >= 140
        ? rect.bottom + 6
        : Math.max(8, rect.top - estimatedHeight - 6);

    setCoords({ top, left: clampedLeft, width: menuWidth });
  };

  useLayoutEffect(() => {
    if (isOpen) updatePosition();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, list.length]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    const handleReposition = () => setIsOpen(false);

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [isOpen]);

  return (
    <div
      className={compact ? "inline-block max-w-full" : "block w-full"}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        title={list.map((c) => formatColorDisplayName(c.colorName)).join(", ")}
        className={`inline-flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 hover:bg-white hover:border-blue-300 text-left transition-colors cursor-pointer ${
          compact ? "px-2.5 py-1.5 text-xs max-w-[220px]" : "w-full px-3 py-2 text-xs"
        } ${isOpen ? "border-blue-400 bg-white ring-2 ring-blue-500/15" : ""}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
            style={{ backgroundColor: primaryHex }}
          />
          <span className="font-medium text-slate-700 truncate">
            {formatColorDisplayName(primary.colorName)}
          </span>
          {extraCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200/70 text-[10px] font-semibold tabular-nums shrink-0">
              +{extraCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>

      {isOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: coords.width,
            }}
            onClick={(e) => e.stopPropagation()}
            className="z-[9999] bg-white rounded-xl border border-slate-200 shadow-xl p-1.5 space-y-1 max-h-56 overflow-y-auto animate-in fade-in zoom-in-95 duration-100"
          >
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100">
              Available Colors ({list.length})
            </div>
            {list.map((c) => (
              <div
                key={`${c.colorCode}_${c.colorName}`}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 text-xs"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                    style={{ backgroundColor: resolveColorSwatchHex(c) }}
                  />
                  <span className="font-medium text-slate-800 truncate">
                    {formatColorDisplayName(c.colorName)}
                  </span>
                </span>
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold tabular-nums shrink-0">
                  {c.colorCode}
                </span>
              </div>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
};
