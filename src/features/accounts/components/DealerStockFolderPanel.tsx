"use client";

import React, { useMemo, useState } from "react";
import { BadgeCheck, CheckCircle2, RotateCcw } from "lucide-react";
import { VehicleRecord } from "@/types/inventory";
import { isRegistrationPending } from "../registration.service";
import { formatLedgerDate } from "../ybcStatement.service";

interface DealerStockFolderPanelProps {
  dealerName: string;
  subDealerId: string;
  vehicles: VehicleRecord[];
  isSubmitting: boolean;
  onMarkSold: (vehicleId: string) => void;
  onReturn: () => void;
  onMarkRegistrationDone: (vehicleIds: string[]) => void;
}

const TH =
  "py-3 px-4 text-[12px] font-semibold uppercase tracking-wide text-slate-600 whitespace-nowrap border-b border-slate-200";

/** Dealer stock folder (units held) + sold units awaiting RTO registration ("REG DONE"). */
export const DealerStockFolderPanel: React.FC<DealerStockFolderPanelProps> = ({
  dealerName,
  subDealerId,
  vehicles,
  isSubmitting,
  onMarkSold,
  onReturn,
  onMarkRegistrationDone,
}) => {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const held = useMemo(
    () => vehicles.filter((v) => v.status === "WITH_DEALER" && v.currentSubDealerId === subDealerId),
    [vehicles, subDealerId]
  );
  const regPending = useMemo(
    () => vehicles.filter((v) => v.currentSubDealerId === subDealerId && isRegistrationPending(v)),
    [vehicles, subDealerId]
  );

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const markSelected = () => {
    const ids = regPending.filter((v) => selected.has(v.vehicleId)).map((v) => v.vehicleId);
    if (ids.length === 0) return;
    onMarkRegistrationDone(ids);
    setSelected(new Set());
  };

  return (
    <div className="divide-y divide-slate-200">
      <div>
        <div className="px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 border-b border-slate-200">
          <span className="text-[12.5px] font-semibold uppercase tracking-wide text-slate-700">
            Stock With Dealer
          </span>
          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 text-[12px] font-semibold tabular-nums">
            {held.length} {held.length === 1 ? "unit" : "units"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[640px]">
            <thead className="bg-slate-50">
              <tr>
                <th className={TH}>Chassis / Engine</th>
                <th className={TH}>Model / Color</th>
                <th className={`${TH} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {held.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-[13px] text-slate-500">
                    No vehicles currently in {dealerName}&apos;s stock folder.
                  </td>
                </tr>
              ) : (
                held.map((v) => (
                  <tr key={v.vehicleId} className="hover:bg-blue-50/40 transition-colors duration-150">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900 tabular-nums">{v.chassisNumber}</span>
                      <span className="text-slate-300 mx-1.5">&bull;</span>
                      <span className="text-[12px] text-slate-500 tabular-nums">{v.engineNumber}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="font-semibold text-slate-900">{v.modelName}</span>
                      <span className="text-slate-300 mx-1.5">&bull;</span>
                      <span className="text-[12px] text-slate-500">
                        {v.modelCode} &bull; {v.colorName}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => onMarkSold(v.vehicleId)}
                          className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[9px] bg-emerald-50 text-emerald-700 border border-emerald-200 text-[12px] font-semibold hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Sold
                        </button>
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={onReturn}
                          className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[9px] bg-blue-50 text-blue-700 border border-blue-200 text-[12px] font-semibold hover:bg-blue-100 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Return
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-amber-50/60 border-b border-amber-200/70">
          <div className="flex items-center gap-2">
            <span className="text-[12.5px] font-semibold uppercase tracking-wide text-amber-900">
              Sold &mdash; Registration Pending
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-[12px] font-semibold tabular-nums">
              {regPending.length}
            </span>
          </div>
          <button
            type="button"
            disabled={isSubmitting || selected.size === 0}
            onClick={markSelected}
            className="h-8 inline-flex items-center gap-1.5 px-3 rounded-[9px] bg-amber-600 text-white text-[12px] font-semibold hover:bg-amber-700 transition-colors disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <BadgeCheck className="w-3.5 h-3.5" /> Mark Reg Done ({selected.size})
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px] min-w-[560px]">
            <thead className="bg-slate-50">
              <tr>
                <th className={`${TH} w-12`} />
                <th className={TH}>Chassis</th>
                <th className={TH}>Model</th>
                <th className={TH}>Sold On</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {regPending.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-[13px] text-slate-500">
                    No sold units awaiting RTO registration.
                  </td>
                </tr>
              ) : (
                regPending.map((v) => (
                  <tr key={v.vehicleId} className="hover:bg-amber-50/40 transition-colors duration-150">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        aria-label={`Select ${v.chassisNumber}`}
                        checked={selected.has(v.vehicleId)}
                        onChange={() => toggle(v.vehicleId)}
                        className="w-4 h-4 accent-amber-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {v.chassisNumber}
                    </td>
                    <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                      {v.modelName} <span className="text-[12px] text-slate-500">({v.modelCode})</span>
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                      {formatLedgerDate((v.soldAt || v.updatedAt || "").slice(0, 10))}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

