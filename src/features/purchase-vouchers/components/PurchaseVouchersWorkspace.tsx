"use client";

import React, { useEffect, useState } from "react";
import {
  Database,
  Eye,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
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
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 tracking-tight">
              Purchase Vouchers
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Auto-generated per supplier invoice from Bulk Inward imports, plus one-off Single Entry vouchers
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => void reloadVouchers()}
            disabled={isLoading}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isLoading ? "animate-spin" : ""}`} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadVoucherRegisterExcel(vouchers);
              toast.success("Downloaded Purchase Vouchers Excel (.xlsx)");
            }}
            disabled={vouchers.length === 0}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl disabled:opacity-50 ${BUTTON_VARIANTS.secondary}`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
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
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-xl disabled:opacity-50 ${BUTTON_VARIANTS.secondary}`}
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCreating(!isCreating)}
            className={`flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-4 h-4" />
            <span>{isCreating ? "View Vouchers List" : "Create Single Purchase Voucher"}</span>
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
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Vouchers</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.totalCount}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Auto-Generated (Bulk)</div>
          <div className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">{stats.bulkCount}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Vehicles Inwarded</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{stats.totalUnits}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Net Spend</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">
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

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              <span>Registered Purchase Vouchers ({vouchers.length})</span>
            </h3>
            <div className="inline-flex p-1 bg-slate-100 rounded-xl border border-slate-200 gap-1">
              {MODE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    modeFilter === tab.id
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
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
