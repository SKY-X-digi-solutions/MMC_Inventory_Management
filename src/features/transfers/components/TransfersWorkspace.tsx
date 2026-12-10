"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Truck,
} from "lucide-react";
import toast from "react-hot-toast";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import {
  downloadTransferChallanExcel,
  downloadTransferChallanPdf,
  downloadTransfersRegisterExcel,
  downloadTransfersRegisterPdf,
} from "../transfers.export";
import { SprintTransferRecord } from "../transfers.schema";
import { TransferQueueFilter, useTransfers } from "../useTransfers";
import { BulkTransferForm } from "./BulkTransferForm";

interface TransfersWorkspaceProps {
  selectedBranch: string;
  vehicles: VehicleRecord[];
  onRefresh: () => void;
  preSelectedVehicle?: VehicleRecord | null;
  onClearPreSelected?: () => void;
}

const FILTER_TABS: { id: TransferQueueFilter; label: string }[] = [
  { id: "ALL", label: "All Transfers" },
  { id: "IN_TRANSIT", label: "In Transit" },
  { id: "REMOTE_PENDING", label: "Tiruvannamalai Sync" },
  { id: "DEALER", label: "YBC / External" },
  { id: "COMPLETED", label: "Completed" },
];

export const TransfersWorkspace: React.FC<TransfersWorkspaceProps> = ({
  selectedBranch,
  vehicles,
  onRefresh,
  preSelectedVehicle,
  onClearPreSelected,
}) => {
  const {
    transfers,
    pricingModels,
    subDealers,
    databaseId,
    stats,
    isLoading,
    isSubmitting,
    dbError,
    searchTerm,
    setSearchTerm,
    queueFilter,
    setQueueFilter,
    activeChallan,
    setActiveChallan,
    dispatchBatch,
    confirmReceipt,
    reloadTransfers,
  } = useTransfers(selectedBranch, onRefresh);

  const [isCreating, setIsCreating] = useState(Boolean(preSelectedVehicle));
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, queueFilter, selectedBranch]);

  const totalItems = transfers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginated = transfers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const renderDest = (t: SprintTransferRecord) =>
    t.transferType === "BRANCH_TO_BRANCH"
      ? `${t.toBranchName || "Branch"}${t.isRemoteTarget ? " (Remote DB)" : ""}`
      : t.toSubDealerName || "Dealer";

  if (activeChallan) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveChallan(null)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
            >
              <ArrowLeft className="w-4 h-4 text-blue-600" />
              <span>Back to Transfers</span>
            </button>
            <span className="text-sm font-bold font-mono bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-1 rounded-lg">
              {activeChallan.challanNumber}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadTransferChallanExcel(activeChallan);
                toast.success(`Downloaded ${activeChallan.challanNumber}.xlsx`);
              }}
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void downloadTransferChallanPdf(activeChallan).then(() =>
                  toast.success(`Downloaded ${activeChallan.challanNumber}.pdf`)
                )
              }
              className={`flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
            >
              <FileText className="w-4 h-4" />
              <span>Download Challan PDF</span>
            </button>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div><span className="text-slate-500 block">Route</span><strong className="text-slate-900">{activeChallan.fromBranchName} &rarr; {renderDest(activeChallan)}</strong></div>
            <div><span className="text-slate-500 block">Dispatch Date</span><strong className="text-slate-900">{activeChallan.dispatchDate}</strong></div>
            <div><span className="text-slate-500 block">Status</span><strong className="text-blue-700">{activeChallan.status}</strong></div>
            <div><span className="text-slate-500 block">Total Wholesale</span><strong className="font-mono text-slate-900">₹{formatInr(activeChallan.wholesaleTotalAmount)}</strong></div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs min-w-[650px]">
              <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Chassis No (VIN)</th>
                  <th className="py-2.5 px-3">Engine No</th>
                  <th className="py-2.5 px-3">Model</th>
                  <th className="py-2.5 px-3">Color</th>
                  <th className="py-2.5 px-3 text-right">Wholesale Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeChallan.items.map((it, idx) => (
                  <tr key={it.itemId}>
                    <td className="py-2 px-3 text-slate-400">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono font-bold text-blue-900">{it.chassisNumber}</td>
                    <td className="py-2 px-3 font-mono">{it.engineNumber}</td>
                    <td className="py-2 px-3 font-semibold">{it.modelName} ({it.modelCode})</td>
                    <td className="py-2 px-3">{it.colorName}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold">₹{formatInr(it.wholesaleRate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Stock Transfers &amp; Batch Dispatch
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Tirupattur branches, Tiruvannamalai remote sync queue &amp; YBC Sub-Dealer folder dispatches
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void reloadTransfers()}
            disabled={isLoading}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadTransfersRegisterExcel(transfers);
              toast.success("Downloaded Stock Transfers Excel (.xlsx)");
            }}
            disabled={transfers.length === 0}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl disabled:opacity-50 ${BUTTON_VARIANTS.secondary}`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void downloadTransfersRegisterPdf(transfers, selectedBranch).then(() =>
                toast.success("Downloaded Stock Transfers PDF")
              )
            }
            disabled={transfers.length === 0}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl disabled:opacity-50 ${BUTTON_VARIANTS.secondary}`}
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreating((p) => !p)}
            className={`flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-4 h-4" />
            <span>{isCreating ? "View Register" : "New Batch Transfer"}</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Challans</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.totalChallans}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200">
          <div className="text-[11px] font-semibold text-amber-700 uppercase">In-Transit Locked</div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
            {stats.lockedUnits} units
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Tiruvannamalai Pending</div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">{stats.remotePendingCount}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">YBC / Dealer Dispatches</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{stats.dealerCount}</div>
        </div>
      </div>

      {isCreating && (
        <BulkTransferForm
          selectedBranch={selectedBranch}
          vehicles={vehicles}
          pricingModels={pricingModels}
          subDealers={subDealers}
          preSelectedVehicle={preSelectedVehicle}
          isSubmitting={isSubmitting}
          onCancel={() => {
            setIsCreating(false);
            onClearPreSelected?.();
          }}
          onDispatch={async (input) => {
            const created = await dispatchBatch(input);
            if (created) {
              setActiveChallan(created);
              return true;
            }
            return false;
          }}
        />
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2 mr-2">
              <ArrowRightLeft className="w-4 h-4 text-blue-600" />
              <span>Transfer Register ({transfers.length})</span>
            </h3>
            <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              {FILTER_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQueueFilter(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    queueFilter === t.id ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search challan, VIN, dealer..."
              className="w-full h-9.5 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[980px]">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Challan No</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-4">Route (From &rarr; To)</th>
                <th className="py-3 px-3 text-center">Units</th>
                <th className="py-3 px-3 text-right">Value</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    Loading live transfers from Firestore...
                  </td>
                </tr>
              ) : paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No transfers recorded yet. Click <strong>New Batch Transfer</strong> to dispatch stock.
                  </td>
                </tr>
              ) : (
                paginated.map((t) => (
                  <tr key={t.transferId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-bold text-blue-700">
                      <div>{t.challanNumber}</div>
                      <div className="text-[11px] font-sans font-normal text-slate-500">{t.dispatchDate}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                          t.isRemoteTarget
                            ? "bg-purple-50 text-purple-700 border border-purple-200"
                            : t.transferType === "BRANCH_TO_BRANCH"
                            ? "bg-blue-50 text-blue-700 border border-blue-200"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {t.isRemoteTarget
                          ? "Remote DB (TVM)"
                          : t.transferType === "BRANCH_TO_BRANCH"
                          ? "Same-DB Branch"
                          : "Dealer Folder"}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">
                        {t.fromBranchName} &rarr; {renderDest(t)}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {t.items[0]?.chassisNumber}
                        {t.items.length > 1 ? ` +${t.items.length - 1} more` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold tabular-nums">{t.totalQuantity}</td>
                    <td className="py-3 px-3 text-right font-mono font-semibold">
                      ₹{formatInr(t.wholesaleTotalAmount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          t.status === "IN_TRANSIT"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {t.status === "IN_TRANSIT" ? (
                          <Truck className="w-3 h-3" />
                        ) : (
                          <CheckCircle2 className="w-3 h-3" />
                        )}
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {t.status === "IN_TRANSIT" && !t.isRemoteTarget && (
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void confirmReceipt(t)}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
                          >
                            Confirm Receipt
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setActiveChallan(t)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Challan
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>
    </div>
  );
};

