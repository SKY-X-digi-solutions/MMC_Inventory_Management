"use client";

import React, { useEffect, useState } from "react";
import {
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  HEADER_ACTION_BUTTONS,
  HEADER_ACTION_GROUP,
} from "@/shared/ui/buttonStyles";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { downloadVoucherRegisterExcel } from "../purchaseVouchers.mapper";
import { downloadVoucherRegisterPdf } from "../purchaseVouchers.pdf";
import { usePurchaseVouchers, VoucherModeFilter } from "../usePurchaseVouchers";
import { OfficialVoucherPrint } from "./OfficialVoucherPrint";
import { SingleVoucherForm } from "./SingleVoucherForm";

interface PurchaseVouchersWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
}

const MODE_TABS: { id: VoucherModeFilter; label: string }[] = [
  { id: "ALL", label: "All Vouchers" },
  { id: "BULK_DISPATCH", label: "Auto-Bulk Dispatch" },
  { id: "SINGLE_ENTRY", label: "Manual Single Entry" },
];

export const PurchaseVouchersWorkspace: React.FC<PurchaseVouchersWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
}) => {
  const {
    vouchers,
    databaseId,
    stats,
    isLoading,
    isSaving,
    dbError,
    searchTerm,
    setSearchTerm,
    modeFilter,
    setModeFilter,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
    reloadVouchers,
  } = usePurchaseVouchers(selectedBranch, onRefresh);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, modeFilter, selectedBranch]);

  const totalItems = vouchers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedVouchers = vouchers.slice(startIndex, endIndex);

  if (selectedVoucher) {
    return (
      <OfficialVoucherPrint
        voucher={selectedVoucher}
        onBack={() => setSelectedVoucher(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
              <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-2.5 sm:gap-3 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
                    <div className="min-w-0 w-full xl:w-auto space-y-0.5">
                      <h1 className="text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate">
                        Purchase Vouchers
                      </h1>
                        <p className="text-xs text-slate-500 hidden sm:block">
                          Auto-generated per supplier invoice from Bulk Inward imports, plus one-off Single Entry vouchers
                        </p>
                    </div>

  <div className={HEADER_ACTION_GROUP}>
    <button
      type="button"
      onClick={() => void reloadVouchers()}
      disabled={isLoading}
      aria-label="Sync Vouchers"
      className={HEADER_ACTION_BUTTONS.secondary}
    >
      <RefreshCw className={`w-3.5 h-3.5 text-blue-600 shrink-0 ${isLoading ? "animate-spin" : ""}`} />
      <span>Sync</span>
    </button>
    <button
      type="button"
      onClick={() => {
        downloadVoucherRegisterExcel(vouchers);
        toast.success("Downloaded Purchase Vouchers Excel (.xlsx)");
      }}
      disabled={vouchers.length === 0}
      aria-label="Export Excel"
      className={HEADER_ACTION_BUTTONS.secondary}
    >
      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      <span>Excel</span>
    </button>
    <button
      type="button"
      onClick={() =>
        void downloadVoucherRegisterPdf(vouchers, selectedBranch).then(() =>
          toast.success("Downloaded Purchase Vouchers PDF")
        )
      }
      disabled={vouchers.length === 0}
      aria-label="Export PDF"
      className={HEADER_ACTION_BUTTONS.secondary}
    >
      <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
      <span>PDF</span>
    </button>
    <button
      type="button"
      onClick={() => setIsCreating(!isCreating)}
      aria-label={isCreating ? "View Vouchers List" : "Create Single Purchase Voucher"}
      className={HEADER_ACTION_BUTTONS.primary}
    >
      <Plus className="w-3.5 h-3.5 shrink-0" />
      <span className="sm:hidden">{isCreating ? "Vouchers" : "New Voucher"}</span>
      <span className="hidden sm:inline">{isCreating ? "View Vouchers List" : "Create Single Purchase Voucher"}</span>
    </button>
  </div>
</div>

{
  dbError && (
    <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
      Firestore error: {dbError}
    </div>
  )
}

    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
        <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Vouchers</div>
        <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.totalCount}</div>
      </div>
        <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Auto-Generated (Bulk)</div>
          <div className="text-xl sm:text-2xl font-bold text-blue-700 mt-1 tabular-nums">{stats.bulkCount}</div>
        </div>
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
            <div className="text-[11px] font-semibold text-slate-500 uppercase">Vehicles Inwarded</div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{stats.totalUnits}</div>
          </div>
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Net Spend</div>
                <div className="text-base sm:text-xl font-bold text-slate-900 mt-1 tabular-nums truncate">
                  ₹{formatInr(stats.totalValue)}
                </div>
              </div>
            </div>

            {isCreating && (
              <SingleVoucherForm
                defaultBranchId={selectedBranch}
                isSaving={isSaving}
                onSubmit={createSingleVoucher}
                onCancel={() => setIsCreating(false)}
              />
            )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3.5 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 min-w-0">
              <h3 className="text-sm sm:text-lg font-semibold text-slate-900 flex items-center gap-2 truncate">
                <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate">Registered Purchase Vouchers ({vouchers.length})</span>
              </h3>
                <div className="inline-flex flex-nowrap w-full sm:w-auto p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1 [&>button]:flex-1 sm:[&>button]:flex-initial [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:min-w-0">
                  {MODE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setModeFilter(tab.id)}
                            ? "bg-white text-blue-700 shadow-2xs"
                            : "text-slate-600 hover:text-slate-900"
                          }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full md:w-64 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search voucher or invoice no..."
              className="w-full h-9.5 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[1020px] border-collapse">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5 text-center">S.No</th>
                <th className="py-3 px-4">Voucher No</th>
                <th className="py-3 px-3">Mode</th>
                <th className="py-3 px-4">Supplier &amp; Invoice</th>
                <th className="py-3 px-4">Branch</th>
                <th className="py-3 px-4 text-center">Units</th>
                <th className="py-3 px-4 text-right">Net Total (INR)</th>
                <th className="py-3 px-4 text-center">Date</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    Loading live purchase vouchers from Firestore...
                  </td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-400">
                    No purchase vouchers found.
                  </td>
                </tr>
              ) : (
                paginatedVouchers.map((v, idx) => (
                  <tr key={v.purchaseId} className="hover:bg-slate-50">
                    <td className="py-3 px-3.5 text-center tabular-nums text-slate-400 font-medium text-xs">
                      {startIndex + idx + 1}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-blue-700">
                      {v.voucherNumber}
                    </td>
                    <td className="py-3 px-3">
                      {v.entryMode === "BULK_DISPATCH" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                          <Sparkles className="w-3 h-3" />
                          Auto-Bulk
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
                          Single Entry
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.supplierName}</div>
                      <div className="text-xs tabular-nums text-slate-500">
                        {v.supplierInvoiceNo} &bull; {v.plantLocation}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{v.branchName}</td>
                    <td className="py-3 px-4 text-center font-semibold tabular-nums">{v.totalQuantity}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">
                      ₹{formatInr(v.grandTotal)}
                    </td>
                    <td className="py-3 px-4 text-center tabular-nums text-[13px] text-slate-600">
                      {v.invoiceDate || "—"}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedVoucher(v)}
                        className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[13px] font-medium rounded-xl border border-blue-200 cursor-pointer transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Voucher</span>
                      </button>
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
