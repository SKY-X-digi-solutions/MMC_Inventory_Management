"use client";

import React from "react";
import {
  ArrowDownLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  Download,
  Factory,
  FileCheck2,
  GitBranch,
  History,
  RotateCcw,
  SlidersHorizontal,
  Truck,
  User,
  X,
} from "lucide-react";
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
      return <Factory className="w-4 h-4" />;
    case "TRANSFER_OUT":
      return <Truck className="w-4 h-4" />;
    case "DEALER_TRANSFER":
      return <Building2 className="w-4 h-4" />;
    case "TRANSFER_IN":
      return <ArrowDownLeft className="w-4 h-4" />;
    case "DEALER_RETURN":
    case "RETURN_IN":
    case "RETURN":
      return <RotateCcw className="w-4 h-4" />;
    case "SALE":
    case "DEALER_SALE":
      return <BadgeCheck className="w-4 h-4" />;
    case "REGISTRATION_DONE":
      return <FileCheck2 className="w-4 h-4" />;
    default:
      return <SlidersHorizontal className="w-4 h-4" />;
  }
}

function getStatusPillClass(status: string, isRtoDone: boolean): string {
  if (isRtoDone) return "bg-sky-50 text-sky-800 border-sky-200";
  switch (status) {
    case "SOLD":
    case "DELIVERED":
      return "bg-emerald-50 text-emerald-800 border-emerald-200";
    case "IN_TRANSIT":
    case "TRANSFER_PENDING":
      return "bg-violet-50 text-violet-700 border-violet-200";
    case "WITH_DEALER":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    case "RETURNED":
      return "bg-orange-50 text-orange-800 border-orange-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export const VehicleLifecycleDrawer: React.FC<VehicleLifecycleDrawerProps> = ({
  lifecycle,
  onClose,
}) => {
  if (!lifecycle) return null;

  const milestones = [
    {
      key: "purchase",
      stepNo: "01",
      title: "Yamaha Purchase",
      icon: <Factory className="w-4 h-4" />,
      state: lifecycle.purchaseMilestone,
    },
    {
      key: "move",
      stepNo: "02",
      title: "Yard & Transfers",
      icon: <Truck className="w-4 h-4" />,
      state: lifecycle.movementMilestone,
    },
    {
      key: "sale",
      stepNo: "03",
      title: "Sale & Delivery",
      icon: <BadgeCheck className="w-4 h-4" />,
      state: lifecycle.saleMilestone,
    },
    {
      key: "rto",
      stepNo: "04",
      title: "RTO & Closure",
      icon: <FileCheck2 className="w-4 h-4" />,
      state: lifecycle.deliveryRtoMilestone,
    },
  ];

  const renderEventCard = (evt: NormalizedAuditEvent, idx: number) => {
    const style = getStageStyle(evt.movementType);
    const stepNo = String(idx + 1).padStart(2, "0");

    return (
      <div key={evt.movementId} className="relative pl-8 pb-5 last:pb-0">
        {/* Timeline Step Icon */}
        <div
          className={`w-7 h-7 rounded-full border flex items-center justify-center absolute -left-3.5 top-0.5 ring-4 ring-white shadow-xs ${style.iconBgClass}`}
        >
          {getStageIcon(evt.movementType)}
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-3.5 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-900 text-white tabular-nums">
                STEP {stepNo}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${style.badgeClass}`}
              >
                {evt.shortLabel}
              </span>
              <h4 className="text-sm font-semibold text-slate-900">{evt.stageTitle}</h4>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {formatAuditTimestamp(evt.timestamp)}
            </span>
          </div>

          {/* Movement Trail */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2 text-xs mb-2">
            <span className="font-medium text-slate-600">{evt.fromLabel}</span>
            <ArrowRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="font-semibold text-slate-900">{evt.toLabel}</span>
          </div>

          <p className="text-[13px] text-slate-600 leading-relaxed">{evt.notes}</p>

          <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span className="font-mono text-blue-700 font-medium">
              Ref: {evt.documentRefLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-600">
              <User className="w-3 h-3 text-slate-400" />
              {evt.operator}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-slate-50 h-full shadow-2xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                Full Lifecycle Timeline
              </span>
              <span
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${getStatusPillClass(
                  lifecycle.currentStatus,
                  lifecycle.isRtoDone
                )}`}
              >
                {lifecycle.isRtoDone ? "DELIVERED & RTO DONE" : lifecycle.currentStatus}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">
              {lifecycle.modelName}
              {lifecycle.colorName ? ` · ${lifecycle.colorName}` : ""}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
              <span>
                Chassis (VIN): <strong className="font-mono text-slate-900">{lifecycle.chassisNumber}</strong>
              </span>
              {lifecycle.engineNumber && (
                <span>
                  Engine: <strong className="font-mono text-slate-900">{lifecycle.engineNumber}</strong>
                </span>
              )}
              {lifecycle.purchaseRate > 0 && (
                <span>
                  Cost: <strong className="text-slate-900">{formatInr(lifecycle.purchaseRate)}</strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void exportSingleVehicleTimelinePdf(lifecycle)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer"
              title="Download this bike's full timeline PDF"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lifecycle drawer"
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 4-Stage Milestone Progress (Vertical Timeline Card Style) */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-blue-600" />
                <span>Purchase-to-Delivery Stage Progress</span>
              </h3>
              <span className="text-xs text-slate-500 font-medium">
                {lifecycle.events.length} Chronological Event{lifecycle.events.length > 1 ? "s" : ""}
              </span>
            </div>

            <div className="border-l-2 border-slate-200 ml-3.5 pt-1">
              {milestones.map(({ key, stepNo, title, icon, state }) => {
                const isDone = state.completed;
                const isActive = state.active;

                return (
                  <div key={key} className="relative pl-8 pb-3.5 last:pb-0">
                    <div
                      className={`w-7 h-7 rounded-full border flex items-center justify-center absolute -left-3.5 top-0.5 ring-4 ring-slate-50 shadow-xs ${
                        isDone
                          ? "bg-emerald-100 text-emerald-700 border-emerald-300"
                          : isActive
                          ? "bg-blue-100 text-blue-700 border-blue-300"
                          : "border-dashed border-slate-300 bg-slate-100 text-slate-400"
                      }`}
                    >
                      {isDone ? icon : <Clock className="w-3.5 h-3.5" />}
                    </div>

                    <div
                      className={`rounded-2xl p-3.5 border transition-colors ${
                        isDone
                          ? "bg-white border-slate-200/90 shadow-2xs"
                          : isActive
                          ? "bg-blue-50/40 border-blue-200"
                          : "border-dashed border-slate-300 bg-slate-100/70"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                              isDone
                                ? "bg-slate-900 text-white"
                                : isActive
                                ? "bg-blue-700 text-white"
                                : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            STAGE {stepNo}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                              isDone
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : isActive
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-white text-slate-600 border-slate-200"
                            }`}
                          >
                            {state.label}
                          </span>
                          <span className="text-sm font-semibold text-slate-900">
                            {title}
                          </span>
                        </div>
                        <span className="text-xs font-medium text-slate-500 tabular-nums">
                          {state.date || (isDone ? "Completed" : "Pending")}
                        </span>
                      </div>

                      <div className="mt-2 text-xs text-slate-600 font-medium">
                        {state.sublabel}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Vertical Start-to-End Chronological Audit Timeline */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span>Chronological Journey (Start to End)</span>
              </h3>
              <span className="text-xs text-slate-500">
                Current Location: <strong className="text-slate-800">{lifecycle.currentHolderLabel}</strong>
              </span>
            </div>

            <div className="border-l-2 border-slate-200 ml-3.5 pt-1">
              {lifecycle.events.map((evt, idx) => renderEventCard(evt, idx))}

              {/* Pending Final Delivery / Closure Node when lifecycle is still in progress */}
              {(!lifecycle.isDelivered || !lifecycle.isRtoDone) && (
                <div className="relative pl-8 pt-1">
                  <div className="w-7 h-7 rounded-full border-2 border-dashed border-slate-300 bg-slate-100 flex items-center justify-center absolute -left-3.5 top-0.5 ring-4 ring-white">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                  <div className="border border-dashed border-slate-300 bg-slate-100/70 rounded-2xl p-3.5 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800">
                      {lifecycle.isDelivered
                        ? "Pending RTO Registration Completion"
                        : "Pending Customer Sale & Delivery"}
                    </div>
                    <div className="mt-1">
                      Bike is currently held at:{" "}
                      <strong className="text-slate-900">{lifecycle.currentHolderLabel}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white px-6 pr-16 py-3.5 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <span>
            Purchase Invoice: <strong className="text-slate-800">{lifecycle.supplierInvoiceNo || lifecycle.purchaseVoucherNo || "—"}</strong>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer transition-colors"
          >
            Close Timeline
          </button>
        </div>
      </div>
    </div>
  );
};
