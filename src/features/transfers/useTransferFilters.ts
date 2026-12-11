"use client";

import { useMemo, useState } from "react";
import { formatDisplayDate } from "@/components/ui/CustomDatePicker";
import { formatInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { SprintTransferRecord } from "./transfers.schema";

export type TransferSearchField = "DATE" | "ENGINE_NO" | "CHASSIS_NO" | "MODEL_CODE";
export type TransferTypeFilter = "ALL" | "BRANCH_LOCAL" | "DEALER" | "REMOTE";
export type TransferDateFilter = "ALL" | "CUSTOM";
export type TransferStatusFilter = "ALL" | "IN_TRANSIT" | "COMPLETED";

function getTransferDestinationLabel(t: SprintTransferRecord): string {
  return t.transferType === "BRANCH_TO_BRANCH"
    ? t.toBranchName || "Branch"
    : t.toSubDealerName || "Dealer";
}

export function getTransferTypeLabel(t: SprintTransferRecord): string {
  if (t.isRemoteTarget) return "TVM Branch";
  if (t.transferType === "BRANCH_TO_BRANCH") return "Branch to Branch";
  return "YBC Sub-Dealer";
}

export function useTransferFilters(records: SprintTransferRecord[]) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFields, setSearchFields] = useState<TransferSearchField[]>([]);
  const [typeFilter, setTypeFilter] = useState<TransferTypeFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<TransferStatusFilter>("ALL");
  const [destinationFilter, setDestinationFilter] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<TransferDateFilter>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const destinationOptions = useMemo(() => {
    const names = new Set<string>();
    records.forEach((r) => {
      const dest = getTransferDestinationLabel(r).trim();
      if (dest) names.add(dest);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [records]);

  const counts = useMemo(
    () => ({
      total: records.length,
      branchLocal: records.filter(
        (t) => t.transferType === "BRANCH_TO_BRANCH" && !t.isRemoteTarget
      ).length,
      dealer: records.filter(
        (t) => t.transferType === "SUB_DEALER" || t.transferType === "OTHER_DEALER"
      ).length,
      remote: records.filter((t) => t.isRemoteTarget).length,
    }),
    [records]
  );

  const filteredTransfers = useMemo(() => {
    const q = searchQuery.trim();

    return records.filter((t) => {
      if (typeFilter === "BRANCH_LOCAL" && (t.transferType !== "BRANCH_TO_BRANCH" || t.isRemoteTarget)) {
        return false;
      }
      if (
        typeFilter === "DEALER" &&
        t.transferType !== "SUB_DEALER" &&
        t.transferType !== "OTHER_DEALER"
      ) {
        return false;
      }
      if (typeFilter === "REMOTE" && !t.isRemoteTarget) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;

      const destLabel = getTransferDestinationLabel(t);
      if (
        destinationFilter !== "ALL" &&
        destLabel.toLowerCase() !== destinationFilter.toLowerCase()
      ) {
        return false;
      }

      if (dateFilter !== "ALL") {
        const recIso = normalizeToIsoDate(t.dispatchDate || t.createdAt, false);
        if (!recIso) return false;
        if (dateFrom && recIso < dateFrom) return false;
        if (dateTo && recIso > dateTo) return false;
      }

      if (!q) return true;

      if (searchFields.length > 0) {
        const selectedFields: (string | number | undefined | null)[] = [];
        if (searchFields.includes("DATE")) {
          selectedFields.push(
            t.dispatchDate,
            formatDisplayDate(t.dispatchDate),
            normalizeToIsoDate(t.dispatchDate || t.createdAt, false)
          );
        }
        if (searchFields.includes("ENGINE_NO")) {
          selectedFields.push(...t.items.map((it) => it.engineNumber));
        }
        if (searchFields.includes("CHASSIS_NO")) {
          selectedFields.push(...t.items.map((it) => it.chassisNumber));
        }
        if (searchFields.includes("MODEL_CODE")) {
          selectedFields.push(...t.items.flatMap((it) => [it.modelCode, it.modelName]));
        }
        return matchesFlexibleQuery(q, ...selectedFields);
      }

      return matchesFlexibleQuery(
        q,
        t.challanNumber,
        getTransferTypeLabel(t),
        t.fromBranchName,
        destLabel,
        t.toBranchCode,
        t.toSubDealerCode,
        t.transporterName,
        t.vehicleRegNo,
        t.status,
        t.totalQuantity,
        `${t.totalQuantity} units`,
        formatInr(t.wholesaleTotalAmount),
        t.wholesaleTotalAmount,
        ...t.items.flatMap((it) => [
          it.chassisNumber,
          it.engineNumber,
          it.modelName,
          it.modelCode,
          it.colorName,
        ])
      );
    });
  }, [
    records,
    typeFilter,
    statusFilter,
    destinationFilter,
    dateFilter,
    dateFrom,
    dateTo,
    searchQuery,
    searchFields,
  ]);

  const isFiltered =
    typeFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    destinationFilter !== "ALL" ||
    dateFilter !== "ALL" ||
    searchFields.length > 0 ||
    searchQuery.trim() !== "";

  const resetFilters = () => {
    setSearchQuery("");
    setSearchFields([]);
    setTypeFilter("ALL");
    setStatusFilter("ALL");
    setDestinationFilter("ALL");
    setDateFilter("ALL");
    setDateFrom("");
    setDateTo("");
  };

  return {
    filteredTransfers,
    destinationOptions,
    counts,
    searchQuery,
    setSearchQuery,
    searchFields,
    setSearchFields,
    typeFilter,
    setTypeFilter,
    statusFilter,
    setStatusFilter,
    destinationFilter,
    setDestinationFilter,
    dateFilter,
    setDateFilter,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    isFiltered,
    resetFilters,
  };
}
