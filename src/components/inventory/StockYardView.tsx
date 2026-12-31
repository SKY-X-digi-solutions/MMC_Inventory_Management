"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { DateRangeFilterPopover } from "@/components/ui/DateRangeFilterPopover";
import { useStockClassification } from "@/features/branch-stock";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import {
  VehicleRecord,
  VehicleStatus,
  InventorySummary,
} from "@/types/inventory";
import {
  Search,
  Bike,
  Eye,
  Plus,
  UploadCloud,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Calendar,
  X,
  SlidersHorizontal,
  Check,
  Layers3,
  CheckCircle2,
  Clock3,
  RotateCcw,
  Truck,
  BadgeCheck,
} from "lucide-react";

interface StockYardViewProps {
  vehicles: VehicleRecord[];
  summaryList: InventorySummary[];
  selectedBranch: string;
  statusFilter?: string;
  onStatusFilterChange?: (status: string) => void;
  onSelectVehicle: (vehicle: VehicleRecord) => void;
  onViewModelMaster?: (vehicle: VehicleRecord) => void;
  onOpenInward: () => void;
  onOpenVoucher: () => void;
  onOpenTransfer: (preSelectedVehicle?: VehicleRecord) => void;
  onExportStock: () => void;
  onExportStockPdf?: () => void;
}

const FIELD_CONFIG = [
  {
    key: "color" as const,
    label: "Vehicle Color",
    desc: "Paint shade & color swatch dot",
  },
  {
    key: "chassis" as const,
    label: "Chassis Number (VIN)",
    desc: "Factory VIN & last 6 digits highlight",
  },
  {
    key: "engine" as const,
    label: "Engine Number",
    desc: "Factory stamped engine block serial",
  },
  {
    key: "key" as const,
    label: "Key Number",
    desc: "Physical ignition & fuel tank key tag",
  },
  {
    key: "battery" as const,
    label: "Battery Number",
    desc: "Installed battery serial & manufacturer",
  },
];

export const StockYardView: React.FC<StockYardViewProps> = ({
  vehicles,
  summaryList,
  selectedBranch,
  statusFilter: propStatusFilter,
  onStatusFilterChange,
  onSelectVehicle,
  onViewModelMaster,
  onOpenInward,
  onOpenVoucher,
  onOpenTransfer,
  onExportStock,
  onExportStockPdf,
}) => {
  // Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [internalStatusFilter, setInternalStatusFilter] = useState<string>("ALL");
  const statusFilter = propStatusFilter !== undefined ? propStatusFilter : internalStatusFilter;
  const {
    isVehicleFreeAvailable,
    isVehicleReserved,
    isVehicleReturned,
  } = useStockClassification(true);

  const handleStatusChange = (newStatus: string) => {
    if (onStatusFilterChange) {
      onStatusFilterChange(newStatus);
    } else {
      setInternalStatusFilter(newStatus);
    }
  };

  // Vehicle Filters (Field Visibility & Series/Model Selection)
  const [filterTab, setFilterTab] = useState<"fields" | "models">("fields");
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({
    color: false,
    chassis: false,
    engine: false,
    key: false,
    battery: false,
  });
  const [selectedModels, setSelectedModels] = useState<Record<string, boolean>>({});

  // Date Filter State
  const [datePreset, setDatePreset] = useState<string>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  // Popover Toggles
  const [fieldFiltersOpen, setFieldFiltersOpen] = useState(false);
  const [reportMenuOpen, setReportMenuOpen] = useState(false);

  const fieldFiltersRef = useRef<HTMLDivElement>(null);
  const reportMenuRef = useRef<HTMLDivElement>(null);

  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (fieldFiltersRef.current && !fieldFiltersRef.current.contains(e.target as Node)) {
        setFieldFiltersOpen(false);
      }
      if (reportMenuRef.current && !reportMenuRef.current.contains(e.target as Node)) {
        setReportMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const applyDateRange = (preset: string, fromIso: string, toIso: string) => {
    setDatePreset(preset);
    setStartDate(fromIso);
    setEndDate(toIso);
    setCurrentPage(1);
  };

  const parseRecordDate = (v: VehicleRecord): string => {
    const raw = v.createdAt || v.updatedAt || v.manufacturingDate || "";
    if (!raw) return "";
    if (raw.includes("T")) return raw.split("T")[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    return "";
  };

  const handleSearchChange = (val: string) => {
    setSearchTerm(val);
    setCurrentPage(1);
  };

  // Unique model counts for Vehicle Filters
  const modelOptions = useMemo(() => {
    const map = new Map<string, { modelId: string; modelName: string; count: number; available: number }>();
    vehicles.forEach((v) => {
      if (selectedBranch !== "ALL" && v.branchId !== selectedBranch) return;
      const cur = map.get(v.modelId) || { modelId: v.modelId, modelName: v.modelName, count: 0, available: 0 };
      cur.count++;
      if (v.status === "AVAILABLE") cur.available++;
      map.set(v.modelId, cur);
    });
    return Array.from(map.values());
  }, [vehicles, selectedBranch]);

  // Keep selectedModels synced with available models
  useEffect(() => {
    if (modelOptions.length > 0 && Object.keys(selectedModels).length === 0) {
      const init: Record<string, boolean> = {};
      modelOptions.forEach((m) => {
        init[m.modelId] = true;
      });
      setSelectedModels(init);
    }
  }, [modelOptions, selectedModels]);

  const isAllModelsSelected = useMemo(() => {
    if (modelOptions.length === 0) return true;
    return modelOptions.every((m) => selectedModels[m.modelId] !== false);
  }, [modelOptions, selectedModels]);

  const activeModelsCount = useMemo(() => {
    if (modelOptions.length === 0) return 0;
    return modelOptions.filter((m) => selectedModels[m.modelId] !== false).length;
  }, [modelOptions, selectedModels]);

  const activeFieldsCount = useMemo(() => {
    return FIELD_CONFIG.filter((f) => visibleFields[f.key]).length;
  }, [visibleFields]);

  // Check All / Reset Handlers for popover
  const handleCheckAll = () => {
    if (filterTab === "fields") {
      const allCols: Record<string, boolean> = {};
      FIELD_CONFIG.forEach((f) => (allCols[f.key] = true));
      setVisibleFields(allCols);
    } else {
      const allMods: Record<string, boolean> = {};
      modelOptions.forEach((m) => (allMods[m.modelId] = true));
      setSelectedModels(allMods);
      setCurrentPage(1);
    }
  };

  const handleReset = () => {
    if (filterTab === "fields") {
      const noneCols: Record<string, boolean> = {};
      FIELD_CONFIG.forEach((f) => (noneCols[f.key] = false));
      setVisibleFields(noneCols);
    } else {
      const allMods: Record<string, boolean> = {};
      modelOptions.forEach((m) => (allMods[m.modelId] = true));
      setSelectedModels(allMods);
      setCurrentPage(1);
    }
  };

  const handleResetAllFilters = () => {
    setSearchTerm("");
    handleStatusChange("ALL");
    const allMods: Record<string, boolean> = {};
    modelOptions.forEach((m) => (allMods[m.modelId] = true));
    setSelectedModels(allMods);
    setVisibleFields({ color: false, chassis: false, engine: false, key: false, battery: false });
    applyDateRange("all", "", "");
    setCurrentPage(1);
  };

  // Filter logic
  const filteredVehicles = useMemo(() => {
    return vehicles.filter((v) => {
      // Branch filter
      if (selectedBranch !== "ALL" && v.branchId !== selectedBranch) return false;

      // Status filter (from interactive KPI cards — strictly usecase-based)
      if (statusFilter === "SOLD") {
        if (v.status !== "SOLD" && v.status !== "DELIVERED") return false;
      } else if (statusFilter === "AVAILABLE") {
        if (!isVehicleFreeAvailable(v)) return false;
      } else if (statusFilter === "RESERVED") {
        if (!isVehicleReserved(v)) return false;
      } else if (statusFilter === "RETURNED") {
        if (!isVehicleReturned(v)) return false;
      } else if (statusFilter === "IN_TRANSIT") {
        if (v.status !== "IN_TRANSIT" && v.status !== "TRANSFER_PENDING") return false;
      } else if (statusFilter !== "ALL" && statusFilter !== "TOTAL" && v.status !== statusFilter) {
        return false;
      }

      // Model filter (from Vehicle Filters popover)
      if (!isAllModelsSelected && selectedModels[v.modelId] === false) {
        return false;
      }

      // Date Range Filter
      if (startDate || endDate) {
        const vDate = parseRecordDate(v);
        if (vDate) {
          if (startDate && vDate < startDate) return false;
          if (endDate && vDate > endDate) return false;
        }
      }

      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const chassis = (v.chassisNumber || "").toLowerCase();
        const engine = (v.engineNumber || "").toLowerCase();
        const model = (v.modelName || "").toLowerCase();
        const color = (v.colorName || "").toLowerCase();
        const key = (v.keyNumber || "").toLowerCase();
        const bin = (v.binCode || "").toLowerCase();

        return (
          chassis.includes(q) ||
          engine.includes(q) ||
          model.includes(q) ||
          color.includes(q) ||
          key.includes(q) ||
          bin.includes(q)
        );
      }

      return true;
    });
  }, [vehicles, selectedBranch, statusFilter, isAllModelsSelected, selectedModels, searchTerm, startDate, endDate, isVehicleFreeAvailable, isVehicleReserved, isVehicleReturned]);

  // Aggregate stats for KPI cards (Available excludes sales-reserved & returned units)
  const stats = useMemo(() => {
    const relevant = selectedBranch === "ALL" 
      ? vehicles 
      : vehicles.filter((v) => v.branchId === selectedBranch);

    return {
      total: relevant.length,
      available: relevant.filter((v) => isVehicleFreeAvailable(v)).length,
      reserved: relevant.filter((v) => isVehicleReserved(v)).length,
      returned: relevant.filter((v) => isVehicleReturned(v)).length,
      inTransit: relevant.filter((v) => v.status === "IN_TRANSIT" || v.status === "TRANSFER_PENDING").length,
      sold: relevant.filter((v) => v.status === "SOLD" || v.status === "DELIVERED").length,
    };
  }, [vehicles, selectedBranch, isVehicleFreeAvailable, isVehicleReserved, isVehicleReturned]);

  // Pagination calculation
  const totalItems = filteredVehicles.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safeCurrentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedVehicles = filteredVehicles.slice(startIndex, endIndex);

  const getStatusBadge = (status: VehicleStatus) => {
    switch (status) {
      case "AVAILABLE":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">Available</span>;
      case "RESERVED":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">Reserved</span>;
      case "IN_TRANSIT":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">In Transit</span>;
      case "TRANSFER_PENDING":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">Transfer Req</span>;
      case "SOLD":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-800 border border-slate-300">Sold</span>;
      case "DELIVERED":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-100 text-teal-800 border border-teal-200">Delivered</span>;
      case "RETURNED":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">Returned</span>;
      case "DAMAGED":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">Damaged</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">{status}</span>;
    }
  };

  const hasActiveFilters = 
    searchTerm.trim() !== "" || 
    (statusFilter !== "ALL" && statusFilter !== "TOTAL") || 
    !isAllModelsSelected ||
    activeFieldsCount > 0 ||
    datePreset !== "all" || 
    startDate !== "" || 
    endDate !== "";

  return (
    <div className="space-y-3.5 animate-fadeIn font-sans">
      {/* Top Banner & Fast Actions */}
      <div className="dashboard-page-header flex flex-col min-[1100px]:flex-row items-start min-[1100px]:items-center justify-between gap-2.5 sm:gap-3 bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs">
        <PageHeading
          icon={DASHBOARD_PAGE_ICONS["stock-yard"]}
          className="w-full min-[1100px]:w-auto"
        >
          Stock Yard &amp; Live Inventory
        </PageHeading>

        <div data-dashboard-actions className="ipad-stock-yard-actions grid grid-cols-3 sm:flex sm:flex-nowrap items-center gap-1.5 sm:gap-2 w-full min-[1100px]:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenInward}
            aria-label="Bulk Inward Upload"
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap ${BUTTON_VARIANTS.primary}`}
          >
            <UploadCloud className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="ipad-action-short-label sm:hidden">Bulk Upload</span>
            <span className="ipad-action-full-label hidden sm:inline">Bulk Inward Upload</span>
          </button>

          <button
            type="button"
            onClick={onOpenVoucher}
            aria-label="Manual Voucher"
            className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
          >
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="ipad-action-short-label sm:hidden">Voucher</span>
            <span className="ipad-action-full-label hidden sm:inline">Manual Voucher</span>
          </button>

          <div ref={reportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setReportMenuOpen((prev) => !prev)}
              aria-label="Report"
              aria-expanded={reportMenuOpen}
              className={`app-dropdown-trigger w-full sm:w-auto flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-xl whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
            >
              <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-slate-500" />
              <span>Report</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${
                  reportMenuOpen ? "rotate-180 text-blue-600" : ""
                }`}
              />
            </button>

            {reportMenuOpen && (
              <div className="absolute right-0 top-full mt-1.5 z-50 w-44 bg-white rounded-xl shadow-xl border border-slate-200 p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-100">
                <button
                  type="button"
                  onClick={() => {
                    setReportMenuOpen(false);
                    onExportStock();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors cursor-pointer text-left"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Excel (.xlsx)</span>
                </button>
                {onExportStockPdf && (
                  <button
                    type="button"
                    onClick={() => {
                      setReportMenuOpen(false);
                      onExportStockPdf();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-800 transition-colors cursor-pointer text-left"
                  >
                    <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>PDF Report</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* KPI Stats Ribbon - Interactive One-Click Status Filters */}
      <div className="dashboard-kpi-grid ipad-stock-yard-kpi-grid grid grid-cols-2 min-[1100px]:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
        {/* 1. Total Stock */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("TOTAL");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "ALL" || statusFilter === "TOTAL"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-2xl border transition-all duration-200 cursor-pointer shadow-xs hover:shadow-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
            statusFilter === "ALL" || statusFilter === "TOTAL"
              ? "bg-blue-50/40 border-blue-400 ring-2 ring-blue-100"
              : "bg-white border-slate-200/90 hover:border-blue-300"
          }`}
          title="Click to view all stock"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-slate-600 leading-snug">Total Stock</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "ALL" || statusFilter === "TOTAL"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <Layers3 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</div>
        </button>

        {/* 2. Available */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("AVAILABLE");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "AVAILABLE"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
            statusFilter === "AVAILABLE"
              ? "bg-emerald-50/50 border-emerald-400 ring-2 ring-emerald-100"
              : "bg-white border-emerald-200/80 hover:border-emerald-300"
          }`}
          title="Click to filter Ready for Sale units"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-emerald-700 leading-snug">Available</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "AVAILABLE"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "bg-emerald-50 text-emerald-600"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-emerald-600 tabular-nums">{stats.available}</div>
        </button>

        {/* 3. Reserved */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("RESERVED");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "RESERVED"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 ${
            statusFilter === "RESERVED"
              ? "bg-amber-50/50 border-amber-400 ring-2 ring-amber-100"
              : "bg-white border-amber-200/80 hover:border-amber-300"
          }`}
          title="Click to filter Locked for Booking units"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-amber-700 leading-snug">Reserved</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "RESERVED"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-amber-50 text-amber-600"
              }`}
            >
              <Clock3 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-amber-600 tabular-nums">{stats.reserved}</div>
        </button>

        {/* 3.5 Returns */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("RETURNED");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "RETURNED"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-2 ${
            statusFilter === "RETURNED"
              ? "bg-rose-50/60 border-rose-400 ring-2 ring-rose-100"
              : "bg-white border-rose-200/80 hover:border-rose-300"
          }`}
          title="Click to filter Returned vehicles (excluded from Free Available stock)"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-rose-700 leading-snug">Returns</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "RETURNED"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-rose-50 text-rose-600"
              }`}
            >
              <RotateCcw className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-rose-600 tabular-nums">{stats.returned}</div>
        </button>

        {/* 4. In Transit */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("IN_TRANSIT");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "IN_TRANSIT"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 ${
            statusFilter === "IN_TRANSIT"
              ? "bg-sky-50/50 border-sky-400 ring-2 ring-sky-100"
              : "bg-white border-blue-200/80 hover:border-blue-300"
          }`}
          title="Click to filter Inter-branch / Sub-dealer units"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-blue-700 leading-snug">In Transit</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "IN_TRANSIT"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "bg-blue-50 text-blue-600"
              }`}
            >
              <Truck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-blue-600 tabular-nums">{stats.inTransit}</div>
        </button>

        {/* 5. Sold / Delivered */}
        <button
          type="button"
          onClick={() => {
            handleStatusChange("SOLD");
            setCurrentPage(1);
          }}
          aria-pressed={statusFilter === "SOLD"}
          className={`flex flex-col justify-between h-full text-left p-3 sm:p-3.5 rounded-xl border transition-colors cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-600 focus-visible:ring-offset-2 ${
            statusFilter === "SOLD"
              ? "bg-slate-50 border-slate-400 ring-2 ring-slate-200"
              : "bg-white border-slate-200/90 hover:border-slate-300"
          }`}
          title="Click to filter Invoiced Handover units"
        >
          <div className="flex items-start justify-between gap-2 w-full">
            <span className="text-[13px] font-semibold text-slate-600 leading-snug">Sold / Delivered</span>
            <span
              className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                statusFilter === "SOLD"
                  ? "bg-slate-700 text-white shadow-xs"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <BadgeCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-700 tabular-nums">{stats.sold}</div>
        </button>
      </div>

      {/* SINGLE LINE CONTROL BAR: EXACT MMC DESIGN */}
      <div className="space-y-2">
        <div className="flex flex-col lg:flex-row items-center gap-3 bg-white p-2.5 rounded-xl border border-slate-200/90 shadow-2xs">
          {/* Search Box */}
          <div className="relative flex-1 w-full min-w-0">
            <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-400">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              maxLength={60}
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search chassis number (VIN), engine, model, color, yard bay..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 pl-10 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 transition-all"
            />
            {searchTerm && (
              <button
                onClick={() => handleSearchChange("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: Date Filter & Vehicle Filters */}
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full lg:w-auto lg:justify-end shrink-0">
            <DateRangeFilterPopover
              isAllSelected={datePreset === "all"}
              startDate={startDate}
              endDate={endDate}
              onApplyRange={applyDateRange}
              matchingLabel={`${totalItems} matching vehicles`}
              popoverAlign="responsive"
            />

              {/* 2. VEHICLE FILTERS DROPDOWN (FIELDS & SERIES POPUP MATCHING EXACT MMC DESIGN) */}
              <div ref={fieldFiltersRef} className="relative w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setFieldFiltersOpen((prev) => !prev)}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg text-xs sm:text-sm font-medium border transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
                    !isAllModelsSelected || activeFieldsCount > 0
                      ? "bg-blue-50 text-blue-900 border-blue-400 ring-2 ring-blue-100"
                      : "bg-white text-slate-700 border-slate-300 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                  title="Filter vehicles by Model and customize column fields"
                >
                <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>Vehicle Filters</span>
                {(!isAllModelsSelected || activeFieldsCount > 0) && (
                  <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-blue-600 text-white leading-tight">
                    {(!isAllModelsSelected ? 1 : 0) + (activeFieldsCount > 0 ? activeFieldsCount : 0)}
                  </span>
                )}
                <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform duration-200 shrink-0 ${fieldFiltersOpen ? "rotate-180 text-blue-600" : ""}`} />
              </button>

              {/* VEHICLE FILTERS FLOATING POPOVER (COMPACT MMC SPEC) */}
              {fieldFiltersOpen && (
                <div className="ipad-filter-popover ipad-vehicle-filter-popover absolute right-0 top-full mt-2 z-40 w-[min(285px,calc(100vw-2.5rem))] sm:w-80 max-h-[60dvh] overflow-y-auto sm:max-h-none sm:overflow-visible bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
                    <div className="flex items-center gap-1.5">
                      <div className="p-1 bg-blue-50 text-blue-600 rounded-lg">
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <span className="text-xs font-semibold text-slate-900 block leading-tight">Vehicle Filters</span>
                        <span className="text-[11px] text-slate-500 block">Toggle columns &amp; series</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={handleCheckAll}
                        className="font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        Check All
                      </button>
                      <span className="text-slate-300">•</span>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="font-medium text-slate-500 hover:underline cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  {/* Filter Type Tabs: Fields vs Series */}
                  <div className="flex items-center p-0.5 bg-slate-100 rounded-lg text-xs font-medium">
                    <button
                      type="button"
                      onClick={() => setFilterTab("fields")}
                      className={`flex-1 py-1 rounded-md text-center transition-all cursor-pointer ${
                        filterTab === "fields"
                          ? "bg-white text-blue-700 shadow-2xs font-semibold"
                          : "text-slate-600 hover:text-slate-900 font-medium"
                      }`}
                    >
                      Fields ({activeFieldsCount}/{FIELD_CONFIG.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterTab("models")}
                      className={`flex-1 py-1 rounded-md text-center transition-all cursor-pointer ${
                        filterTab === "models"
                          ? "bg-white text-blue-700 shadow-2xs font-semibold"
                          : "text-slate-600 hover:text-slate-900 font-medium"
                      }`}
                    >
                      Series ({activeModelsCount}/{modelOptions.length})
                    </button>
                  </div>

                  {/* CHECKBOX LIST (COMPACT SCROLLABLE) */}
                  <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                    {filterTab === "fields" ? (
                      FIELD_CONFIG.map((col, idx) => {
                        const isChecked = !!visibleFields[col.key];
                        return (
                          <label
                            key={col.key}
                            className={`flex items-center justify-between py-1.5 px-2 rounded-lg border text-xs cursor-pointer transition-colors select-none ${
                              isChecked
                                ? "border-blue-400 bg-blue-50/70 text-blue-950 font-semibold shadow-2xs"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-medium"
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1">
                                <span className="text-[11px] font-medium text-slate-400 tabular-nums w-3.5">
                                  {idx + 1}.
                                </span>
                                <span className="text-xs font-semibold text-slate-800 truncate">{col.label}</span>
                              </div>
                              <span className="text-[11px] text-slate-500 block font-normal truncate pl-4.5">
                                {col.desc}
                              </span>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                setVisibleFields((prev) => ({
                                  ...prev,
                                  [col.key]: !prev[col.key],
                                }))
                              }
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5 cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      })
                    ) : (
                      modelOptions.map((opt, idx) => {
                        const isChecked = selectedModels[opt.modelId] !== false;
                        return (
                          <label
                            key={opt.modelId}
                            className={`flex items-center justify-between py-1.5 px-2 rounded-lg border text-xs cursor-pointer transition-colors select-none ${
                              isChecked
                                ? "border-blue-400 bg-blue-50/70 text-blue-950 font-semibold shadow-2xs"
                                : "border-slate-200 bg-white text-slate-400 font-medium hover:bg-slate-50"
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <div className="flex items-center gap-1">
                                <span className="text-[11px] font-medium text-slate-400 tabular-nums w-3.5">
                                  {idx + 1}.
                                </span>
                                <span className="text-xs font-semibold text-slate-800 truncate">{opt.modelName}</span>
                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                                  {opt.available} Avail
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-500 block font-normal truncate pl-4.5">
                                {opt.count} total in stock
                              </span>
                            </div>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                setSelectedModels((prev) => ({
                                  ...prev,
                                  [opt.modelId]: prev[opt.modelId] === false ? true : false,
                                }));
                                setCurrentPage(1);
                              }}
                              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5 cursor-pointer shrink-0"
                            />
                          </label>
                        );
                      })
                    )}
                  </div>

                  {/* Popover Footer */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-xs text-slate-500 font-normal">
                      {filteredVehicles.length} of {vehicles.length} vehicles visible
                    </span>
                    <button
                      type="button"
                      onClick={() => setFieldFiltersOpen(false)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs cursor-pointer shadow-2xs transition-all"
                    >
                      Done
                    </button>
                  </div>
                  </div>
                )}
              </div>
            </div>
        </div>

        {/* Active Filters Summary Pills (stable height prevents table jump) */}
        <div className="flex flex-wrap items-center gap-2 text-xs pt-1 min-h-[30px]">
          {hasActiveFilters ? (
            <>
              <span className="text-xs font-medium text-slate-500">
                Active:
              </span>

              {searchTerm && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                  Search: &quot;{searchTerm}&quot;
                  <X className="w-3 h-3 cursor-pointer hover:text-blue-900" onClick={() => handleSearchChange("")} />
                </span>
              )}

              {statusFilter !== "ALL" && statusFilter !== "TOTAL" && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium">
                  Status: {statusFilter === "SOLD" ? "Sold / Delivered" : statusFilter === "IN_TRANSIT" ? "In Transit" : statusFilter === "AVAILABLE" ? "Available" : statusFilter === "RESERVED" ? "Reserved" : statusFilter}
                  <X className="w-3 h-3 cursor-pointer hover:text-emerald-950" onClick={() => handleStatusChange("ALL")} />
                </span>
              )}

              {!isAllModelsSelected && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                  Series: {activeModelsCount}/{modelOptions.length}
                  <X
                    className="w-3 h-3 cursor-pointer hover:text-blue-900"
                    onClick={() => {
                      const allMods: Record<string, boolean> = {};
                      modelOptions.forEach((m) => (allMods[m.modelId] = true));
                      setSelectedModels(allMods);
                    }}
                  />
                </span>
              )}

              {activeFieldsCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                  Fields: {activeFieldsCount} visible
                  <X
                    className="w-3 h-3 cursor-pointer hover:text-blue-900"
                    onClick={() =>
                      setVisibleFields({ color: false, chassis: false, engine: false, key: false, battery: false })
                    }
                  />
                </span>
              )}

              {(startDate || endDate || datePreset !== "all") && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                  <Calendar className="w-3 h-3 text-blue-600" />
                  Date: {startDate && endDate ? `${startDate} → ${endDate}` : startDate ? `From ${startDate}` : endDate ? `To ${endDate}` : datePreset}
                  <X className="w-3 h-3 cursor-pointer hover:text-blue-900" onClick={() => applyDateRange("all", "", "")} />
                </span>
              )}

              <button
                type="button"
                onClick={handleResetAllFilters}
                className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline ml-1 cursor-pointer"
              >
                Reset All
              </button>
            </>
          ) : (
            <span className="text-xs text-slate-400">Showing all stock units</span>
          )}
        </div>
      </div>

      {/* Main Vehicle Table with Built-in Pagination */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="ipad-horizontal-table overflow-x-auto">
          <table className="w-full min-w-[720px] md:min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-600 [&>tr>th]:whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 text-center w-12 min-w-[48px] text-slate-500">S.No</th>
                <th className="py-3 px-4 min-w-[105px]">Status</th>
                <th className="py-3 px-4 min-w-[210px]">Model &amp; Variant</th>
                {visibleFields.color && <th className="py-3 px-4 min-w-[140px]">Color</th>}
                {visibleFields.chassis && <th className="py-3 px-4 min-w-[190px]">Chassis Number (VIN)</th>}
                {visibleFields.engine && <th className="py-3 px-4 min-w-[150px]">Engine Number</th>}
                <th className="py-3 px-4 min-w-[165px]">Yard Location / Bay</th>
                {visibleFields.key && <th className="py-3 px-4 min-w-[120px]">Key Number</th>}
                {visibleFields.battery && <th className="py-3 px-4 min-w-[130px]">Battery Number</th>}
                <th className="md:sticky md:right-0 md:z-10 bg-slate-50/80 py-3 px-4 min-w-[160px] text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedVehicles.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      5 +
                      (visibleFields.color ? 1 : 0) +
                      (visibleFields.chassis ? 1 : 0) +
                      (visibleFields.engine ? 1 : 0) +
                      (visibleFields.key ? 1 : 0) +
                      (visibleFields.battery ? 1 : 0)
                    }
                    className="py-12 text-center text-slate-400"
                  >
                    <Bike className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                    <p className="font-semibold text-sm text-slate-600">No vehicles match your search or filter.</p>
                    <p className="text-[13px] text-slate-400 mt-0.5">Try resetting the search bar, date filters, or branch selection.</p>
                  </td>
                </tr>
              ) : (
                paginatedVehicles.map((v, index) => {
                  const serialNumber = startIndex + index + 1;
                  const chassisTail = v.chassisNumber.slice(-6);
                  const chassisHead = v.chassisNumber.slice(0, -6);

                  return (
                    <tr
                      key={v.vehicleId}
                      className="hover:bg-blue-50/40 transition-colors group cursor-pointer"
                      onClick={() => onSelectVehicle(v)}
                    >
                      <td className="py-3.5 px-3 text-center text-xs tabular-nums font-medium text-slate-500 whitespace-nowrap">
                        {serialNumber}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isVehicleReturned(v)
                          ? getStatusBadge("RETURNED")
                          : isVehicleReserved(v)
                          ? getStatusBadge("RESERVED")
                          : getStatusBadge(v.status)}
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        <div>{v.modelName}</div>
                        <div className="text-xs font-normal text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="tabular-nums bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">{v.modelCode || "YAMAHA"}</span>
                          <span>•</span>
                          <span>₹{v.purchaseRate?.toLocaleString("en-IN")}</span>
                        </div>
                      </td>

                      {visibleFields.color && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-slate-300 shadow-2xs shrink-0"
                              style={{ backgroundColor: v.colorCode || "#64748b" }}
                            />
                            <span className="whitespace-nowrap font-medium text-slate-800">{v.colorName}</span>
                          </div>
                        </td>
                      )}

                      {visibleFields.chassis && (
                        <td className="py-3.5 px-4 tabular-nums font-semibold whitespace-nowrap text-[13px]">
                          <span className="text-slate-400 font-normal">{chassisHead}</span>
                          <span className="text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 font-bold">
                            {chassisTail}
                          </span>
                        </td>
                      )}

                      {visibleFields.engine && (
                        <td className="py-3.5 px-4 tabular-nums text-[13px] text-slate-600 whitespace-nowrap">
                          {v.engineNumber || "—"}
                        </td>
                      )}

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{v.locationName || "Main Showroom"}</div>
                        <div className="text-xs text-blue-600 tabular-nums font-medium">
                          {v.binCode || "BAY-01"}
                        </div>
                      </td>

                      {visibleFields.key && (
                        <td className="py-3.5 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                          <span className="bg-slate-100 px-2 py-0.5 rounded font-medium text-xs text-slate-800 border border-slate-200">
                            {v.keyNumber || "KY-01"}
                          </span>
                        </td>
                      )}

                      {visibleFields.battery && (
                        <td className="py-3.5 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                          <span className="bg-slate-100 px-2 py-0.5 rounded font-medium text-xs text-slate-800 border border-slate-200">
                            {v.batteryNumber || "EXIDE"}
                          </span>
                        </td>
                      )}

                      <td className="md:sticky md:right-0 md:z-10 bg-white py-3.5 px-4 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5">
                          {isVehicleFreeAvailable(v) && (
                            <button
                              type="button"
                              onClick={() => onOpenTransfer(v)}
                              className={`px-2.5 py-1 font-medium rounded-lg text-[13px] ${BUTTON_VARIANTS.secondary}`}
                              title="Transfer to Branch or Sub-Dealer"
                            >
                              Transfer
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              if (window.innerWidth < 768 || !onViewModelMaster) {
                                onSelectVehicle(v);
                              } else {
                                onViewModelMaster(v);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white font-medium rounded-lg text-[13px] border border-blue-200 hover:border-blue-600 transition-all cursor-pointer shadow-2xs group"
                            title="View Vehicle Details"
                          >
                            <Eye className="w-3.5 h-3.5 text-blue-600 group-hover:text-white transition-colors" />
                            <span>View</span>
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

        {/* Enhanced Interactive Pagination Bar */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 text-[13px] text-slate-600">
          {/* Left: Total counts & Page size selector */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3">
            <span>
              Showing <span className="font-semibold text-slate-900">{totalItems > 0 ? startIndex + 1 : 0}</span> to{" "}
              <span className="font-semibold text-slate-900">{endIndex}</span> of{" "}
              <span className="font-semibold text-slate-900">{totalItems}</span> vehicles
            </span>

            <div className="flex items-center gap-1.5 border-l border-slate-300 pl-3">
              <span className="text-xs text-slate-500">Rows:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-300 text-slate-800 font-semibold rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          {/* Right: Previous / Page Numbers / Next */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage <= 1}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium text-[13px] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>

            {/* Page Buttons */}
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => {
                if (
                  pageNum === 1 ||
                  pageNum === totalPages ||
                  (pageNum >= safeCurrentPage - 1 && pageNum <= safeCurrentPage + 1)
                ) {
                  return (
                    <button
                      key={pageNum}
                      onClick={() => setCurrentPage(pageNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        safeCurrentPage === pageNum
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                } else if (
                  pageNum === safeCurrentPage - 2 ||
                  pageNum === safeCurrentPage + 2
                ) {
                  return <span key={pageNum} className="text-slate-400 px-0.5">...</span>;
                }
                return null;
              })}
            </div>

            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage >= totalPages}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 font-medium text-[13px] hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
