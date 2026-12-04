"use client";

import React, { useEffect, useState } from "react";
import { Eye, FileSpreadsheet, Plus, Search } from "lucide-react";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { usePurchaseVouchers } from "../usePurchaseVouchers";
import { OfficialVoucherPrint } from "./OfficialVoucherPrint";
import { SingleVoucherForm } from "./SingleVoucherForm";

interface PurchaseVouchersWorkspaceProps {
  selectedBranch: string;
  onRefresh: () => void;
}

export const PurchaseVouchersWorkspace: React.FC<PurchaseVouchersWorkspaceProps> = ({
  selectedBranch,
  onRefresh,
}) => {
  const {
    vouchers,
    isLoading,
    isSaving,
    searchTerm,
    setSearchTerm,
    selectedVoucher,
    setSelectedVoucher,
    isCreating,
    setIsCreating,
    createSingleVoucher,
  } = usePurchaseVouchers(selectedBranch, onRefresh);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedBranch]);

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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white px-4 py-3 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold leading-tight text-slate-900 tracking-tight">
            Purchase Vouchers
          </h1>
          <div className="relative w-full sm:w-64 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search voucher or invoice no..."
              className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-normal focus:bg-white focus:border-blue-500 outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCreating(!isCreating)}
          className="w-full sm:w-auto justify-center flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-xl shadow-xs cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{isCreating ? "View Vouchers List" : "Create Single Purchase Voucher"}</span>
        </button>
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
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-semibold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-blue-600" />
            <span>Registered Purchase Vouchers ({vouchers.length})</span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[960px] border-collapse">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5 text-center">S.No</th>
                <th className="py-3 px-4">Voucher No</th>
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
                  <td colSpan={8} className="py-8 text-center text-slate-400">Loading purchase vouchers...</td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">No purchase vouchers found.</td>
                </tr>
              ) : (
                paginatedVouchers.map((v, idx) => (
                  <tr key={v.purchaseId} className="hover:bg-slate-50">
                    <td className="py-3 px-3.5 text-center tabular-nums text-slate-400 font-medium text-xs">{startIndex + idx + 1}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-blue-700">{v.voucherNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{v.supplierName}</div>
                      <div className="text-xs tabular-nums text-slate-500">
                        {v.supplierInvoiceNo} &bull; {v.plantLocation}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800">{v.branchName}</td>
                    <td className="py-3 px-4 text-center font-semibold">{v.totalQuantity}</td>
                    <td className="py-3 px-4 text-right tabular-nums font-semibold text-slate-900">₹{formatInr(v.grandTotal)}</td>
                    <td className="py-3 px-4 text-center tabular-nums text-[13px] text-slate-600">{v.invoiceDate || "—"}</td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedVoucher(v)}
                        className="inline-flex items-center gap-1.5 h-8 px-3.5 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white text-[13px] font-medium rounded-xl border border-blue-200 cursor-pointer"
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

