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

const TH = "py-3 px-3 text-xs font-semibold text-slate-600";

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
      <div className="overflow-x-auto">
        <div className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-50">
          STOCK WITH DEALER ({held.length})
        </div>
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="border-b border-slate-200">
            <tr>
              <th className={TH}>Chassis / Engine</th>
              <th className={TH}>Model / Color</th>
              <th className={`${TH} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {held.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-slate-500">
                  No vehicles currently in {dealerName}&apos;s stock folder.
                </td>
              </tr>
            ) : (
              held.map((v) => (
                <tr key={v.vehicleId} className="hover:bg-blue-50/30">
                  <td className="py-3 px-3">
                    <div className="font-mono font-bold text-slate-900">{v.chassisNumber}</div>
                    <div className="text-[11px] font-mono text-slate-500">{v.engineNumber}</div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-semibold text-slate-900">{v.modelName}</div>
                    <div className="text-[11px] text-slate-500">
                      {v.modelCode} &bull; {v.colorName}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => onMarkSold(v.vehicleId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Sold
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={onReturn}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-semibold hover:bg-blue-100 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Return
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto">
        <div className="px-4 py-2 flex items-center justify-between gap-2 bg-amber-50/70">
          <span className="text-xs font-bold text-amber-800">
            SOLD &mdash; REGISTRATION PENDING ({regPending.length})
          </span>
          <button
            type="button"
            disabled={isSubmitting || selected.size === 0}
            onClick={markSelected}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
          >
            <BadgeCheck className="w-3.5 h-3.5" /> Mark Reg Done ({selected.size})
          </button>
        </div>
        <table className="w-full text-left text-xs sm:text-[13px]">
          <thead className="border-b border-slate-200">
            <tr>
              <th className={`${TH} w-10`} />
              <th className={TH}>Chassis</th>
              <th className={TH}>Model</th>
              <th className={TH}>Sold On</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {regPending.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-slate-500">
                  No sold units awaiting RTO registration.
                </td>
              </tr>
            ) : (
              regPending.map((v) => (
                <tr key={v.vehicleId} className="hover:bg-amber-50/40">
                  <td className="py-2.5 px-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${v.chassisNumber}`}
                      checked={selected.has(v.vehicleId)}
                      onChange={() => toggle(v.vehicleId)}
                      className="w-4 h-4 accent-amber-600 cursor-pointer"
                    />
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">{v.chassisNumber}</td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {v.modelName} <span className="text-[11px] text-slate-500">{v.modelCode}</span>
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-slate-600">
                    {formatLedgerDate((v.soldAt || v.updatedAt || "").slice(0, 10))}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

