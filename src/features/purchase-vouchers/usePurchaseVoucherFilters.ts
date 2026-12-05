"use client";

import { useMemo, useState } from "react";
import {
  formatDisplayDate,
  getLocalTodayIso,
  shiftIsoDays,
} from "@/components/ui/CustomDatePicker";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { VoucherDateFilter } from "./components/PurchaseVoucherFilterBar";
import { SprintVoucherRecord } from "./purchaseVouchers.schema";
import { VoucherModeFilter } from "./usePurchaseVouchers";

export type VoucherSearchField = "INVOICE_NO" | "LOCATION" | "UNIT";

export function usePurchaseVoucherFilters(records: SprintVoucherRecord[]) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFields, setSearchFields] = useState<VoucherSearchField[]>([]);
  const [modeFilter, setModeFilter] = useState<VoucherModeFilter>("ALL");
  const [modelFilter, setModelFilter] = useState<string>("ALL");
  const [plantFilter, setPlantFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<VoucherDateFilter>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      r.items.forEach((it) => {
        if (it.modelName) set.add(it.modelName.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const plantOptions = useMemo(() => {
    const set = new Set<string>(["Surajpur", "Chennai"]);
    records.forEach((r) => {
      if (r.plantLocation) set.add(r.plantLocation);
    });
    return Array.from(set);
  }, [records]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayIso = getLocalTodayIso();
    const weekAgoIso = shiftIsoDays(todayIso, -7);
    const monthAgoIso = shiftIsoDays(todayIso, -30);

    return records.filter((r) => {
      if (modeFilter !== "ALL" && r.entryMode !== modeFilter) return false;
      if (
        modelFilter !== "ALL" &&
        !r.items.some(
          (it) =>
            it.modelName?.trim().toLowerCase() === modelFilter.toLowerCase() ||
            it.modelCode?.trim().toLowerCase() === modelFilter.toLowerCase()
        )
      ) {
        return false;
      }
      if (
        plantFilter !== "ALL" &&
        !(r.plantLocation || "").toLowerCase().includes(plantFilter.toLowerCase())
      ) {
        return false;
      }

      if (dateFilter !== "ALL") {
        const recIso = normalizeToIsoDate(r.invoiceDate || r.createdAt, false);
        if (!recIso) return false;
        if (dateFilter === "TODAY" && recIso !== todayIso) return false;
        if (dateFilter === "WEEK" && (recIso < weekAgoIso || recIso > todayIso)) {
          return false;
        }
        if (dateFilter === "MONTH" && (recIso < monthAgoIso || recIso > todayIso)) {
          return false;
        }
        if (dateFilter === "CUSTOM") {
          if (dateFrom && recIso < dateFrom) return false;
          if (dateTo && recIso > dateTo) return false;
        }
      }

      if (!q) return true;
      const modeLabel =
        r.entryMode === "BULK_DISPATCH" ? "Auto-Bulk Dispatch" : "Single Entry";
      const displayDate = formatDisplayDate(r.invoiceDate);

      if (searchFields.length > 0) {
        const selectedFields: (string | number | undefined | null)[] = [];
        if (searchFields.includes("INVOICE_NO")) {
          selectedFields.push(r.supplierInvoiceNo);
        }
        if (searchFields.includes("LOCATION")) {
          selectedFields.push(r.plantLocation, r.branchName);
        }
        if (searchFields.includes("UNIT")) {
          selectedFields.push(
            r.totalQuantity,
            `${r.totalQuantity} unit`,
            `${r.totalQuantity} units`
          );
        }
        return matchesFlexibleQuery(q, ...selectedFields);
      }

      const itemFields = r.items.flatMap((it) => [
        it.modelName,
        it.modelCode,
        it.specCode,
        it.colorName,
        ...it.chassisList.flatMap((c) => [
          c.chassisNumber,
          c.engineNumber,
          c.keyNumber,
          c.batteryNumber,
        ]),
      ]);

      return matchesFlexibleQuery(
        q,
        r.voucherNumber,
        r.supplierInvoiceNo,
        r.supplierName,
        "India Yamaha",
        r.branchName,
        r.plantLocation,
        r.invoiceDate,
        displayDate,
        r.entryMode,
        modeLabel,
        r.totalQuantity,
        `${r.totalQuantity} units`,
        r.grandTotal,
        formatInr(r.grandTotal),
        r.status,
        ...itemFields
      );
    });
  }, [
    records,
    searchQuery,
    searchFields,
    modeFilter,
    modelFilter,
    plantFilter,
    dateFilter,
    dateFrom,
    dateTo,
  ]);

  const stats = useMemo(() => {
    const bulk = records.filter((r) => r.entryMode === "BULK_DISPATCH");
    const single = records.filter((r) => r.entryMode === "SINGLE_ENTRY");
    const bulkUnits = bulk.reduce((s, r) => s + (r.totalQuantity || 0), 0);
    const singleUnits = single.reduce((s, r) => s + (r.totalQuantity || 0), 0);
    const totalSubtotal = roundInr(records.reduce((s, r) => s + (r.subtotal || 0), 0));
    const totalGst = roundInr(records.reduce((s, r) => s + (r.taxAmount || 0), 0));
    const totalCess = roundInr(records.reduce((s, r) => s + (r.cessAmount || 0), 0));
    const totalNet = roundInr(records.reduce((s, r) => s + (r.grandTotal || 0), 0));

    return {
      totalCount: records.length,
      bulkCount: bulk.length,
      singleCount: single.length,
      bulkUnits,
      singleUnits,
      totalUnits: bulkUnits + singleUnits,
      totalSubtotal,
      totalGst,
      totalCess,
      totalTax: roundInr(totalGst + totalCess),
      totalNet,
    };
  }, [records]);

  const isFiltered =
    modeFilter !== "ALL" ||
    modelFilter !== "ALL" ||
    plantFilter !== "ALL" ||
    dateFilter !== "ALL" ||
    searchFields.length > 0 ||
    searchQuery.trim() !== "";

  const resetFilters = () => {
    setSearchQuery("");
    setSearchFields([]);
    setModeFilter("ALL");
    setModelFilter("ALL");
    setPlantFilter("ALL");
    setDateFilter("ALL");
    setDateFrom("");
    setDateTo("");
  };

  return {
    searchQuery,
    setSearchQuery,
    searchFields,
    setSearchFields,
    modeFilter,
    setModeFilter,
    modelFilter,
    setModelFilter,
    plantFilter,
    setPlantFilter,
    dateFilter,
    setDateFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    modelOptions,
    plantOptions,
    filtered,
    stats,
    isFiltered,
    resetFilters,
  };
}
