"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bike,
  CheckCircle2,
  Clock3,
  Edit3,
  IndianRupee,
  Layers,
  Link2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CheckboxDropdown } from "@/components/ui/CheckboxDropdown";
import { useBranchStock } from "@/features/branch-stock";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr } from "@/shared/utils/currency";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import { ModelCategory, PricingModelRecord } from "../pricingModels.schema";
import {
  buildPricingModelRecord,
  exportPricingCatalogExcel,
  safePricingModelId,
} from "../pricingModels.service";
import {
  exportOfficialTamilNaduPriceListPdf,
  parseYamahaPriceListPdf,
} from "../pricingPriceList.service";
import { PricingModelsRepo } from "../pricingModels.repo";
import { usePricingModels } from "../usePricingModels";
import { BulkPricingApplyModal, BulkPricingMode } from "./BulkPricingApplyModal";
import { PricingModelEditorModal } from "./PricingModelEditorModal";

const CATEGORY_OPTIONS: ModelCategory[] = [
  "SCOOTER",
  "FZ SERIES",
  "RETRO -155",
  "SPORTS - 155 CC",
  "RACING - 150CC",
  "SPORTS - SCOOTER",
  "ELECTRIC SCOOTER",
  "RACING - 200 CC",
];

type PricingKpiFilter =
  | "ALL"
  | "PRICED"
  | "PENDING"
  | "ON_ROAD_SORT"
  | "YBC_LINKED"
  | "MARGIN_SORT";

type PricingSearchField =
  | "MODEL_CODE"
  | "SPEC_CODE"
  | "CATEGORY"
  | "UNITS"
  | "RTO_TAX"
  | "INSURANCE"
  | "ACCESSORIES"
  | "MARGIN";

const PRICING_FIELD_OPTIONS: { value: PricingSearchField; label: string }[] = [
  { value: "MODEL_CODE", label: "Model Code" },
  { value: "SPEC_CODE", label: "Spec Code" },
  { value: "CATEGORY", label: "Category" },
  { value: "UNITS", label: "Units" },
  { value: "RTO_TAX", label: "RTO Tax" },
  { value: "INSURANCE", label: "Insurance" },
  { value: "ACCESSORIES", label: "Accessories" },
  { value: "MARGIN", label: "Margin" },
];

const CATEGORY_FILTER_OPTIONS = CATEGORY_OPTIONS.map((cat) => ({
  value: cat,
  label: cat,
}));

function buildPricingSearchPlaceholder(fields: PricingSearchField[]): string {
  if (fields.length === 0) {
    return "Search model, code, spec, price (use commas for multiple: FZ-X, MT-15)...";
  }
  const labels = fields.map(
    (f) => PRICING_FIELD_OPTIONS.find((opt) => opt.value === f)?.label || f
  );
  return `Search by ${labels.join(", ")} (commas for multiple)...`;
}

export const PricingOnRoadWorkspace: React.FC = () => {
  const {
    models,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    saveModel,
    archiveModel,
  } = usePricingModels(true);

  const { vehicles } = useBranchStock("ALL", true);

  const [searchTerm, setSearchTerm] = useState("");
  const [searchFields, setSearchFields] = useState<PricingSearchField[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<ModelCategory[]>([]);
  const [kpiFilter, setKpiFilter] = useState<PricingKpiFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [editingModel, setEditingModel] = useState<PricingModelRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkMode, setBulkMode] = useState<BulkPricingMode | null>(null);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [isPdfImporting, setIsPdfImporting] = useState(false);
  const pdfInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleImportPdfPriceList = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsPdfImporting(true);
    try {
      const buf = await file.arrayBuffer();
      const { updatedModels, matchedCount, effectiveFrom } = await parseYamahaPriceListPdf(
        buf,
        mergedModels,
        "Admin"
      );
      if (matchedCount === 0) {
        toast.error("No existing inwarded models matched the uploaded Yamaha PDF.");
        return;
      }
      await PricingModelsRepo.upsertMany(updatedModels);
      toast.success(
        `Matched & updated ${matchedCount} existing model(s) from PDF (w.e.f. ${effectiveFrom}).`
      );
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to parse Yamaha Price List PDF.");
    } finally {
      setIsPdfImporting(false);
      e.target.value = "";
    }
  };

  // Merge saved pricingModels with any newly inwarded models from vehicles
  const mergedModels = useMemo(() => {
    const byKey = new Map<string, PricingModelRecord>();
    models.forEach((m) => {
      byKey.set(`${m.modelCode.toUpperCase()}_${m.specCode.toUpperCase()}`, m);
    });

    const pending: PricingModelRecord[] = [];
    const seenPending = new Set<string>();
    vehicles.forEach((v) => {
      const code = (v.modelCode || v.modelName || "MOD").toUpperCase().trim();
      const spec = (v.specCode || "STD").toUpperCase().trim();
      const key = `${code}_${spec}`;
      if (byKey.has(key) || seenPending.has(key)) return;
      seenPending.add(key);
      pending.push(
        buildPricingModelRecord(
          {
            modelId: safePricingModelId(key),
            modelCode: code,
            specCode: spec,
            modelName: v.modelName || code,
            variantName: v.specCode || "Inwarded Stock",
            category: "FZ SERIES",
            hsnCode: "8711",
            colors: [
              {
                colorId: v.colorCode || "STD",
                colorCode: v.colorCode || "STD",
                colorName: v.colorName || "Standard",
                hexCode: "#1F2937",
              },
            ],
            oemPurchaseCost: Number((v as unknown as Record<string, unknown>).basicRate ?? (v as unknown as Record<string, unknown>).purchaseCost ?? 0) || 0,
            exShowroomBase: 0,
            gstRate: 18,
            rtoRoadTax: 0,
            insurance1Plus5: 0,
            mandatoryAccessories: 0,
            subDealerWholesaleRate: 0,
          },
          "Inward Sync"
        )
      );
    });

    return [...pending, ...models];
  }, [models, vehicles]);

  const savedModelIds = useMemo(
    () => new Set(models.map((m) => m.modelId)),
    [models]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim();
    const clauses = q
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);

    const list = mergedModels.filter((m) => {
      const isSavedModel = savedModelIds.has(m.modelId);
      if (kpiFilter === "PRICED" && !isSavedModel) return false;
      if (kpiFilter === "PENDING" && isSavedModel) return false;
      if (kpiFilter === "ON_ROAD_SORT" && (!isSavedModel || m.totalOnRoadPrice <= 0)) {
        return false;
      }
      if (
        (kpiFilter === "YBC_LINKED" || kpiFilter === "MARGIN_SORT") &&
        (!isSavedModel || m.subDealerWholesaleRate <= 0)
      ) {
        return false;
      }
      if (
        selectedCategories.length > 0 &&
        !selectedCategories.includes(m.category)
      ) {
        return false;
      }
      if (clauses.length === 0) return true;

      if (searchFields.length > 0) {
        const selectedFields: (string | number | undefined | null)[] = [];
        if (searchFields.includes("MODEL_CODE")) selectedFields.push(m.modelCode);
        if (searchFields.includes("SPEC_CODE")) selectedFields.push(m.specCode);
        if (searchFields.includes("CATEGORY")) selectedFields.push(m.category);
        if (searchFields.includes("RTO_TAX")) {
          selectedFields.push(m.rtoRoadTax, formatInr(m.rtoRoadTax));
        }
        if (searchFields.includes("INSURANCE")) {
          selectedFields.push(m.insurance1Plus5, formatInr(m.insurance1Plus5));
        }
        if (searchFields.includes("ACCESSORIES")) {
          selectedFields.push(
            m.mandatoryAccessories,
            formatInr(m.mandatoryAccessories)
          );
        }
        if (searchFields.includes("MARGIN")) {
          selectedFields.push(m.subDealerMargin, formatInr(m.subDealerMargin));
        }
        return clauses.some((clause) => matchesFlexibleQuery(clause, ...selectedFields));
      }

      const statusLabel =
        m.totalOnRoadPrice > 0 && m.subDealerWholesaleRate > 0
          ? "Transferable"
          : "Pricing Pending";

      const allFields: (string | number | undefined | null)[] = [
        m.modelName,
        m.modelCode,
        m.specCode,
        m.variantName,
        m.category,
        m.hsnCode,
        statusLabel,
        m.oemPurchaseCost,
        formatInr(m.oemPurchaseCost),
        m.exShowroomPrice,
        formatInr(m.exShowroomPrice),
        m.rtoRoadTax,
        formatInr(m.rtoRoadTax),
        m.insurance1Plus5,
        formatInr(m.insurance1Plus5),
        m.mandatoryAccessories,
        formatInr(m.mandatoryAccessories),
        m.totalOnRoadPrice,
        formatInr(m.totalOnRoadPrice),
        m.subDealerWholesaleRate,
        formatInr(m.subDealerWholesaleRate),
        m.subDealerMargin,
        formatInr(m.subDealerMargin),
      ];

      return clauses.some((clause) => matchesFlexibleQuery(clause, ...allFields));
    });

    if (kpiFilter === "ON_ROAD_SORT") {
      return [...list].sort((a, b) => b.totalOnRoadPrice - a.totalOnRoadPrice);
    }
    if (kpiFilter === "MARGIN_SORT") {
      return [...list].sort((a, b) => b.subDealerMargin - a.subDealerMargin);
    }
    return list;
  }, [mergedModels, savedModelIds, kpiFilter, selectedCategories, searchTerm, searchFields]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const paginatedFiltered = filtered.slice(startIndex, startIndex + pageSize);

  const showSpecCodeCol = searchFields.includes("SPEC_CODE");
  const showCategoryCol = searchFields.includes("CATEGORY");
  const showUnitsCol = searchFields.includes("UNITS");
  const unitCountByKey = useMemo(() => {
    const map = new Map<string, number>();
    vehicles.forEach((v) => {
      const code = (v.modelCode || v.modelName || "MOD").toUpperCase().trim();
      const spec = (v.specCode || "STD").toUpperCase().trim();
      const key = `${code}_${spec}`;
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [vehicles]);
  const showRtoCol = searchFields.includes("RTO_TAX");
  const showInsuranceCol = searchFields.includes("INSURANCE");
  const showAccessoriesCol = searchFields.includes("ACCESSORIES");
  const showMarginCol =
    searchFields.includes("MARGIN") || kpiFilter === "MARGIN_SORT";
  const totalCols =
    10 +
    (showSpecCodeCol ? 1 : 0) +
    (showCategoryCol ? 1 : 0) +
    (showUnitsCol ? 1 : 0) +
    (showRtoCol ? 1 : 0) +
    (showInsuranceCol ? 1 : 0) +
    (showAccessoriesCol ? 1 : 0) +
    (showMarginCol ? 1 : 0);

  const isFiltered =
    kpiFilter !== "ALL" ||
    selectedCategories.length > 0 ||
    searchFields.length > 0 ||
    searchTerm.trim() !== "";

  const resetFilters = () => {
    setKpiFilter("ALL");
    setSelectedCategories([]);
    setSearchFields([]);
    setSearchTerm("");
  };

  const toggleKpiFilter = (next: PricingKpiFilter) => {
    setKpiFilter((prev) => (prev === next ? "ALL" : next));
  };

  const selectedModels = useMemo(
    () => mergedModels.filter((m) => selectedIds.has(m.modelId)),
    [mergedModels, selectedIds]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    const allSelected = filtered.length > 0 && filtered.every((m) => selectedIds.has(m.modelId));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((m) => next.delete(m.modelId));
      else filtered.forEach((m) => next.add(m.modelId));
      return next;
    });
  };

  const handleBulkApply = async (updated: PricingModelRecord[]) => {
    setIsBulkSaving(true);
    try {
      await PricingModelsRepo.upsertMany(updated);
      toast.success(`Updated pricing & marked ${updated.length} model(s) Transferable.`);
      setSelectedIds(new Set());
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to apply bulk pricing.");
    } finally {
      setIsBulkSaving(false);
    }
  };

  const pendingCount = mergedModels.length - models.length;
  const ybcLinkedCount = useMemo(
    () => models.filter((m) => m.subDealerWholesaleRate > 0).length,
    [models]
  );

  const avgOnRoad = useMemo(() => {
    if (!models.length) return 0;
    return Math.round(models.reduce((s, m) => s + m.totalOnRoadPrice, 0) / models.length);
  }, [models]);

  const avgMargin = useMemo(() => {
    const linked = models.filter((m) => m.subDealerWholesaleRate > 0);
    if (!linked.length) return 0;
    return Math.round(
      linked.reduce((s, m) => s + (m.subDealerMargin || 0), 0) / linked.length
    );
  }, [models]);

  const openCreate = () => {
    setEditingModel(null);
    setIsModalOpen(true);
  };

  const openEdit = (m: PricingModelRecord) => {
    setEditingModel(m);
    setIsModalOpen(true);
  };

  return (
    <div className="relative space-y-4 font-sans" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-3">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["pricing-master"]}
          className="w-full xl:w-auto"
        >
          Pricing &amp; On-Road Master
        </PageHeading>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={pdfInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(e) => void handleImportPdfPriceList(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => pdfInputRef.current?.click()}
            disabled={isPdfImporting || mergedModels.length === 0}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            <Upload className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{isPdfImporting ? "Reading PDF..." : "Upload Price List PDF"}</span>
          </button>
          {selectedModels.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setBulkMode("ON_ROAD")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>Apply On-Road Price ({selectedModels.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setBulkMode("YBC")}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
              >
                <Layers className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Apply YBC Pricing ({selectedModels.length})</span>
              </button>
            </>
          )}
          <ExportDropdown
            disabled={filtered.length === 0}
            excelLabel="Export Excel (.xlsx)"
            pdfLabel="Official PDF (.pdf)"
            onExportExcel={() => {
              exportPricingCatalogExcel(filtered);
              toast.success("Downloaded Pricing & On-Road Excel (.xlsx)");
            }}
            onExportPdf={() =>
              exportOfficialTamilNaduPriceListPdf(filtered).then(() =>
                toast.success("Downloaded Official Tamil Nadu On-Road Price PDF")
              )
            }
          />
          <button
            type="button"
            onClick={openCreate}
            aria-label="Add Model Pricing"
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Model Pricing</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="dashboard-kpi-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => toggleKpiFilter("PRICED")}
          className={`text-left bg-white p-4 sm:p-5 min-h-[104px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
            kpiFilter === "PRICED"
              ? "border-slate-500 ring-2 ring-slate-500/20 bg-slate-50/70 shadow-sm"
              : "border-slate-200 hover:border-slate-400 hover:shadow-xs"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="text-xs sm:text-[13px] font-semibold text-slate-500 leading-snug">Active Priced Models</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                kpiFilter === "PRICED"
                  ? "bg-slate-700 text-white shadow-xs"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <Bike className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-[26px] xl:text-[28px] font-bold text-slate-900 tabular-nums">{models.length}</div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("PENDING")}
          className={`text-left bg-white p-4 sm:p-5 min-h-[104px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
            kpiFilter === "PENDING"
              ? "border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/50 shadow-sm"
              : "border-amber-200 hover:border-amber-400 hover:shadow-xs"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="text-xs sm:text-[13px] font-semibold text-amber-700 leading-snug">Pricing Pending</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                kpiFilter === "PENDING"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-amber-50 text-amber-600"
              }`}
            >
              <Clock3 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-[26px] xl:text-[28px] font-bold text-amber-700 tabular-nums">
            {pendingCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("ON_ROAD_SORT")}
          className={`text-left bg-white p-4 sm:p-5 min-h-[104px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
            kpiFilter === "ON_ROAD_SORT"
              ? "border-blue-500 ring-2 ring-blue-500/20 bg-blue-50/50 shadow-sm"
              : "border-blue-200 hover:border-blue-400 hover:shadow-xs"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="text-xs sm:text-[13px] font-semibold text-blue-700 leading-snug">Average On-Road (TN)</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                kpiFilter === "ON_ROAD_SORT"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-blue-50 text-blue-600"
              }`}
            >
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div
            className="mt-2 text-lg sm:text-xl xl:text-[20px] font-bold text-blue-700 tabular-nums whitespace-nowrap truncate"
            title={`₹${formatInr(avgOnRoad)}`}
          >
            ₹{formatInr(avgOnRoad)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("YBC_LINKED")}
          className={`text-left bg-white p-4 sm:p-5 min-h-[104px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
            kpiFilter === "YBC_LINKED"
              ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/50 shadow-sm"
              : "border-emerald-200 hover:border-emerald-400 hover:shadow-xs"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="text-xs sm:text-[13px] font-semibold text-emerald-700 leading-snug">YBC Wholesale Linked</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                kpiFilter === "YBC_LINKED"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <Link2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-2xl sm:text-[26px] xl:text-[26px] font-bold text-emerald-700 tabular-nums whitespace-nowrap">
            {ybcLinkedCount} / {models.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => toggleKpiFilter("MARGIN_SORT")}
          className={`text-left bg-white p-4 sm:p-5 min-h-[104px] rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
            kpiFilter === "MARGIN_SORT"
              ? "border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/50 shadow-sm"
              : "border-indigo-200 hover:border-indigo-400 hover:shadow-xs"
          }`}
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <div className="text-xs sm:text-[13px] font-semibold text-indigo-700 leading-snug">Avg Dealer Margin</div>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                kpiFilter === "MARGIN_SORT"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-indigo-50 text-indigo-600"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div
            className="mt-2 text-lg sm:text-xl xl:text-[20px] font-bold text-indigo-700 tabular-nums whitespace-nowrap truncate"
            title={`₹${formatInr(avgMargin)}`}
          >
            ₹{formatInr(avgMargin)}
          </div>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 rounded-t-2xl">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] items-center gap-2 sm:flex">
            <CheckboxDropdown
              selectedValues={searchFields}
              onChange={(next) => setSearchFields(next as PricingSearchField[])}
              options={PRICING_FIELD_OPTIONS}
              placeholder="Field Filters"
              className="w-full min-w-0 sm:w-52 shrink-0"
            />

            <CheckboxDropdown
              selectedValues={selectedCategories}
              onChange={(next) => setSelectedCategories(next as ModelCategory[])}
              options={CATEGORY_FILTER_OPTIONS}
              placeholder="Series Filter"
              className="w-full min-w-0 sm:w-52 shrink-0"
            />

            <div className="relative min-w-0 w-full sm:flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={buildPricingSearchPlaceholder(searchFields)}
                className="w-full h-10 pl-9 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-3 justify-self-end inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-xs sm:text-sm font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0 whitespace-nowrap sm:col-span-1 sm:justify-self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded-b-2xl">
          <table className={`w-full text-left text-xs sm:text-sm ${totalCols > 10 ? "min-w-[1140px]" : ""}`}>
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-2 w-8 text-center">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && filtered.every((m) => selectedIds.has(m.modelId))}
                    onChange={toggleSelectAllFiltered}
                    aria-label="Select all filtered models"
                    className="rounded border-slate-300 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-2 w-12 text-center whitespace-nowrap">S.No</th>
                <th className="py-3 px-2 whitespace-nowrap">Model</th>
                <th className="py-3 px-2 whitespace-nowrap">Code</th>
                <th className="py-3 px-2 whitespace-nowrap">Status</th>
                {showSpecCodeCol && (
                  <th className="py-3 px-2 whitespace-nowrap">Spec Code</th>
                )}
                {showCategoryCol && (
                  <th className="py-3 px-2 whitespace-nowrap">Category</th>
                )}
                {true && (
                  <th className="py-3 px-2 text-right whitespace-nowrap">Units</th>
                )}
                <th className="py-3 px-2 text-right whitespace-nowrap">OEM Cost</th>
                <th className="py-3 px-2 text-right whitespace-nowrap">Ex-Showroom</th>
                {showRtoCol && (
                  <th className="py-3 px-2 text-right whitespace-nowrap">RTO Tax</th>
                )}
                {showInsuranceCol && (
                  <th className="py-3 px-2 text-right whitespace-nowrap">Insurance</th>
                )}
                {showAccessoriesCol && (
                  <th className="py-3 px-2 text-right whitespace-nowrap">Accessories</th>
                )}
                <th className="py-3 px-2 text-right whitespace-nowrap">Total On-Road</th>
                <th className="py-3 px-2 text-right whitespace-nowrap">YBC Wholesale</th>
                {showMarginCol && (
                  <th className="py-3 px-2 text-right whitespace-nowrap">Margin</th>
                )}
                <th className="py-3 px-2.5 text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="py-10 text-center text-slate-500">
                    {isFiltered ? (
                      <span>No pricing models match the active filters.</span>
                    ) : (
                      <>
                        No pricing models found in Firestore ({databaseId}). Click{" "}
                        <strong>Seed Yamaha Defaults</strong> or <strong>Add Model Pricing</strong>.
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                paginatedFiltered.map((m, idx) => {
                  const isTransferable = m.totalOnRoadPrice > 0 && m.subDealerWholesaleRate > 0;
                  return (
                  <tr key={m.modelId} className="group hover:bg-blue-50/35 transition-colors">
                    <td className="py-3 px-2 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(m.modelId)}
                        onChange={() => toggleSelect(m.modelId)}
                        aria-label={`Select ${m.modelName}`}
                        className="rounded border-slate-300 cursor-pointer"
                      />
                    </td>
                    <td className="py-3 px-2 text-center text-slate-500 tabular-nums whitespace-nowrap">
                      {startIndex + idx + 1}
                    </td>
                    <td className="py-3 px-2 max-w-[205px]">
                      <div className="font-semibold text-slate-900 truncate" title={m.modelName}>
                        {m.modelName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={m.variantName}>
                        {m.variantName}
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono font-semibold text-blue-700 whitespace-nowrap">
                      {m.modelCode}
                    </td>
                    <td className="py-3 px-2 whitespace-nowrap">
                      {isTransferable ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" /> Transferable
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Pricing Pending
                        </span>
                      )}
                    </td>
                    {showSpecCodeCol && (
                      <td className="py-3 px-2 font-mono text-slate-700 whitespace-nowrap">
                        {m.specCode}
                      </td>
                    )}
                    {showCategoryCol && (
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                          {m.category}
                        </span>
                      </td>
                    )}
                    {true && (
                      <td className="py-3 px-2 text-right font-semibold text-blue-700 tabular-nums whitespace-nowrap">
                        {unitCountByKey.get(`${m.modelCode.toUpperCase()}_${m.specCode.toUpperCase()}`) || 0}
                      </td>
                    )}
                    <td className="py-3 px-2 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      ₹{formatInr(m.oemPurchaseCost)}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <div className="font-semibold text-slate-900 tabular-nums">₹{formatInr(m.exShowroomPrice)}</div>
                      <div className="text-[11px] text-slate-400">incl. {m.gstRate}% GST</div>
                    </td>
                    {showRtoCol && (
                      <td className="py-3 px-2 text-right font-mono text-slate-700 whitespace-nowrap">
                        ₹{formatInr(m.rtoRoadTax)}
                      </td>
                    )}
                    {showInsuranceCol && (
                      <td className="py-3 px-2 text-right font-mono text-slate-700 whitespace-nowrap">
                        ₹{formatInr(m.insurance1Plus5)}
                      </td>
                    )}
                    {showAccessoriesCol && (
                      <td className="py-3 px-2 text-right font-mono text-slate-700 whitespace-nowrap">
                        ₹{formatInr(m.mandatoryAccessories)}
                      </td>
                    )}
                    <td className="py-3 px-2 text-right font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                      ₹{formatInr(m.totalOnRoadPrice)}
                    </td>
                    <td className="py-3 px-2 text-right whitespace-nowrap">
                      <div className="font-semibold text-blue-700 tabular-nums">₹{formatInr(m.subDealerWholesaleRate)}</div>
                      {!showMarginCol && (
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Margin ₹{formatInr(m.subDealerMargin)}
                        </div>
                      )}
                    </td>
                    {showMarginCol && (
                      <td className="py-3 px-2 text-right font-mono font-semibold text-indigo-700 whitespace-nowrap">
                        ₹{formatInr(m.subDealerMargin)}
                      </td>
                    )}
                    <td className="py-3 px-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                          title="Edit Model & Pricing"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveModel(m)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
                          title="Archive Model"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          totalItems={filtered.length}
          itemLabel="models"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>

      {bulkMode && (
        <BulkPricingApplyModal
          isOpen={Boolean(bulkMode)}
          mode={bulkMode}
          selectedModels={selectedModels}
          isSaving={isBulkSaving}
          onClose={() => setBulkMode(null)}
          onApply={handleBulkApply}
        />
      )}

      {isModalOpen && (
        <PricingModelEditorModal
          key={editingModel?.modelId || "new-model"}
          isOpen={isModalOpen}
          initialModel={editingModel}
          isSaving={isSaving}
          onClose={() => setIsModalOpen(false)}
          onSave={saveModel}
        />
      )}
      </div>

      {isLoading && (
        <div aria-hidden="true" className="absolute inset-0 z-[100] bg-white/35">
          <CircleSegmentLoader fillContainer label="Loading..." />
        </div>
      )}
    </div>
  );
};

