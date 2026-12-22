"use client";

import React, { useEffect, useMemo } from "react";
import { VehicleRecord } from "@/types/inventory";
import { InventoryService } from "@/services/inventory.service";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import {
  X,
  Building2,
  History,
  ArrowRightLeft,
  ShieldCheck,
  Eye,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

interface VehicleDetailDrawerProps {
  vehicle: VehicleRecord | null;
  onClose: () => void;
  onOpenTransfer: (vehicle: VehicleRecord) => void;
  onViewModelMaster?: (vehicle: VehicleRecord) => void;
  onStatusUpdated?: () => void;
}

export const VehicleDetailDrawer: React.FC<VehicleDetailDrawerProps> = ({
  vehicle,
  onClose,
  onOpenTransfer,
  onViewModelMaster,
  onStatusUpdated,
}) => {
  useEffect(() => {
    if (!vehicle) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [vehicle, onClose]);

  const movements = useMemo(() => {
    if (!vehicle) return [];
    return InventoryService.getMovements(vehicle.vehicleId);
  }, [vehicle]);

  if (!vehicle) return null;

  const handleUpdateStatus = (newStatus: any, reason: string) => {
    InventoryService.updateVehicleStatus(vehicle.vehicleId, newStatus, reason);
    vehicle.status = newStatus;
    onStatusUpdated?.();
  };

  const identifierRows: { label: string; value: string; highlight?: boolean }[] = [
    { label: "Chassis No (VIN)", value: vehicle.chassisNumber, highlight: true },
    { label: "Engine Number", value: vehicle.engineNumber },
    { label: "Key Code", value: vehicle.keyNumber || "KY-01" },
    { label: "Battery Number", value: vehicle.batteryNumber || "EXIDE-12V" },
    { label: "Manufacturing Date", value: vehicle.manufacturingDate || "2026-10-15" },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="vehicle-detail-drawer-title"
      className="fixed inset-0 z-[80] flex justify-end bg-slate-900/45 backdrop-blur-[2px] animate-fadeIn font-sans"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white w-full lg:w-[520px] lg:max-w-[520px] h-dvh shadow-2xl flex flex-col lg:border-l border-slate-200 animate-slideInRight overflow-hidden">
        {/* Sticky Header */}
        <div className="shrink-0 px-4 py-4 sm:px-6 border-b border-slate-200 bg-white">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center max-w-full">
                <span
                  title={vehicle.vehicleId}
                  className="text-[11.5px] font-medium text-slate-500 bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 rounded-md tabular-nums whitespace-nowrap truncate"
                >
                  {vehicle.vehicleId}
                </span>
              </div>
              <h2
                id="vehicle-detail-drawer-title"
                className="text-[18px] sm:text-[19px] font-semibold text-slate-900 tracking-tight leading-snug mt-2 truncate"
              >
                {vehicle.modelName}
              </h2>
              <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[13px] text-slate-500 mt-0.5">
                <span className="font-medium text-slate-600">{vehicle.colorName}</span>
                <span className="text-slate-300">&bull;</span>
                <span className="tabular-nums font-medium text-slate-500">{vehicle.modelCode}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {onViewModelMaster && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onViewModelMaster(vehicle);
                }}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[9px] bg-[#EFF6FF] hover:bg-blue-600 text-[#2563EB] hover:text-white text-xs font-semibold border border-blue-200/90 hover:border-blue-600 transition-colors cursor-pointer shadow-2xs group"
                title="Open this model in Model Masters Dashboard"
              >
                <Eye className="w-3.5 h-3.5 text-[#2563EB] group-hover:text-white transition-colors shrink-0" />
                <span>View Model Master</span>
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-5 bg-[#F8FAFC]/70">
          {/* Unit Status & Yard Location */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[13px] font-semibold text-slate-700">Unit Status</span>
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 font-semibold text-xs rounded-full border ${
                    vehicle.status === "AVAILABLE"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : vehicle.status === "DAMAGED"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : vehicle.status === "SERVICE"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  {vehicle.status}
                </span>

                {vehicle.status === "AVAILABLE" && (
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateStatus("DAMAGED", "Transit damage reported at yard")
                    }
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-medium text-rose-600 bg-white hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Flag Damage</span>
                  </button>
                )}
                {(vehicle.status === "DAMAGED" || vehicle.status === "SERVICE") && (
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateStatus("AVAILABLE", "PDI cleared & restored to stock")
                    }
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Clear to Available</span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-semibold text-slate-900 leading-snug truncate">
                    {vehicle.branchName || "Main Showroom"}
                  </div>
                  <div className="text-xs text-slate-500 truncate">
                    {vehicle.locationName || "Yard Floor"}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-[11.5px] font-medium text-slate-500">Bay Code</div>
                <div className="tabular-nums font-semibold text-[#2563EB] text-[13.5px] mt-0.5">
                  {vehicle.binCode || "YARD-A1"}
                </div>
              </div>
            </div>
          </div>

          {/* Unique Physical Identifiers (2-column label/value rows) */}
          <div className="space-y-2.5">
            <h3 className="text-[13px] font-semibold text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Unique Physical Identifiers</span>
            </h3>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs divide-y divide-slate-100 overflow-hidden">
              {identifierRows.map((row) => (
                <div
                  key={row.label}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-[13px]"
                >
                  <span className="text-slate-500 font-medium truncate">{row.label}</span>
                  {row.highlight ? (
                    <span className="tabular-nums font-semibold text-blue-700 bg-blue-50/70 border border-blue-200/80 px-2.5 py-0.5 rounded-lg text-right whitespace-nowrap">
                      {row.value}
                    </span>
                  ) : (
                    <span className="tabular-nums font-semibold text-slate-800 text-right whitespace-nowrap">
                      {row.value}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Customer Association (if sold or reserved) */}
          {vehicle.customerName && (
            <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 space-y-1.5">
              <div className="text-[13px] font-semibold text-amber-900">
                Assigned Customer Record
              </div>
              <div className="text-[13px]">
                <div className="font-semibold text-slate-900">{vehicle.customerName}</div>
                {vehicle.customerPhone && (
                  <div className="text-slate-600 tabular-nums mt-0.5">{vehicle.customerPhone}</div>
                )}
                {vehicle.salesInvoiceId && (
                  <div className="text-blue-700 tabular-nums font-medium mt-1">
                    Invoice: {vehicle.salesInvoiceId}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Unit Movement History */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-slate-700 flex items-center gap-1.5">
                <History className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Unit Movement History</span>
              </h3>
              <span className="text-[11.5px] font-semibold text-slate-500 bg-slate-100 border border-slate-200/80 px-2 py-0.5 rounded-full tabular-nums">
                {movements.length} {movements.length === 1 ? "Event" : "Events"}
              </span>
            </div>

            {movements.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-slate-200 px-4 py-6 flex flex-col items-center justify-center text-center gap-2">
                <span className="w-9 h-9 rounded-full bg-slate-100 text-slate-400 inline-flex items-center justify-center">
                  <History className="w-4 h-4" />
                </span>
                <p className="text-[13px] font-medium text-slate-500">
                  No movement events logged yet.
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
                <div className="border-l-2 border-blue-200 ml-2 space-y-4 py-0.5">
                  {movements.map((m) => (
                    <div key={m.movementId} className="relative pl-5 text-[13px]">
                      <div className="w-2.5 h-2.5 bg-blue-600 rounded-full absolute -left-[5.5px] top-1.5 ring-4 ring-white" />
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">{m.movementType}</span>
                        {m.movementDate && (
                          <span className="text-xs tabular-nums font-medium text-slate-400">
                            {m.movementDate.replace("T", " ").slice(0, 16)}
                          </span>
                        )}
                      </div>
                      {m.notes && <p className="text-xs text-slate-600 mt-0.5">{m.notes}</p>}
                      <div className="text-[11.5px] text-slate-400 tabular-nums mt-0.5">
                        Ref: {m.referenceId} ({m.createdBy})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="shrink-0 px-4 py-3.5 sm:px-6 border-t border-slate-200 bg-white flex items-center gap-2.5">
          {vehicle.status === "AVAILABLE" && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTransfer(vehicle);
              }}
              className={`flex-1 h-10 inline-flex items-center justify-center gap-2 px-4 rounded-[10px] text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
            >
              <ArrowRightLeft className="w-4 h-4 shrink-0" />
              <span>Transfer</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`${
              vehicle.status === "AVAILABLE" ? "px-5 shrink-0" : "flex-1 px-4"
            } h-10 inline-flex items-center justify-center rounded-[10px] text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

