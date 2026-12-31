"use client";

import React, { useMemo, useState } from "react";
import {
  Bike,
  ChevronDown,
  ChevronRight,
  IndianRupee,
  Plus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
  FILTER_TAB_GROUP,
  SEARCH_BAR_INPUT,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { formatInr, formatSignedInr } from "@/shared/utils/currency";
import { SupplierLedgerPlant, SupplierLedgerRow } from "../supplierLedger.schema";
import {
  SUPPLIER_LEDGER_TX_META,
  computeSupplierLedgerRowsAndSummary,
  exportSupplierLedgerExcel,
  exportSupplierLedgerPdf,
} from "../supplierLedger.service";
import { useSupplierLedger } from "../useSupplierLedger";
import { formatLedgerDate } from "../ybcStatement.service";
import { SupplierEntrySide, SupplierLedgerEntryModal } from "./SupplierLedgerEntryModal";

interface PurchaseLedgerWorkspaceProps {
  selectedBranch: string;
  isActive?: boolean;
  embedded?: boolean;
}

export function supplierEntryHasChassis(r: SupplierLedgerRow): boolean {
  return Boolean(
    (r.chassisItems && r.chassisItems.length > 0) ||
      (r.txType === "VEHICLE_PURCHASE" && r.chassisNumber)
  );
}

export const PurchaseLedgerWorkspace: React.FC<PurchaseLedgerWorkspaceProps> = ({
  selectedBranch,
  isActive = true,
  embedded = false,
}) => {
  const {
    entries,
    isLoading,
    isSyncing,
    isSubmitting,
    dbError,
    syncPastVouchers,
    postManualEntry,
  } = useSupplierLedger(selectedBranch, isActive);

  const [plantFilter, setPlantFilter] = useState<"ALL" | SupplierLedgerPlant>("ALL");
  const [txFilter, setTxFilter] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(null);
  const [modalSide, setModalSide] = useState<SupplierEntrySide | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filteredEntries = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return entries.filter((e) => {
      if (plantFilter !== "ALL" && e.plantLocation !== plantFilter) return false;
      if (txFilter !== "ALL" && e.txType !== txFilter) return false;
      if (!q) return true;
      const matchesHeader =
        e.description.toLowerCase().includes(q) ||
        (e.chassisNumber || "").toLowerCase().includes(q) ||
        (e.modelCode || "").toLowerCase().includes(q) ||
        (e.voucherNo || "").toLowerCase().includes(q) ||
        (e.referenceNo || "").toLowerCase().includes(q) ||
        (e.supplierInvoiceNo || "").toLowerCase().includes(q);
      if (matchesHeader) return true;
      return Boolean(
        e.chassisItems?.some(
          (c) =>
            c.chassisNumber.toLowerCase().includes(q) ||
            c.engineNumber.toLowerCase().includes(q) ||
            c.modelCode.toLowerCase().includes(q) ||
            c.modelName.toLowerCase().includes(q)
        )
      );
    });
  }, [entries, plantFilter, txFilter, searchTerm]);

  const { rows, summary } = useMemo(
    () => computeSupplierLedgerRowsAndSummary(filteredEntries),
    [filteredEntries]
  );

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleExpand = (entryId: string) => {
    setExpandedEntryId((prev) => (prev === entryId ? null : entryId));
  };

  return (
    <div className="relative space-y-4">
      <div
        className={`bg-white px-4 py-3.5 sm:px-5 sm:py-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3 ${
          embedded ? "border-blue-200/80" : ""
        }`}
      >
        <div>
          <h3 className={embedded ? "text-base sm:text-lg font-bold text-slate-900" : "text-lg sm:text-xl font-bold text-slate-900"}>
            India Yamaha Motors (OEM) — Purchase Ledger
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            One summary entry per Purchase Voucher — click any voucher row to load all chassis numbers.
            Credit (Blue) = billed by Yamaha; Debit (Orange-Yellow) = paid / credit note.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void syncPastVouchers()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            <span>{isSyncing ? "Syncing..." : "Sync Past Vouchers"}</span>
          </button>
          <ExportDropdown
            disabled={rows.length === 0}
            excelLabel="OEM Ledger Excel (.xlsx)"
            pdfLabel="OEM Ledger PDF (.pdf)"
            onExportExcel={() => {
              exportSupplierLedgerExcel(rows, summary);
              toast.success("Downloaded OEM Purchase Ledger Excel (.xlsx)");
            }}
            onExportPdf={() =>
              void exportSupplierLedgerPdf(rows, summary).then(() =>
                toast.success("Downloaded OEM Purchase Ledger PDF")
              )
            }
          />
          <button
            type="button"
            onClick={() => setModalSide("DEBIT")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Debit Entry</span>
          </button>
          <button
            type="button"
            onClick={() => setModalSide("CREDIT")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs sm:text-sm font-semibold cursor-pointer shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Credit Entry</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-blue-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-blue-700">Total Purchased (Credit)</span>
            <TrendingDown className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-800 mt-1 tabular-nums">
            ₹{formatInr(summary.totalPurchased)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-amber-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700">Total Paid (Debit)</span>
            <TrendingUp className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-600 mt-1 tabular-nums">
            ₹{formatInr(summary.totalPaid)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Net Payable Balance</span>
            <IndianRupee className="w-4 h-4 text-slate-500" />
          </div>
          <div
            className={`text-xl font-bold mt-1 tabular-nums ${
              summary.netBalance < 0
                ? "text-red-600"
                : summary.netBalance > 0
                ? "text-emerald-700"
                : "text-slate-900"
            }`}
          >
            {formatSignedInr(summary.netBalance)}
          </div>
          <div className="text-[11px] text-slate-400">
            {summary.netBalance < 0
              ? "We owe India Yamaha Motors"
              : summary.netBalance > 0
              ? "Advance with Yamaha"
              : "Settled"}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Vouchers / Vehicles</span>
            <Bike className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {summary.voucherCount}
            <span className="text-sm font-medium text-slate-400"> / {summary.vehicleCount} u</span>
          </div>
          <div className="text-[11px] text-slate-400">Click any voucher to expand chassis</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className={FILTER_TAB_GROUP}>
              {(["ALL", "Surajpur", "Chennai", "Tiruvannamalai"] as const).map((plant) => (
                <button
                  key={plant}
                  type="button"
                  onClick={() => {
                    setPlantFilter(plant);
                    setCurrentPage(1);
                  }}
                  className={`${FILTER_TAB_BUTTON.base} ${
                    plantFilter === plant ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
                  }`}
                >
                  {plant === "ALL" ? "All Plants" : plant}
                </button>
              ))}
            </div>
            <div className="w-56">
              <CustomDropdown
                value={txFilter}
                onChange={(v) => {
                  setTxFilter(v);
                  setCurrentPage(1);
                }}
                options={[
                  { value: "ALL", label: "All Entry Types" },
                  ...Object.entries(SUPPLIER_LEDGER_TX_META).map(([k, v]) => ({
                    value: k,
                    label: v.label,
                  })),
                ]}
              />
            </div>
          </div>

          <div className={SEARCH_BAR_WRAPPER}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search voucher, invoice, model, chassis..."
              className={SEARCH_BAR_INPUT}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[12.5px] border-separate border-spacing-0 min-w-[920px]">
            <thead className="bg-slate-100 text-[11px] font-bold text-slate-700 border-b border-slate-300">
              <tr>
                <th className="py-2.5 px-2 w-9 border-b border-slate-200" />
                <th className="py-2.5 px-3 whitespace-nowrap border-b border-slate-200">DATE</th>
                <th className="py-2.5 px-3 border-b border-slate-200">PARTICULAR</th>
                <th className="py-2.5 px-3 text-center whitespace-nowrap border-b border-slate-200">UNITS</th>
                <th className="py-2.5 px-3 whitespace-nowrap border-b border-slate-200">VOUCHER / INV</th>
                <th className="py-2.5 px-3 whitespace-nowrap border-b border-slate-200">PLANT</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap border-b border-slate-200 bg-amber-50 text-amber-800">DEBIT</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap border-b border-slate-200 bg-blue-50 text-blue-800">CREDIT</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap border-b border-slate-200">BALANCE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    No OEM purchase ledger entries found yet. Inward vehicles or click{" "}
                    <strong>Sync Past Vouchers</strong>.
                  </td>
                </tr>
              ) : (
                pagedRows.map((r) => {
                  const expandable = supplierEntryHasChassis(r);
                  const isExpanded = expandedEntryId === r.entryId;
                  const unitCount = r.chassisItems?.length || r.quantity || 0;
                  return (
                    <React.Fragment key={r.entryId}>
                      <tr
                        onClick={expandable ? () => toggleExpand(r.entryId) : undefined}
                        className={`transition-colors ${
                          expandable ? "cursor-pointer hover:bg-blue-50/50" : "hover:bg-slate-50/60"
                        } ${isExpanded ? "bg-blue-50/60" : ""}`}
                      >
                        <td className="py-2.5 px-2 text-center text-slate-500">
                          {expandable ? (
                            isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-blue-600 inline-block" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 inline-block" />
                            )
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 tabular-nums whitespace-nowrap">
                          {formatLedgerDate(r.entryDate)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-900">
                          <div className="font-semibold flex flex-wrap items-center gap-2">
                            <span className={expandable ? "text-blue-900 underline decoration-blue-300 underline-offset-2" : ""}>
                              {r.description}
                            </span>
                            {r.subDealerName && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {r.subDealerName}
                                {r.subDealerCode ? ` (${r.subDealerCode})` : ""}
                              </span>
                            )}
                            {expandable && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">
                                {isExpanded ? "Hide chassis" : "Click to view chassis"}
                              </span>
                            )}
                          </div>
                          {r.gstAmount ? (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Gross ₹{formatInr(r.grossAmount || 0)} + GST ₹{formatInr(r.gstAmount)}
                              {r.cessAmount ? ` + CESS ₹${formatInr(r.cessAmount)}` : ""}
                            </div>
                          ) : r.remarks ? (
                            <div className="text-[11px] text-slate-500 mt-0.5">{r.remarks}</div>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-900 tabular-nums whitespace-nowrap">
                          {unitCount > 0 ? unitCount : "—"}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-mono text-[11.5px] font-semibold text-blue-700">
                            {r.voucherNo}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {r.referenceNo || r.supplierInvoiceNo || "—"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {r.plantLocation}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-amber-600 font-semibold whitespace-nowrap bg-amber-50/30">
                          {r.debit ? `₹${formatInr(r.debit)}` : ""}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-blue-700 font-semibold whitespace-nowrap bg-blue-50/30">
                          {r.credit ? `₹${formatInr(r.credit)}` : ""}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right tabular-nums font-bold whitespace-nowrap ${
                            r.balance < 0
                              ? "text-red-600"
                              : r.balance > 0
                              ? "text-emerald-700"
                              : "text-slate-700"
                          }`}
                        >
                          {formatSignedInr(r.balance)}
                        </td>
                      </tr>

                      {isExpanded && expandable && (
                        <tr className="bg-slate-50/90">
                          <td colSpan={9} className="p-3 sm:p-4 border-b border-blue-200/70">
                            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
                              <div className="px-3 py-2 bg-blue-50/70 border-b border-blue-100 flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-blue-900">
                                  Chassis Breakdown — {r.voucherNo} ({unitCount}{" "}
                                  {unitCount === 1 ? "Vehicle" : "Vehicles"})
                                </span>
                                <span className="text-slate-600 font-medium">
                                  Inv: {r.supplierInvoiceNo || r.referenceNo || "—"}
                                </span>
                              </div>
                              <table className="w-full text-left text-[11.5px] min-w-[780px]">
                                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                  <tr>
                                    <th className="py-2 px-2.5 w-10 text-center">#</th>
                                    <th className="py-2 px-2.5">Model</th>
                                    <th className="py-2 px-2.5">Code</th>
                                    <th className="py-2 px-2.5">Color</th>
                                    <th className="py-2 px-2.5">Chassis No.</th>
                                    <th className="py-2 px-2.5">Engine No.</th>
                                    <th className="py-2 px-2.5 text-right">Gross</th>
                                    <th className="py-2 px-2.5 text-right">GST (18%)</th>
                                    <th className="py-2 px-2.5 text-right">Net</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {r.chassisItems && r.chassisItems.length > 0 ? (
                                    r.chassisItems.map((c, idx) => (
                                      <tr key={`${c.chassisNumber}-${idx}`} className="hover:bg-blue-50/30">
                                        <td className="py-1.5 px-2.5 text-center text-slate-400 tabular-nums">
                                          {idx + 1}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                          {c.modelName}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono text-blue-700 font-semibold">
                                          {c.modelCode}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-slate-600">
                                          {c.colorName || c.colorCode || "—"}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">
                                          {c.chassisNumber}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-mono text-slate-600">
                                          {c.engineNumber || "—"}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right tabular-nums text-slate-700">
                                          ₹{formatInr(c.grossAmount)}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right tabular-nums text-amber-700">
                                          ₹{formatInr(c.gstAmount)}
                                        </td>
                                        <td className="py-1.5 px-2.5 text-right tabular-nums font-bold text-emerald-700">
                                          ₹{formatInr(c.netAmount)}
                                        </td>
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td className="py-1.5 px-2.5 text-center text-slate-400">1</td>
                                      <td className="py-1.5 px-2.5 font-semibold text-slate-900">
                                        {r.modelName || "—"}
                                      </td>
                                      <td className="py-1.5 px-2.5 font-mono text-blue-700 font-semibold">
                                        {r.modelCode || "—"}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-slate-600">—</td>
                                      <td className="py-1.5 px-2.5 font-mono font-bold text-slate-900">
                                        {r.chassisNumber || "—"}
                                      </td>
                                      <td className="py-1.5 px-2.5 font-mono text-slate-600">
                                        {r.engineNumber || "—"}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                                        ₹{formatInr(r.grossAmount || 0)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums text-amber-700">
                                        ₹{formatInr(r.gstAmount || 0)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums font-bold text-emerald-700">
                                        ₹{formatInr(r.netAmount || r.credit)}
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
            <tfoot className="bg-slate-100 font-bold">
              <tr>
                <td className="py-2.5 px-2 border-t border-slate-300" />
                <td className="py-2.5 px-3 border-t border-slate-300" />
                <td className="py-2.5 px-3 border-t border-slate-300 text-slate-900">TOTAL</td>
                <td className="py-2.5 px-3 border-t border-slate-300 text-center tabular-nums text-slate-900">
                  {summary.vehicleCount}
                </td>
                <td className="py-2.5 px-3 border-t border-slate-300" colSpan={2} />
                <td className="py-2.5 px-3 border-t border-slate-300 bg-amber-50/80 text-right tabular-nums text-amber-700">
                  ₹{formatInr(summary.totalPaid)}
                </td>
                <td className="py-2.5 px-3 border-t border-slate-300 bg-blue-50/80 text-right tabular-nums text-blue-700">
                  ₹{formatInr(summary.totalPurchased)}
                </td>
                <td
                  className={`py-2.5 px-3 border-t border-slate-300 text-right tabular-nums ${
                    summary.netBalance < 0
                      ? "text-red-600"
                      : summary.netBalance > 0
                      ? "text-emerald-700"
                      : "text-slate-900"
                  }`}
                >
                  {formatSignedInr(summary.netBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          pageSizeOptions={[10, 15, 25, 50]}
          totalItems={rows.length}
          itemLabel="entries"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>

      {modalSide && (
        <SupplierLedgerEntryModal
          key={`oem-${modalSide}`}
          isOpen={Boolean(modalSide)}
          defaultSide={modalSide}
          isSubmitting={isSubmitting}
          onClose={() => setModalSide(null)}
          onSubmit={postManualEntry}
        />
      )}

      {isLoading && (
        <div className="absolute inset-0 z-50 bg-white/40">
          <CircleSegmentLoader fillContainer label="Loading OEM ledger..." />
        </div>
      )}
    </div>
  );
};
