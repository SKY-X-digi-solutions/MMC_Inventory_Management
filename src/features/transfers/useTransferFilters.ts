"use client";

import { useMemo, useState } from "react";
import { formatDisplayDate } from "@/components/ui/CustomDatePicker";
import { formatInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { PricingModelRecord } from "@/features/pricing-models";
import { SprintTransferRecord } from "./transfers.schema";

export type TransferSearchField = "DATE" | "ENGINE_NO" | "CHASSIS_NO" | "MODEL_CODE";

function stripYamahaPrefix(name: string): string {
  return name.replace(/^YAMAHA(?:\s*[-–—]\s*|\s+)/i, "").trim() || name;
}

function inferSeriesFromName(modelName: string): string | undefined {
  const upper = modelName.toUpperCase();
  if (upper.includes("AEROX")) return "SPORTS - SCOOTER";
  if (upper.includes("RAY") || upper.includes("FASCINO")) return "SCOOTER";
  if (upper.includes("MT-15") || upper.includes("MT15")) return "SPORTS - 155 CC";
  if (upper.includes("R15")) return "RACING - 150CC";
  if (upper.includes("FZ-X") || upper.includes("FZX")) return "RETRO -155";
  if (upper.includes("FZ")) return "FZ SERIES";
  if (upper.includes("ELECTRIC") || upper.includes("NEOS")) return "ELECTRIC SCOOTER";
  return undefined;
}

function resolveTransferItemSeries(
  item: { modelId?: string; modelCode?: string; modelName?: string },
  seriesByModel: Map<string, string>
): string | undefined {
  const idKey = (item.modelId || "").toLowerCase().trim();
  const codeKey = (item.modelCode || "").toLowerCase().trim();
  const nameKey = (item.modelName || "").toLowerCase().trim();
  const shortKey = stripYamahaPrefix(item.modelName || "").toLowerCase();

  return (
    (idKey ? seriesByModel.get(idKey) : undefined) ||
    (codeKey ? seriesByModel.get(codeKey) : undefined) ||
    (nameKey ? seriesByModel.get(nameKey) : undefined) ||
    (shortKey ? seriesByModel.get(shortKey) : undefined) ||
    inferSeriesFromName(item.modelName || "")
  );
}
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

export function useTransferFilters(
  records: SprintTransferRecord[],
  pricingModels: PricingModelRecord[]
) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFields, setSearchFields] = useState<TransferSearchField[]>([]);
  const [selectedModels, setSelectedModels] = useState<string[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<string[]>([]);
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

  const modelOptions = useMemo(() => {
    const models = new Map<string, string>();
    records.forEach((transfer) => {
      transfer.items.forEach((item) => {
        const key = (item.modelCode || item.modelName).trim();
        if (key) {
          const shortName = item.modelName ? stripYamahaPrefix(item.modelName) : key;
          models.set(key, item.modelCode ? `${shortName} (${item.modelCode})` : shortName);
        }
      });
    });
    return Array.from(models, ([value, label]) => ({ value, label })).sort((a, b) =>
      a.label.localeCompare(b.label)
    );
  }, [records]);

  const seriesByModel = useMemo(() => {
    const series = new Map<string, string>();
    pricingModels.forEach((model) => {
      series.set(model.modelId.toLowerCase().trim(), model.category);
      series.set(model.modelCode.toLowerCase().trim(), model.category);
      series.set(model.modelName.toLowerCase().trim(), model.category);
      series.set(stripYamahaPrefix(model.modelName).toLowerCase(), model.category);
    });
    return series;
  }, [pricingModels]);

  const seriesOptions = useMemo(() => {
    const series = new Set<string>();
    records.forEach((transfer) => {
      transfer.items.forEach((item) => {
        const category = resolveTransferItemSeries(item, seriesByModel);
        if (category) series.add(category);
      });
    });
    if (series.size === 0) {
      pricingModels.forEach((m) => {
        if (m.category) series.add(m.category);
      });
    }
    return Array.from(series)
      .sort((a, b) => a.localeCompare(b))
      .map((value) => ({ value, label: value }));
  }, [records, pricingModels, seriesByModel]);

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
      if (
        selectedModels.length > 0 &&
        !t.items.some((item) =>
          selectedModels.includes((item.modelCode || item.modelName).trim())
        )
      ) {
        return false;
      }
      if (
        selectedSeries.length > 0 &&
        !t.items.some((item) => {
          const category = resolveTransferItemSeries(item, seriesByModel);
          return category !== undefined && selectedSeries.includes(category);
        })
      ) {
        return false;
      }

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
    selectedModels,
    selectedSeries,
    seriesByModel,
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
    selectedModels.length > 0 ||
    selectedSeries.length > 0 ||
    destinationFilter !== "ALL" ||
    dateFilter !== "ALL" ||
    searchFields.length > 0 ||
    searchQuery.trim() !== "";

  const resetFilters = () => {
    setSearchQuery("");
    setSearchFields([]);
    setSelectedModels([]);
    setSelectedSeries([]);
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
    modelOptions,
    selectedModels,
    setSelectedModels,
    seriesOptions,
    selectedSeries,
    setSelectedSeries,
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
