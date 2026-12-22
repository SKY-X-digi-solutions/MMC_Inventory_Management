"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Clock,
  Download,
  Factory,
  FileCheck2,
  FileText,
  GitBranch,
  History,
  MapPin,
  RotateCcw,
  SlidersHorizontal,
  Truck,
  User,
  X,
} from "lucide-react";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr } from "@/shared/utils/currency";
import type { StockMovementType } from "@/types/inventory";
import {
  exportSingleVehicleTimelinePdf,
  formatAuditTimestamp,
  getStageStyle,
  type NormalizedAuditEvent,
  type VehicleLifecycleRecord,
} from "../movementAudit.service";

interface VehicleLifecycleDrawerProps {
  lifecycle: VehicleLifecycleRecord | null;
  onClose: () => void;
}

function getStageIcon(type: StockMovementType): React.ReactNode {
  switch (type) {
    case "PURCHASE":
      return <Factory className="w-3.5 h-3.5" />;
    case "TRANSFER_OUT":
      return <Truck className="w-3.5 h-3.5" />;
    case "DEALER_TRANSFER":
      return <Building2 className="w-3.5 h-3.5" />;
    case "TRANSFER_IN":
      return <ArrowDownLeft className="w-3.5 h-3.5" />;
    case "DEALER_RETURN":
    case "RETURN_IN":
    case "RETURN":
      return <RotateCcw className="w-3.5 h-3.5" />;
    case "SALE":
    case "DEALER_SALE":
      return <BadgeCheck className="w-3.5 h-3.5" />;
    case "REGISTRATION_DONE":
      return <FileCheck2 className="w-3.5 h-3.5" />;
    default:
      return <SlidersHorizontal className="w-3.5 h-3.5" />;
  }
}

function getStatusPillClass(status: string, isRtoDone: boolean): string {
  if (isRtoDone) return "bg-sky-50 text-sky-700 border-sky-200";
  switch (status) {
    case "AVAILABLE":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "SOLD":
    case "DELIVERED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "IN_TRANSIT":
    case "TRANSFER_PENDING":
      return "bg-violet-50 text-violet-700 border-violet-200";
    case "WITH_DEALER":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "RETURNED":
      return "bg-amber-50 text-amber-700 border-amber-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export const VehicleLifecycleDrawer: React.FC<VehicleLifecycleDrawerProps> = ({
  lifecycle,
  onClose,
}) => {
  const [isClosing, setIsClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      onClose();
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 175);
  }, [isClosing, onClose]);

  useEffect(() => {
    setIsClosing(false);
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [lifecycle?.vehicleKey]);

  useEffect(() => {
    if (!lifecycle) return;
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector("main");
    const prevMainOverflow = mainEl?.style.overflowY ?? "";

    document.body.style.overflow = "hidden";
    if (mainEl) mainEl.style.overflowY = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") requestClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflowY = prevMainOverflow;
    };
  }, [lifecycle, requestClose]);

  if (!lifecycle || typeof document === "undefined") return null;

  const milestones = [
    {
      key: "purchase",
      stepNo: "01",
      title: "Yamaha Purchase",
      icon: <Factory className="w-3.5 h-3.5" />,
      state: lifecycle.purchaseMilestone,
    },
    {
      key: "move",
      stepNo: "02",
      title: "Yard & Transfers",
      icon: <Truck className="w-3.5 h-3.5" />,
      state: lifecycle.movementMilestone,
    },
    {
      key: "sale",
      stepNo: "03",
      title: "Sale & Delivery",
      icon: <BadgeCheck className="w-3.5 h-3.5" />,
      state: lifecycle.saleMilestone,
    },
    {
      key: "rto",
      stepNo: "04",
      title: "RTO & Closure",
      icon: <FileCheck2 className="w-3.5 h-3.5" />,
      state: lifecycle.deliveryRtoMilestone,
    },
  ];

  const hasPendingClosureNode = !lifecycle.isDelivered || !lifecycle.isRtoDone;

  const renderEventCard = (evt: NormalizedAuditEvent, idx: number, isLast: boolean) => {
    const style = getStageStyle(evt.movementType);
    const stepNo = String(idx + 1).padStart(2, "0");

    return (
      <div
        key={evt.movementId}
        className={`relative pl-10 ${isLast ? "" : "pb-4"}`}
      >
        {!isLast && (
          <span
            aria-hidden="true"
            className="absolute left-[15px] top-8 bottom-0 w-[2px] bg-slate-200"
          />
        )}

        <div
          className={`w-8 h-8 rounded-full border flex items-center justify-center absolute left-0 top-0.5 ring-4 ring-[#F8FAFC] shadow-2xs ${style.iconBgClass}`}
        >
          {getStageIcon(evt.movementType)}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-900 text-white tabular-nums whitespace-nowrap">
                Step {stepNo}
              </span>
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style.badgeClass}`}
              >
                {evt.shortLabel}
              </span>
              <h4 className="text-[13.5px] font-semibold text-slate-900 leading-snug">
                {evt.stageTitle}
              </h4>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
              {formatAuditTimestamp(evt.timestamp)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs">
            <span className="font-medium text-slate-600 break-words">{evt.fromLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
            <span className="font-semibold text-slate-900 break-words">{evt.toLabel}</span>
          </div>

          {evt.notes && (
            <p className="text-[13px] text-slate-600 leading-relaxed break-words">
              {evt.notes}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pt-2.5 border-t border-slate-100 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#2563EB] font-medium min-w-0 break-all tabular-nums">
              <FileText className="w-3.5 h-3.5 shrink-0 text-blue-500" />
              <span>Ref: {evt.documentRefLabel}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium whitespace-nowrap shrink-0">
              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{evt.operator}</span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-lifecycle-drawer-title"
      data-closing={isClosing ? "true" : undefined}
      className="lifecycle-drawer-backdrop fixed inset-0 z-[80] flex justify-end bg-slate-900/45 backdrop-blur-[3px] font-sans overscroll-contain"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        data-closing={isClosing ? "true" : undefined}
        className="lifecycle-drawer-panel w-full lg:w-[720px] lg:max-w-[720px] bg-white h-dvh shadow-2xl lg:border-l border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Header */}
        <div className="shrink-0 bg-white px-4 py-4 sm:px-6 border-b border-slate-200 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <span
                aria-hidden="true"
                className="w-10 h-10 rounded-[10px] bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0 mt-0.5"
              >
                <GitBranch className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="vehicle-lifecycle-drawer-title"
                  className="text-[18px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-snug truncate"
                >
                  {lifecycle.modelName}
                </h2>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  {lifecycle.colorName && (
                    <span className="text-[13px] font-medium text-slate-500">
                      {lifecycle.colorName}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full border whitespace-nowrap ${getStatusPillClass(
                      lifecycle.currentStatus,
                      lifecycle.isRtoDone
                    )}`}
                  >
                    {lifecycle.isRtoDone ? "DELIVERED & RTO DONE" : lifecycle.currentStatus}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={requestClose}
              aria-label="Close lifecycle drawer"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Balanced Vehicle Identifiers Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 min-w-0">
              <div className="text-[11px] font-medium text-slate-500 leading-tight">
                Chassis No (VIN)
              </div>
              <div
                title={lifecycle.chassisNumber}
                className="text-[13px] font-semibold text-slate-900 tabular-nums truncate mt-0.5"
              >
                {lifecycle.chassisNumber}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 min-w-0">
              <div className="text-[11px] font-medium text-slate-500 leading-tight">
                Engine Number
              </div>
              <div
                title={lifecycle.engineNumber || "—"}
                className="text-[13px] font-semibold text-slate-900 tabular-nums truncate mt-0.5"
              >
                {lifecycle.engineNumber || "—"}
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 min-w-0">
              <div className="text-[11px] font-medium text-slate-500 leading-tight">
                Purchase Cost
              </div>
              <div className="text-[13px] font-semibold text-slate-900 tabular-nums truncate mt-0.5">
                {lifecycle.purchaseRate > 0 ? `₹${formatInr(lifecycle.purchaseRate)}` : "—"}
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-5 sm:px-6 pb-8 space-y-6 bg-[#F8FAFC]">
          {/* Section 1: Purchase-to-Delivery Stage Progress */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] sm:text-[15px] font-semibold text-slate-900 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Purchase-to-Delivery Progress</span>
              </h3>
              <span className="text-xs font-medium text-slate-500 bg-white border border-slate-200 px-2.5 py-0.5 rounded-full tabular-nums whitespace-nowrap shrink-0">
                {lifecycle.events.length} {lifecycle.events.length === 1 ? "Event" : "Events"}
              </span>
            </div>

            <div>
              {milestones.map(({ key, stepNo, title, icon, state }, idx) => {
                const isDone = state.completed;
                const isCurrent = !isDone && state.active;
                const isLast = idx === milestones.length - 1;
                const statusLabel =
                  state.label.trim().toLowerCase() === title.trim().toLowerCase()
                    ? isDone
                      ? "Completed"
                      : "Pending"
                    : state.label;

                return (
                  <div
                    key={key}
                    style={{ animationDelay: `${idx * 45}ms` }}
                    className={`lifecycle-stage-enter relative pl-10 ${isLast ? "" : "pb-3"}`}
                  >
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[15px] top-8 bottom-0 w-[2px] ${
                          isDone ? "bg-emerald-200" : "bg-slate-200"
                        }`}
                      />
                    )}

                    <div
                      className={`w-8 h-8 rounded-full border flex items-center justify-center absolute left-0 top-1 ring-4 ring-[#F8FAFC] shadow-2xs ${
                        isDone
                          ? "bg-emerald-50 text-emerald-600 border-emerald-300"
                          : isCurrent
                          ? "bg-[#EFF6FF] text-[#2563EB] border-blue-300"
                          : "bg-slate-100 text-slate-400 border-slate-200"
                      }`}
                    >
                      {isDone || isCurrent ? icon : <Clock className="w-3.5 h-3.5" />}
                    </div>

                    <div
                      className={`rounded-2xl p-3.5 sm:p-4 border transition-colors ${
                        isDone
                          ? "bg-white border-emerald-200/80 shadow-2xs"
                          : isCurrent
                          ? "bg-[#EFF6FF]/60 border-blue-200 shadow-2xs"
                          : "bg-white border-dashed border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap ${
                              isDone
                                ? "bg-emerald-600 text-white"
                                : isCurrent
                                ? "bg-[#2563EB] text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            Stage {stepNo}
                          </span>
                          <span className="text-[13.5px] font-semibold text-slate-900">
                            {title}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${
                              isDone
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : isCurrent
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-slate-50 text-slate-500 border-slate-200"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0">
                          {state.date || (isDone ? "Completed" : "Pending")}
                        </span>
                      </div>

                      {state.sublabel && (
                        <div className="mt-1.5 text-xs text-slate-600 font-medium">
                          {state.sublabel}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 2: Chronological Journey */}
          <section className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] sm:text-[15px] font-semibold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Chronological Journey</span>
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-blue-200/80 text-xs font-semibold max-w-full">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{lifecycle.currentHolderLabel}</span>
              </span>
            </div>

            <div>
              {lifecycle.events.map((evt, idx) =>
                renderEventCard(
                  evt,
                  idx,
                  idx === lifecycle.events.length - 1 && !hasPendingClosureNode
                )
              )}

              {hasPendingClosureNode && (
                <div className="relative pl-10">
                  <div className="w-8 h-8 rounded-full border border-dashed border-slate-300 bg-slate-100 text-slate-400 flex items-center justify-center absolute left-0 top-0.5 ring-4 ring-[#F8FAFC]">
                    <Clock className="w-3.5 h-3.5" />
                  </div>
                  <div className="border border-dashed border-slate-200 bg-white rounded-2xl p-3.5 sm:p-4 text-xs text-slate-600 space-y-1">
                    <div className="text-[13px] font-semibold text-slate-800">
                      {lifecycle.isDelivered
                        ? "Pending RTO Registration Completion"
                        : "Pending Customer Sale & Delivery"}
                    </div>
                    <div>
                      Current location:{" "}
                      <strong className="font-semibold text-slate-900">
                        {lifecycle.currentHolderLabel}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Fixed Footer */}
        <div className="shrink-0 bg-white px-4 py-3.5 sm:px-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs text-slate-500 min-w-0 truncate">
            <span>Purchase Invoice: </span>
            <strong className="font-semibold text-slate-900 tabular-nums">
              {lifecycle.supplierInvoiceNo || lifecycle.purchaseVoucherNo || "—"}
            </strong>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void exportSingleVehicleTimelinePdf(lifecycle)}
              className={`flex-1 sm:flex-initial h-10 px-4 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
              title="Download this bike's full timeline PDF"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={requestClose}
              className={`flex-1 sm:flex-initial h-10 px-5 rounded-[10px] inline-flex items-center justify-center text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
