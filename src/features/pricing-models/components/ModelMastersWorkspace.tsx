"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bike,
  CheckCircle2,
  Edit3,
  Layers,
  LayoutGrid,
  List,
  PackageX,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CheckboxDropdown } from "@/components/ui/CheckboxDropdown";
import { useBranchStock } from "@/features/branch-stock";
import {
  BUTTON_VARIANTS,
  SEARCH_BAR_INPUT_CLEARABLE,
  SEARCH_BAR_WRAPPER,
} from "@/shared/ui/buttonStyles";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { formatInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { VehicleRecord } from "@/types/inventory";
import { ModelCategory, PricingModelRecord } from "../pricingModels.schema";
import {
  exportPricingCatalogExcel,
  exportPricingCatalogPdf,
  mergePricingModelsWithVehicles,
} from "../pricingModels.service";
import { usePricingModels } from "../usePricingModels";
import { ModelColorsDropdown } from "./ModelColorsDropdown";
import { PricingModelEditorModal } from "./PricingModelEditorModal";

interface ModelMastersWorkspaceProps {
  vehicles: VehicleRecord[];
  initialModelId?: string | null;
  onClearInitialModel?: () => void;
}

type StockStatusFilter =
  | "ALL"
  | "IN_STOCK"
  | "OUT_OF_STOCK"
  | "NEW_ARRIVALS";

type ViewMode = "grid" | "list";

const CATEGORY_FILTER_LIST: ModelCategory[] = [
  "SCOOTER",
  "FZ SERIES",
  "SPORTS",
  "RACING",
];

function getRecentArrivalCutoffIso(days: number = 7): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getVehicleArrivalDateIso(v: VehicleRecord): string {
  const raw = (v as { inwardDate?: string }).inwardDate || v.createdAt || "";
  if (!raw) return "";
  const datePart = raw.includes("T") ? raw.split("T")[0] : raw;
  return normalizeToIsoDate(datePart, false);
}

function matchesModelMastersCategories(
  modelCategory: ModelCategory,
  selectedCategories: ModelCategory[]
): boolean {
  if (selectedCategories.length === 0) return true;
  const upper = String(modelCategory || "SPORTS").toUpperCase();
  return selectedCategories.some((sel) => {
    if (sel === "SCOOTER") return upper.includes("SCOOTER");
    if (sel === "FZ SERIES") return upper.includes("FZ");
    if (sel === "RACING") return upper.includes("RACING");
    if (sel === "SPORTS") {
      return (
        upper === "SPORTS" ||
        upper === "SPORTS - 155 CC" ||
        upper.startsWith("RETRO")
      );
    }
    return modelCategory === sel;
  });
}

function matchVehicleToModel(v: VehicleRecord, m: PricingModelRecord): boolean {
  const vCode = (v.modelCode || "").toUpperCase().trim();
  const mCode = m.modelCode.toUpperCase().trim();
  const vName = (v.modelName || "").toUpperCase();
  const vSpec = ((v as { specCode?: string }).specCode || "").toUpperCase().trim();
  const mSpec = m.specCode.toUpperCase().trim();
  if (vCode && vCode === mCode) {
    if (!mSpec || mSpec === "STD") return true;
    return (
      vSpec === mSpec ||
      vName.includes(mSpec) ||
      (v.modelId || "").toUpperCase().includes(mSpec)
    );
  }
  return v.modelId === m.modelId;
}

function formatDisplayModelName(name: string): string {
  return name === name.toLowerCase() || /^[a-z]/.test(name)
    ? name.toUpperCase()
    : name;
}

export const ModelMastersWorkspace: React.FC<ModelMastersWorkspaceProps> = ({
  vehicles,
  initialModelId,
  onClearInitialModel,
}) => {
  const {
    models,
    isLoading,
    isSaving,
    dbError,
    saveModel,
    archiveModel,
  } = usePricingModels(true);

  const { vehicles: allBranchVehicles } = useBranchStock("ALL", true);
  const catalogSourceVehicles =
    allBranchVehicles.length > 0 ? allBranchVehicles : vehicles;

  const mergedModels = useMemo(
    () => mergePricingModelsWithVehicles(models, catalogSourceVehicles, true),
    [models, catalogSourceVehicles]
  );

  const savedModelIds = useMemo(
    () => new Set(models.map((m) => m.modelId)),
    [models]
  );

  const availableByModelId = useMemo(() => {
    const counts = new Map<string, number>();
    mergedModels.forEach((m) => {
      const avail = vehicles.filter(
        (v) => v.status === "AVAILABLE" && matchVehicleToModel(v, m)
      ).length;
      counts.set(m.modelId, avail);
    });
    return counts;
  }, [mergedModels, vehicles]);

  const recentArrivalsByModelId = useMemo(() => {
    const cutoffIso = getRecentArrivalCutoffIso(7);
    const counts = new Map<string, number>();
    mergedModels.forEach((m) => {
      const recentCount = vehicles.filter((v) => {
        if (!matchVehicleToModel(v, m)) return false;
        const iso = getVehicleArrivalDateIso(v);
        return Boolean(iso && iso >= cutoffIso);
      }).length;
      counts.set(m.modelId, recentCount);
    });
    return counts;
  }, [mergedModels, vehicles]);

  const kpiStats = useMemo(() => {
    let inStockModels = 0;
    let outOfStockModels = 0;
    let newArrivalModels = 0;
    let newArrivalUnits = 0;
    let totalAvailableUnits = 0;

    mergedModels.forEach((m) => {
      const avail = availableByModelId.get(m.modelId) ?? 0;
      const recent = recentArrivalsByModelId.get(m.modelId) ?? 0;
      totalAvailableUnits += avail;
      if (avail > 0) inStockModels += 1;
      else outOfStockModels += 1;
      if (recent > 0) {
        newArrivalModels += 1;
        newArrivalUnits += recent;
      }
    });

    return {
      totalModels: mergedModels.length,
      inStockModels,
      outOfStockModels,
      newArrivalModels,
      newArrivalUnits,
      totalAvailableUnits,
    };
  }, [mergedModels, availableByModelId, recentArrivalsByModelId]);

  const categoryOptions = useMemo(
    () =>
      CATEGORY_FILTER_LIST.map((cat) => {
        const count = mergedModels.filter((m) =>
          matchesModelMastersCategories(m.category, [cat])
        ).length;
        return {
          value: cat,
          label: `${cat} (${count})`,
        };
      }),
    [mergedModels]
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<ModelCategory[]>([]);
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>("ALL");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    initialModelId || null
  );
  const [editingModel, setEditingModel] = useState<PricingModelRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleViewModeChange = (next: ViewMode) => {
    setViewMode(next);
    setPageSize(next === "grid" ? 12 : 10);
    setCurrentPage(1);
  };

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return mergedModels.filter((m) => {
      if (!matchesModelMastersCategories(m.category, selectedCategories)) {
        return false;
      }

      const avail = availableByModelId.get(m.modelId) ?? 0;
      const recent = recentArrivalsByModelId.get(m.modelId) ?? 0;
      if (stockFilter === "IN_STOCK" && avail <= 0) return false;
      if (stockFilter === "OUT_OF_STOCK" && avail > 0) return false;
      if (stockFilter === "NEW_ARRIVALS" && recent <= 0) return false;

      if (!q) return true;
      return (
        m.modelName.toLowerCase().includes(q) ||
        m.modelCode.toLowerCase().includes(q) ||
        m.specCode.toLowerCase().includes(q) ||
        m.variantName.toLowerCase().includes(q) ||
        m.colors.some((c) => c.colorName.toLowerCase().includes(q))
      );
    });
  }, [mergedModels, selectedCategories, stockFilter, searchTerm, availableByModelId, recentArrivalsByModelId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategories, stockFilter, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedModels = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const isFiltered =
    selectedCategories.length > 0 ||
    stockFilter !== "ALL" ||
    searchTerm.trim() !== "";

  const resetFilters = () => {
    setSelectedCategories([]);
    setStockFilter("ALL");
    setSearchTerm("");
  };

  const activeDetail = useMemo(
    () =>
      mergedModels.find(
        (m) =>
          m.modelId === selectedModelId ||
          (selectedModelId &&
            m.modelCode.toUpperCase() === selectedModelId.toUpperCase())
      ) || null,
    [mergedModels, selectedModelId]
  );

  const activeDetailVehicles = useMemo(() => {
    if (!activeDetail) return [];
    return vehicles.filter((v) => matchVehicleToModel(v, activeDetail));
  }, [activeDetail, vehicles]);

  const handleOpenEdit = (e: React.MouseEvent, model: PricingModelRecord) => {
    e.stopPropagation();
    setEditingModel(model);
    setIsModalOpen(true);
  };

  const handleArchiveModel = (e: React.MouseEvent, model: PricingModelRecord) => {
    e.stopPropagation();
    if (
      window.confirm(
        `Archive ${model.modelName} (${model.modelCode}/${model.specCode}) from saved Model Masters?`
      )
    ) {
      void archiveModel(model);
      if (selectedModelId === model.modelId) {
        setSelectedModelId(null);
      }
    }
  };

  const renderPriceBadgeOrValue = (m: PricingModelRecord) => {
    if (m.totalOnRoadPrice > 0) {
      return (
        <div>
          <div className="h-5 flex items-center text-xs font-medium text-slate-500">
            On-Road Price
          </div>
          <div className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums leading-tight">
            ₹{formatInr(m.totalOnRoadPrice)}
          </div>
        </div>
      );
    }
    if (m.oemPurchaseCost > 0) {
      return (
        <div>
          <div className="h-5 flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
            <span>Purchase Cost</span>
            <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-semibold leading-none">
              Price Pending
            </span>
          </div>
          <div className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums leading-tight">
            ₹{formatInr(m.oemPurchaseCost)}
          </div>
        </div>
      );
    }
    return (
      <div>
        <div className="h-5 flex items-center text-xs font-medium text-slate-500">
          On-Road Price
        </div>
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold mt-0.5">
          Price Pending
        </span>
      </div>
    );
  };

  const workspaceRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={workspaceRef} className="relative space-y-3.5 sm:space-y-4 font-sans" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-3.5 sm:space-y-4 pointer-events-none select-none"
            : "space-y-3.5 sm:space-y-4"
        }
      >
        {/* Header Bar */}
        <div className="dashboard-page-header bg-white px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 flex items-center">
            <PageHeading
              icon={DASHBOARD_PAGE_ICONS["model-masters"]}
              headingClassName="text-[16px] sm:text-xl font-semibold leading-snug text-slate-900 tracking-tight truncate"
            >
              <span className="sm:hidden">Model Masters</span>
              <span className="hidden sm:inline">Yamaha Model &amp; Color Masters</span>
            </PageHeading>
          </div>

          <div
            data-dashboard-actions
            className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0"
          >
            <ExportDropdown
              disabled={filtered.length === 0}
              excelLabel="Export Excel (.xlsx)"
              pdfLabel="Export PDF (.pdf)"
              triggerClassName="h-10 px-3.5 rounded-[10px] text-[13px] font-semibold"
              onExportExcel={() => {
                exportPricingCatalogExcel(filtered);
                toast.success("Downloaded Model Masters catalog (.xlsx)");
              }}
              onExportPdf={() =>
                exportPricingCatalogPdf(filtered).then(() =>
                  toast.success("Downloaded Model Masters catalog (.pdf)")
                )
              }
            />
            <button
              type="button"
              onClick={() => {
                setEditingModel(null);
                setIsModalOpen(true);
              }}
              aria-label="Add New Model"
              className={`h-10 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-[10px] text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Add Model</span>
              <span className="hidden sm:inline">Add New Model</span>
            </button>
          </div>
        </div>

        {dbError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
            Firestore error: {dbError}
          </div>
        )}

        {/* Clickable KPI Summary Cards (shared dashboard-kpi-grid style, no subtitles) */}
        <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setStockFilter("ALL")}
            aria-pressed={stockFilter === "ALL"}
            className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
              stockFilter === "ALL"
                ? "bg-blue-50/50 border-blue-400 ring-2 ring-blue-500/15"
                : "bg-white border-slate-200 hover:border-blue-300"
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-xs sm:text-[13px] font-semibold text-slate-600 leading-snug">
                Total Models
              </span>
              <span
                className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                  stockFilter === "ALL"
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white"
                }`}
              >
                <Layers className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {kpiStats.totalModels}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStockFilter(stockFilter === "IN_STOCK" ? "ALL" : "IN_STOCK")
            }
            aria-pressed={stockFilter === "IN_STOCK"}
            className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
              stockFilter === "IN_STOCK"
                ? "bg-emerald-50/50 border-emerald-400 ring-2 ring-emerald-500/15"
                : "bg-white border-emerald-200/80 hover:border-emerald-300"
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-xs sm:text-[13px] font-semibold text-emerald-700 leading-snug">
                In Stock Models
              </span>
              <span
                className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                  stockFilter === "IN_STOCK"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
              {kpiStats.inStockModels}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStockFilter(stockFilter === "OUT_OF_STOCK" ? "ALL" : "OUT_OF_STOCK")
            }
            aria-pressed={stockFilter === "OUT_OF_STOCK"}
            className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 ${
              stockFilter === "OUT_OF_STOCK"
                ? "bg-slate-100 border-slate-400 ring-2 ring-slate-400/20"
                : "bg-white border-slate-200 hover:border-slate-300"
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-xs sm:text-[13px] font-semibold text-slate-600 leading-snug">
                Out of Stock
              </span>
              <span
                className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                  stockFilter === "OUT_OF_STOCK"
                    ? "bg-slate-700 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 group-hover:bg-slate-700 group-hover:text-white"
                }`}
              >
                <PackageX className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-800 mt-2 tabular-nums">
              {kpiStats.outOfStockModels}
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              setStockFilter(stockFilter === "NEW_ARRIVALS" ? "ALL" : "NEW_ARRIVALS")
            }
            aria-pressed={stockFilter === "NEW_ARRIVALS"}
            className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 ${
              stockFilter === "NEW_ARRIVALS"
                ? "bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/15"
                : "bg-white border-indigo-200/80 hover:border-indigo-300"
            }`}
          >
            <div className="flex items-start justify-between gap-2 w-full">
              <span className="text-xs sm:text-[13px] font-semibold text-indigo-700 leading-snug">
                New Arrivals (7d)
              </span>
              <span
                className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                  stockFilter === "NEW_ARRIVALS"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white"
                }`}
              >
                <Sparkles className="w-4 h-4" />
              </span>
            </div>
            <div className="text-xl sm:text-2xl font-bold text-indigo-700 mt-2 tabular-nums">
              {kpiStats.newArrivalModels}
            </div>
          </button>
        </div>

        {/* Filter, View Switch & Search Toolbar */}
        <div className="bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <CheckboxDropdown
              selectedValues={selectedCategories}
              onChange={(next) => setSelectedCategories(next as ModelCategory[])}
              options={categoryOptions}
              placeholder="All Categories"
              className="flex-1 min-w-0 sm:flex-none sm:w-48 shrink-0"
            />
            <div
              className="sm:hidden h-10 inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => handleViewModeChange("grid")}
                title="Grid Card View"
                aria-label="Grid View"
                aria-pressed={viewMode === "grid"}
                className={`h-full px-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                  viewMode === "grid"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("list")}
                title="Table List View"
                aria-label="List View"
                aria-pressed={viewMode === "list"}
                className={`h-full px-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                  viewMode === "list"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className={SEARCH_BAR_WRAPPER}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search model, code, color..."
              className={SEARCH_BAR_INPUT_CLEARABLE}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="hidden sm:inline-flex items-center gap-2 shrink-0">
            <div
              className="h-10 inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                onClick={() => handleViewModeChange("grid")}
                title="Grid Card View"
                aria-label="Grid View"
                aria-pressed={viewMode === "grid"}
                className={`h-full px-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                  viewMode === "grid"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("list")}
                title="Table List View"
                aria-label="List View"
                aria-pressed={viewMode === "list"}
                className={`h-full px-2.5 rounded-lg transition-colors cursor-pointer flex items-center justify-center ${
                  viewMode === "list"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              title="Reset filters"
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-xl text-[13px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0 w-full sm:w-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm font-medium text-slate-500">
            {isFiltered ? (
              <span>
                No models found.{" "}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-blue-600 font-semibold hover:underline cursor-pointer"
                >
                  Reset filters
                </button>
              </span>
            ) : (
              <span>No models found.</span>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {viewMode === "grid" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {paginatedModels.map((m) => {
                  const available = availableByModelId.get(m.modelId) ?? 0;
                  const isSelected = selectedModelId === m.modelId;
                  const isSaved = savedModelIds.has(m.modelId);
                  const formattedModelName = formatDisplayModelName(m.modelName);

                  return (
                    <div
                      key={m.modelId}
                      onClick={() =>
                        setSelectedModelId(isSelected ? null : m.modelId)
                      }
                      className={`model-master-card bg-white p-5 rounded-2xl border cursor-pointer flex flex-col justify-between h-full ${
                        isSelected
                          ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm"
                          : "border-slate-200 shadow-xs"
                      }`}
                    >
                      <div className="flex flex-col flex-1 gap-3">
                        <div className="flex items-start justify-between gap-2 min-h-[68px]">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                              <Bike className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div
                                title={formattedModelName}
                                className="text-[15px] font-semibold text-slate-900 leading-snug line-clamp-2"
                              >
                                {formattedModelName}
                              </div>
                              <div
                                title={m.variantName || "Standard Edition"}
                                className="text-xs text-slate-500 truncate mt-0.5"
                              >
                                {m.variantName || "Standard Edition"}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleOpenEdit(e, m)}
                              className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-500 hover:text-blue-700 cursor-pointer transition-colors flex items-center justify-center"
                              title="Edit Model & Pricing"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {isSaved && (
                              <button
                                type="button"
                                onClick={(e) => handleArchiveModel(e, m)}
                                className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer transition-colors flex items-center justify-center"
                                title="Archive Model"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 min-h-[28px]">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-[11px] font-medium text-slate-700 whitespace-nowrap min-w-0 truncate">
                            <span className="font-semibold text-blue-700">
                              {m.modelCode}
                            </span>
                            <span className="text-slate-300">/</span>
                            <span>{m.specCode}</span>
                            <span className="text-slate-300">&bull;</span>
                            <span className="text-slate-500">HSN {m.hsnCode}</span>
                          </div>
                          <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap shrink-0">
                            {m.category}
                          </span>
                        </div>

                        <div className="w-full">
                          <ModelColorsDropdown colors={m.colors} />
                        </div>
                      </div>

                      <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-end justify-between gap-2">
                        {renderPriceBadgeOrValue(m)}
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 ${
                            available > 0
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-50 text-slate-600 border-slate-200"
                          }`}
                        >
                          {available} Available
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-xs sm:text-[13px] whitespace-nowrap">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 whitespace-nowrap">
                      <tr>
                        <th className="py-3 px-4 w-14 text-center whitespace-nowrap">S.No</th>
                        <th className="py-3 px-4 whitespace-nowrap">Model / Variant</th>
                        <th className="py-3 px-4 whitespace-nowrap">Code / Spec</th>
                        <th className="py-3 px-4 whitespace-nowrap">Category</th>
                        <th className="py-3 px-4 whitespace-nowrap">Colors</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">On-Road / Cost</th>
                        <th className="py-3 px-4 text-center whitespace-nowrap">Available</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedModels.map((m, idx) => {
                        const available = availableByModelId.get(m.modelId) ?? 0;
                        const isSelected = selectedModelId === m.modelId;
                        const isSaved = savedModelIds.has(m.modelId);
                        const rowNum = (safePage - 1) * pageSize + idx + 1;

                        return (
                          <tr
                            key={m.modelId}
                            onClick={() =>
                              setSelectedModelId(isSelected ? null : m.modelId)
                            }
                            className={`cursor-pointer transition-colors ${
                              isSelected ? "bg-blue-50/50" : "hover:bg-slate-50"
                            }`}
                          >
                            <td className="py-3 px-4 align-middle text-center text-xs font-medium text-slate-400 tabular-nums">
                              {rowNum}
                            </td>
                            <td className="py-3 px-4 align-middle min-w-[210px]">
                              <div className="font-semibold text-slate-900 leading-snug">
                                {formatDisplayModelName(m.modelName)}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {m.variantName || "Standard Edition"}
                              </div>
                            </td>
                            <td className="py-3 px-4 align-middle tabular-nums text-xs whitespace-nowrap">
                              <span className="font-semibold text-blue-700">
                                {m.modelCode}
                              </span>
                              <span className="text-slate-400"> / {m.specCode}</span>
                            </td>
                            <td className="py-3 px-4 align-middle whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                                {m.category}
                              </span>
                            </td>
                            <td className="py-3 px-4 align-middle">
                              <ModelColorsDropdown colors={m.colors} compact />
                            </td>
                            <td className="py-3 px-4 align-middle text-right tabular-nums whitespace-nowrap">
                              {m.totalOnRoadPrice > 0 ? (
                                <span className="font-bold text-slate-900">
                                  ₹{formatInr(m.totalOnRoadPrice)}
                                </span>
                              ) : m.oemPurchaseCost > 0 ? (
                                <div>
                                  <div className="font-semibold text-slate-800">
                                    ₹{formatInr(m.oemPurchaseCost)}
                                  </div>
                                  <div className="text-[10px] font-medium text-amber-600">
                                    Purchase Cost • Price Pending
                                  </div>
                                </div>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-xs font-semibold">
                                  Price Pending
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 align-middle text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border tabular-nums ${
                                  available > 0
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200"
                                }`}
                              >
                                {available} Avail
                              </span>
                            </td>
                            <td className="py-3 px-4 align-middle text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenEdit(e, m)}
                                  className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-500 hover:text-blue-700 cursor-pointer transition-colors"
                                  title="Edit Model & Pricing"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                {isSaved && (
                                  <button
                                    type="button"
                                    onClick={(e) => handleArchiveModel(e, m)}
                                    className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 cursor-pointer transition-colors"
                                    title="Archive Model"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {filtered.length > (viewMode === "grid" ? 12 : 10) && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                <PaginationBar
                  currentPage={safePage}
                  totalPages={totalPages}
                  pageSize={pageSize}
                  pageSizeOptions={
                    viewMode === "grid" ? [12, 24, 36, 48] : [10, 25, 50, 100]
                  }
                  totalItems={filtered.length}
                  itemLabel="models"
                  onPageChange={setCurrentPage}
                  onPageSizeChange={(size) => {
                    setPageSize(size);
                    setCurrentPage(1);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {activeDetail && (
          <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Live Stock Units — {activeDetail.modelName} (
                  {activeDetail.modelCode}/{activeDetail.specCode})
                </h3>
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 tabular-nums">
                  {activeDetailVehicles.length} Units
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedModelId(null);
                  onClearInitialModel?.();
                }}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>

            {activeDetailVehicles.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                No units of this variant currently in live branch stock.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="py-2 px-3">Chassis No</th>
                      <th className="py-2 px-3">Engine No</th>
                      <th className="py-2 px-3">Color</th>
                      <th className="py-2 px-3">Branch</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums text-[11px]">
                    {activeDetailVehicles.map((v) => (
                      <tr key={v.vehicleId}>
                        <td className="py-2 px-3 font-bold text-blue-900">
                          {v.chassisNumber}
                        </td>
                        <td className="py-2 px-3">{v.engineNumber}</td>
                        <td className="py-2 px-3 font-sans">{v.colorName}</td>
                        <td className="py-2 px-3 font-sans">
                          {v.branchName || v.branchId}
                        </td>
                        <td className="py-2 px-3 font-sans font-bold text-emerald-700">
                          {v.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {isModalOpen && (
          <PricingModelEditorModal
            key={editingModel?.modelId || "new-catalog-model"}
            isOpen={isModalOpen}
            initialModel={editingModel}
            isSaving={isSaving}
            onClose={() => setIsModalOpen(false)}
            onSave={saveModel}
          />
        )}
      </div>

      <ScopedContentLoader
        containerRef={workspaceRef}
        isLoading={isLoading}
        label="Loading..."
      />
    </div>
  );
};
