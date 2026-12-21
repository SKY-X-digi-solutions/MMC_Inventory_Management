"use client";

import React, { useEffect, useMemo, useState } from "react";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import {
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Factory,
  GitBranch,
  History,
  ListFilter,
  PackageCheck,
  RefreshCw,
  Search,
  Truck,
} from "lucide-react";
import type { BranchVehicleDoc } from "@/features/branch-stock/branchStock.schema";
import {
  exportLifecycleTimelineCsv,
  exportLifecycleTimelineExcel,
  exportLifecycleTimelinePdf,
  exportNormalizedEventsCsv,
  exportNormalizedEventsExcel,
  exportNormalizedEventsPdf,
  formatAuditTimestamp,
  getStageStyle,
  normalizeChassisKey,
  useMovementAudit,
  VehicleLifecycleDrawer,
  type NormalizedAuditEvent,
  type VehicleLifecycleRecord,
} from "@/features/movement-audit";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import type { VehicleRecord } from "@/types/inventory";

interface MovementAuditDashboardViewProps {
  vehicles?: (VehicleRecord | BranchVehicleDoc)[];
}

type AuditViewMode = "timeline" | "events";
type DateRangeFilter = "ALL" | "TODAY" | "WEEK" | "MONTH" | "EXACT";
type LifecycleStageFilter =
  | "ALL"
  | "IN_YARD"
  | "PIPELINE"
  | "IN_TRANSIT"
  | "WITH_DEALER"
  | "DELIVERED"
  | "RTO_DONE"
  | "RTO_PENDING";

type EventTypeFilter =
  | "ALL"
  | "PURCHASE"
  | "TRANSFER_AND_RETURN"
  | "TRANSFER"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "DEALER_TRANSFER"
  | "RETURN"
  | "SALE_AND_CLOSURE"
  | "SALE_ALL"
  | "REGISTRATION_DONE"
  | "ADJUSTMENT";

function matchesDateFilter(
  dateKey: string,
  range: DateRangeFilter,
  exactDate: string
): boolean {
  if (range === "ALL") return true;
  if (!dateKey) return false;

  if (range === "EXACT") {
    return exactDate ? dateKey === exactDate : true;
  }

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  if (range === "TODAY") {
    return dateKey === todayStr;
  }
  if (range === "MONTH") {
    return dateKey.slice(0, 7) === todayStr.slice(0, 7);
  }
  if (range === "WEEK") {
    const dt = Date.parse(`${dateKey}T00:00:00`);
    const diffDays = (Date.now() - dt) / (1000 * 60 * 60 * 24);
    return diffDays >= -1 && diffDays <= 7;
  }
  return true;
}

function getLifecycleStatusBadge(lc: VehicleLifecycleRecord): {
  label: string;
  className: string;
} {
  if (lc.isRtoDone) {
    return {
      label: "Delivered · RTO Done",
      className: "bg-sky-50 text-sky-800 border-sky-200",
    };
  }
  if (lc.isDelivered) {
    return {
      label: "Sold / Delivered",
      className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    };
  }
  switch (lc.currentStatus) {
    case "IN_TRANSIT":
    case "TRANSFER_PENDING":
      return {
        label: "In Transit",
        className: "bg-violet-50 text-violet-700 border-violet-200",
      };
    case "WITH_DEALER":
      return {
        label: "With YBC Dealer",
        className: "bg-indigo-50 text-indigo-700 border-indigo-200",
      };
    case "RETURNED":
      return {
        label: "Returned to Yard",
        className: "bg-orange-50 text-orange-800 border-orange-200",
      };
    default:
      return {
        label: "Available in Stock",
        className: "bg-slate-100 text-slate-700 border-slate-200",
      };
  }
}

export const MovementAuditDashboardView: React.FC<MovementAuditDashboardViewProps> = ({
  vehicles,
}) => {
  const { events, lifecycles, isLoading, dbError, reload } = useMovementAudit(vehicles);

  const [viewMode, setViewMode] = useState<AuditViewMode>("timeline");
  const [searchTerm, setSearchTerm] = useState("");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("ALL");
  const [exactDate, setExactDate] = useState<string>(
    () => new Date().toISOString().split("T")[0]
  );
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleStageFilter>("ALL");
  const [eventTypeFilter, setEventTypeFilter] = useState<EventTypeFilter>("ALL");
  const [selectedChassisKey, setSelectedChassisKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  const lifecycleByChassis = useMemo(() => {
    const map = new Map<string, VehicleLifecycleRecord>();
    lifecycles.forEach((lc) => map.set(lc.vehicleKey, lc));
    return map;
  }, [lifecycles]);

  const activeDrawerLifecycle = useMemo(
    () => (selectedChassisKey ? lifecycleByChassis.get(selectedChassisKey) || null : null),
    [selectedChassisKey, lifecycleByChassis]
  );

  // KPI metrics across the full end-to-end dealership lifecycle
  const kpiStats = useMemo(() => {
    const totalVehicles = lifecycles.length;
    const purchasedCount = lifecycles.filter((l) => l.purchaseMilestone.completed).length;
    const transferredCount = lifecycles.filter((l) => l.transferCount > 0).length;
    const inPipelineCount = lifecycles.filter((l) => !l.isDelivered).length;
    const deliveredCount = lifecycles.filter((l) => l.isDelivered).length;
    const rtoDoneCount = lifecycles.filter((l) => l.isRtoDone).length;
    const inYardCount = lifecycles.filter(
      (l) => !l.isDelivered && l.currentStatus !== "IN_TRANSIT" && l.currentStatus !== "TRANSFER_PENDING" && l.currentStatus !== "WITH_DEALER"
    ).length;
    const inTransitCount = lifecycles.filter(
      (l) => l.currentStatus === "IN_TRANSIT" || l.currentStatus === "TRANSFER_PENDING"
    ).length;
    const withDealerCount = lifecycles.filter(
      (l) => !l.isDelivered && l.currentStatus === "WITH_DEALER"
    ).length;

    return {
      totalVehicles,
      purchasedCount,
      transferredCount,
      inPipelineCount,
      deliveredCount,
      rtoDoneCount,
      inYardCount,
      inTransitCount,
      withDealerCount,
    };
  }, [lifecycles]);

  // Event-level quick filter counts
  const eventCounts = useMemo(() => {
    return {
      all: events.length,
      purchase: events.filter((e) => e.category === "PURCHASE").length,
      transfer: events.filter((e) => e.category === "TRANSFER").length,
      returns: events.filter((e) => e.category === "RETURN").length,
      sale: events.filter((e) => e.category === "SALE").length,
      rto: events.filter((e) => e.category === "REGISTRATION").length,
      adjustment: events.filter((e) => e.category === "ADJUSTMENT").length,
    };
  }, [events]);

  // Filtered Vehicle Lifecycles (Start -> End Timeline tab)
  const filteredLifecycles = useMemo(() => {
    return lifecycles.filter((lc) => {
      if (lifecycleFilter === "IN_YARD") {
        if (
          lc.isDelivered ||
          lc.currentStatus === "IN_TRANSIT" ||
          lc.currentStatus === "TRANSFER_PENDING" ||
          lc.currentStatus === "WITH_DEALER"
        ) {
          return false;
        }
      } else if (lifecycleFilter === "PIPELINE") {
        if (
          lc.isDelivered ||
          (lc.currentStatus !== "IN_TRANSIT" &&
            lc.currentStatus !== "TRANSFER_PENDING" &&
            lc.currentStatus !== "WITH_DEALER")
        ) {
          return false;
        }
      } else if (lifecycleFilter === "IN_TRANSIT") {
        if (lc.currentStatus !== "IN_TRANSIT" && lc.currentStatus !== "TRANSFER_PENDING") {
          return false;
        }
      } else if (lifecycleFilter === "WITH_DEALER") {
        if (lc.isDelivered || lc.currentStatus !== "WITH_DEALER") return false;
      } else if (lifecycleFilter === "DELIVERED") {
        if (!lc.isDelivered) return false;
      } else if (lifecycleFilter === "RTO_DONE") {
        if (!lc.isRtoDone) return false;
      } else if (lifecycleFilter === "RTO_PENDING") {
        if (!lc.isDelivered || lc.isRtoDone) return false;
      }

      if (dateRange !== "ALL") {
        const hasEventInDateRange = lc.events.some((ev) =>
          matchesDateFilter(ev.dateKey, dateRange, exactDate)
        );
        if (!hasEventInDateRange) return false;
      }

      if (!searchTerm.trim()) return true;
      const eventText = lc.events
        .map((e) => `${e.shortLabel} ${e.fromLabel} ${e.toLabel} ${e.documentRefLabel} ${e.notes}`)
        .join(" ");

      return matchesFlexibleQuery(
        searchTerm,
        lc.chassisNumber,
        lc.engineNumber,
        lc.modelName,
        lc.modelCode,
        lc.colorName,
        lc.supplierInvoiceNo,
        lc.purchaseVoucherNo,
        lc.currentHolderLabel,
        lc.currentStatus,
        eventText
      );
    });
  }, [lifecycles, lifecycleFilter, dateRange, exactDate, searchTerm]);

  // Filtered Flat Event Ledger
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (eventTypeFilter === "PURCHASE" && ev.category !== "PURCHASE") return false;
      if (
        eventTypeFilter === "TRANSFER_AND_RETURN" &&
        ev.category !== "TRANSFER" &&
        ev.category !== "RETURN"
      ) {
        return false;
      }
      if (eventTypeFilter === "TRANSFER" && ev.category !== "TRANSFER") return false;
      if (eventTypeFilter === "RETURN" && ev.category !== "RETURN") return false;
      if (
        eventTypeFilter === "SALE_AND_CLOSURE" &&
        ev.category !== "SALE" &&
        ev.category !== "REGISTRATION" &&
        ev.category !== "ADJUSTMENT"
      ) {
        return false;
      }
      if (eventTypeFilter === "SALE_ALL" && ev.category !== "SALE") return false;
      if (
        (eventTypeFilter === "TRANSFER_OUT" ||
          eventTypeFilter === "TRANSFER_IN" ||
          eventTypeFilter === "DEALER_TRANSFER" ||
          eventTypeFilter === "REGISTRATION_DONE" ||
          eventTypeFilter === "ADJUSTMENT") &&
        ev.movementType !== eventTypeFilter
      ) {
        return false;
      }

      if (!matchesDateFilter(ev.dateKey, dateRange, exactDate)) return false;

      if (!searchTerm.trim()) return true;
      return matchesFlexibleQuery(
        searchTerm,
        ev.chassisNumber,
        ev.engineNumber,
        ev.modelName,
        ev.modelCode,
        ev.colorName,
        ev.shortLabel,
        ev.stageTitle,
        ev.fromLabel,
        ev.toLabel,
        ev.documentRefLabel,
        ev.referenceId,
        ev.notes,
        ev.operator
      );
    });
  }, [events, eventTypeFilter, dateRange, exactDate, searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewMode, searchTerm, dateRange, exactDate, lifecycleFilter, eventTypeFilter]);

  const activeItemsLength =
    viewMode === "timeline" ? filteredLifecycles.length : filteredEvents.length;
  const totalPages = Math.max(1, Math.ceil(activeItemsLength / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedLifecycles = useMemo(
    () =>
      filteredLifecycles.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredLifecycles, safePage, pageSize]
  );

  const paginatedEvents = useMemo(
    () => filteredEvents.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredEvents, safePage, pageSize]
  );

  const isAnyFilterActive =
    searchTerm.trim() !== "" ||
    dateRange !== "ALL" ||
    (viewMode === "timeline" ? lifecycleFilter !== "ALL" : eventTypeFilter !== "ALL");

  const resetFilters = () => {
    setSearchTerm("");
    setDateRange("ALL");
    setLifecycleFilter("ALL");
    setEventTypeFilter("ALL");
  };

  const openTimelineForChassis = (chassisNumber?: string) => {
    const key = normalizeChassisKey(chassisNumber);
    if (key && lifecycleByChassis.has(key)) {
      setSelectedChassisKey(key);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <PageHeading icon={DASHBOARD_PAGE_ICONS["movement-audit"]}>
              Stock Movement &amp; Vehicle Lifecycle Audit
            </PageHeading>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <GitBranch className="w-3.5 h-3.5" />
              Purchase to Delivery Timeline
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Full end-to-end audit log for every Yamaha unit — from Factory Purchase & Branch Inward through Stock Transfers & YBC Dealers up to Retail Sale & RTO Delivery.
          </p>
          {dbError && (
            <p className="text-xs text-rose-600 mt-1 font-medium">
              Live sync notice: {dbError}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* View Mode Toggle */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === "timeline"
                  ? "bg-white text-blue-700 shadow-xs border border-slate-200/70"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Lifecycle Timeline ({lifecycles.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("events")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                viewMode === "events"
                  ? "bg-white text-blue-700 shadow-xs border border-slate-200/70"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>All Events Ledger ({events.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => void reload()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer disabled:opacity-60"
            title="Refresh live audit trail"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-blue-600" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <ExportDropdown
            label="Report"
            onExportExcel={() =>
              viewMode === "timeline"
                ? exportLifecycleTimelineExcel(filteredLifecycles)
                : exportNormalizedEventsExcel(filteredEvents)
            }
            onExportCsv={() =>
              viewMode === "timeline"
                ? exportLifecycleTimelineCsv(filteredLifecycles)
                : exportNormalizedEventsCsv(filteredEvents)
            }
            onExportPdf={() =>
              viewMode === "timeline"
                ? exportLifecycleTimelinePdf(filteredLifecycles)
                : exportNormalizedEventsPdf(filteredEvents)
            }
          />
        </div>
      </div>

      {/* 4 KPI Cards — synchronized 1:1 with the active view so Card 2 + Card 3 + Card 4 = Card 1 */}
      {viewMode === "timeline" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setLifecycleFilter("ALL")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-blue-300 ${
              lifecycleFilter === "ALL"
                ? "border-blue-500 ring-2 ring-blue-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Tracked Vehicles
              </span>
              <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <GitBranch className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {kpiStats.totalVehicles}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {events.length} total chronological events logged
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLifecycleFilter("IN_YARD")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-amber-300 ${
              lifecycleFilter === "IN_YARD"
                ? "border-amber-500 ring-2 ring-amber-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                In Showroom Yard
              </span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Factory className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {kpiStats.inYardCount}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {kpiStats.purchasedCount} total purchased from Yamaha
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLifecycleFilter("PIPELINE")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-violet-300 ${
              lifecycleFilter === "PIPELINE" ||
              lifecycleFilter === "IN_TRANSIT" ||
              lifecycleFilter === "WITH_DEALER"
                ? "border-violet-500 ring-2 ring-violet-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                In Transit & YBC
              </span>
              <span className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {kpiStats.inTransitCount + kpiStats.withDealerCount}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {kpiStats.inTransitCount} in transit · {kpiStats.withDealerCount} with YBC ({kpiStats.transferredCount} moved)
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLifecycleFilter("DELIVERED")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-emerald-300 ${
              lifecycleFilter === "DELIVERED" ||
              lifecycleFilter === "RTO_DONE" ||
              lifecycleFilter === "RTO_PENDING"
                ? "border-emerald-500 ring-2 ring-emerald-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Sold & Delivered
              </span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <PackageCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {kpiStats.deliveredCount}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {kpiStats.rtoDoneCount} RTO done ·{" "}
              {Math.max(0, kpiStats.deliveredCount - kpiStats.rtoDoneCount)} RTO pending
            </div>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => setEventTypeFilter("ALL")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-blue-300 ${
              eventTypeFilter === "ALL"
                ? "border-blue-500 ring-2 ring-blue-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                All Logged Events
              </span>
              <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <History className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {eventCounts.all}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Across {kpiStats.totalVehicles} tracked vehicles
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEventTypeFilter("PURCHASE")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-amber-300 ${
              eventTypeFilter === "PURCHASE"
                ? "border-amber-500 ring-2 ring-amber-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Purchase Events
              </span>
              <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <Factory className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {eventCounts.purchase}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Yamaha plant inward receipts
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEventTypeFilter("TRANSFER_AND_RETURN")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-violet-300 ${
              eventTypeFilter === "TRANSFER_AND_RETURN" ||
              eventTypeFilter === "TRANSFER" ||
              eventTypeFilter === "TRANSFER_OUT" ||
              eventTypeFilter === "TRANSFER_IN" ||
              eventTypeFilter === "DEALER_TRANSFER" ||
              eventTypeFilter === "RETURN"
                ? "border-violet-500 ring-2 ring-violet-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Transfers & Returns
              </span>
              <span className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                <Truck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {eventCounts.transfer + eventCounts.returns}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {eventCounts.transfer} transfers · {eventCounts.returns} returns
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEventTypeFilter("SALE_AND_CLOSURE")}
            className={`text-left bg-white rounded-2xl border p-4 shadow-2xs transition-all cursor-pointer hover:border-emerald-300 ${
              eventTypeFilter === "SALE_AND_CLOSURE" ||
              eventTypeFilter === "SALE_ALL" ||
              eventTypeFilter === "REGISTRATION_DONE" ||
              eventTypeFilter === "ADJUSTMENT"
                ? "border-emerald-500 ring-2 ring-emerald-100"
                : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                Sales, RTO & Adj.
              </span>
              <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <PackageCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {eventCounts.sale + eventCounts.rto + eventCounts.adjustment}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {eventCounts.sale} sales · {eventCounts.rto} RTO · {eventCounts.adjustment} adj
            </div>
          </button>
        </div>
      )}

      {/* Filters & Quick Chips Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Chassis No (VIN), Engine, Model, Challan, Dealer, Customer..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-500"
            />
          </div>

          {/* Date Range */}
          <div className="md:col-span-3 flex items-center gap-2">
            <div className="relative flex-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-none focus:bg-white focus:border-blue-500"
              >
                <option value="ALL">All Time</option>
                <option value="TODAY">Today</option>
                <option value="WEEK">Last 7 Days</option>
                <option value="MONTH">This Month</option>
                <option value="EXACT">Specific Date</option>
              </select>
            </div>
            {dateRange === "EXACT" && (
              <input
                type="date"
                value={exactDate}
                onChange={(e) => setExactDate(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-blue-500"
              />
            )}
          </div>

          {/* Stage / Event Type Dropdown */}
          <div className="md:col-span-3 relative">
            <ListFilter className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            {viewMode === "timeline" ? (
              <select
                value={lifecycleFilter}
                onChange={(e) =>
                  setLifecycleFilter(e.target.value as LifecycleStageFilter)
                }
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-none focus:bg-white focus:border-blue-500"
              >
                <option value="ALL">All Lifecycle Stages</option>
                <option value="IN_YARD">At Showroom Yard ({kpiStats.inYardCount})</option>
                <option value="PIPELINE">In Transit & YBC ({kpiStats.inTransitCount + kpiStats.withDealerCount})</option>
                <option value="IN_TRANSIT">In Transit Only ({kpiStats.inTransitCount})</option>
                <option value="WITH_DEALER">With YBC Sub-Dealer ({kpiStats.withDealerCount})</option>
                <option value="DELIVERED">Sold & Delivered ({kpiStats.deliveredCount})</option>
                <option value="RTO_DONE">RTO Completed ({kpiStats.rtoDoneCount})</option>
                <option value="RTO_PENDING">
                  RTO Pending ({Math.max(0, kpiStats.deliveredCount - kpiStats.rtoDoneCount)})
                </option>
              </select>
            ) : (
              <select
                value={eventTypeFilter}
                onChange={(e) => setEventTypeFilter(e.target.value as EventTypeFilter)}
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 font-medium focus:outline-none focus:bg-white focus:border-blue-500"
              >
                <option value="ALL">All Event Types ({eventCounts.all})</option>
                <option value="PURCHASE">PURCHASE (Yamaha Inward · {eventCounts.purchase})</option>
                <option value="TRANSFER_AND_RETURN">
                  TRANSFERS & RETURNS ({eventCounts.transfer + eventCounts.returns})
                </option>
                <option value="TRANSFER_OUT">TRANSFER_OUT (Branch Dispatch)</option>
                <option value="TRANSFER_IN">TRANSFER_IN (Branch Receipt)</option>
                <option value="DEALER_TRANSFER">DEALER_TRANSFER (YBC Dispatch)</option>
                <option value="RETURN">RETURNS (YBC / Branch Return · {eventCounts.returns})</option>
                <option value="SALE_AND_CLOSURE">
                  SALES, RTO & ADJ. ({eventCounts.sale + eventCounts.rto + eventCounts.adjustment})
                </option>
                <option value="SALE_ALL">SALE / DELIVERY (Customer Sale · {eventCounts.sale})</option>
                <option value="REGISTRATION_DONE">REGISTRATION_DONE (RTO · {eventCounts.rto})</option>
                <option value="ADJUSTMENT">ADJUSTMENT ({eventCounts.adjustment})</option>
              </select>
            )}
          </div>

          <div className="md:col-span-1 flex items-center justify-end">
            {isAnyFilterActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="w-full py-2 px-3 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Quick Filter Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-xs font-medium text-slate-500 mr-1">Quick Filter:</span>
          {viewMode === "timeline" ? (
            <>
              {(
                [
                  { id: "ALL", label: "All Bikes", count: kpiStats.totalVehicles },
                  { id: "IN_YARD", label: "In Yard", count: kpiStats.inYardCount },
                  { id: "IN_TRANSIT", label: "In Transit", count: kpiStats.inTransitCount },
                  { id: "WITH_DEALER", label: "With YBC", count: kpiStats.withDealerCount },
                  { id: "DELIVERED", label: "Delivered", count: kpiStats.deliveredCount },
                  {
                    id: "RTO_PENDING",
                    label: "RTO Pending",
                    count: Math.max(0, kpiStats.deliveredCount - kpiStats.rtoDoneCount),
                  },
                ] as { id: LifecycleStageFilter; label: string; count: number }[]
              ).map((chip) => {
                const active = lifecycleFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setLifecycleFilter(chip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${
                        active ? "bg-blue-500/70 text-white" : "bg-white text-slate-700 border border-slate-200"
                      }`}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </>
          ) : (
            <>
              {(
                [
                  { id: "ALL", label: "All Events", count: eventCounts.all },
                  { id: "PURCHASE", label: "Purchases", count: eventCounts.purchase },
                  { id: "TRANSFER", label: "Transfers", count: eventCounts.transfer },
                  { id: "RETURN", label: "Returns", count: eventCounts.returns },
                  { id: "SALE_ALL", label: "Sales & Delivery", count: eventCounts.sale },
                  { id: "REGISTRATION_DONE", label: "RTO Done", count: eventCounts.rto },
                  { id: "ADJUSTMENT", label: "Adjustments", count: eventCounts.adjustment },
                ] as { id: EventTypeFilter; label: string; count: number }[]
              ).map((chip) => {
                const active = eventTypeFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setEventTypeFilter(chip.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${
                        active ? "bg-blue-500/70 text-white" : "bg-white text-slate-700 border border-slate-200"
                      }`}
                    >
                      {chip.count}
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </div>
      </div>

      {/* Main Content Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600 font-medium">
            {viewMode === "timeline" ? (
              <>
                Showing{" "}
                <strong className="text-slate-900">
                  {filteredLifecycles.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
                </strong>{" "}
                to{" "}
                <strong className="text-slate-900">
                  {Math.min(safePage * pageSize, filteredLifecycles.length)}
                </strong>{" "}
                of <strong className="text-slate-900">{filteredLifecycles.length}</strong> tracked
                bikes · Click any row for step-by-step full timeline
              </>
            ) : (
              <>
                Showing{" "}
                <strong className="text-slate-900">
                  {filteredEvents.length === 0 ? 0 : (safePage - 1) * pageSize + 1}
                </strong>{" "}
                to{" "}
                <strong className="text-slate-900">
                  {Math.min(safePage * pageSize, filteredEvents.length)}
                </strong>{" "}
                of <strong className="text-slate-900">{filteredEvents.length}</strong> chronological
                events · Click any row to open that bike&apos;s full timeline
              </>
            )}
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
            Live Firestore Lifecycle Ledger
          </span>
        </div>

        {viewMode === "timeline" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 text-center w-12">S.No</th>
                  <th className="py-3 px-3">Chassis No (VIN) & Model</th>
                  <th className="py-3 px-3 min-w-[390px]">
                    Journey Timeline (Yamaha Purchase &rarr; Transfers / YBC &rarr; Delivery & RTO)
                  </th>
                  <th className="py-3 px-3">Current Status & Holder</th>
                  <th className="py-3 px-3">Steps / Updated</th>
                  <th className="py-3 px-3 text-right">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedLifecycles.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      {isLoading
                        ? "Loading live vehicle lifecycle timelines from Firestore..."
                        : "No vehicles match the active search or stage filter."}
                    </td>
                  </tr>
                ) : (
                  paginatedLifecycles.map((lc, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const badge = getLifecycleStatusBadge(lc);
                    return (
                      <tr
                        key={lc.vehicleKey}
                        onClick={() => setSelectedChassisKey(lc.vehicleKey)}
                        className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 px-3 text-center text-slate-500 font-medium tabular-nums">
                          {rowNo}
                        </td>

                        {/* Identity */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 text-[13px] group-hover:text-blue-700 transition-colors">
                            {lc.chassisNumber}
                          </div>
                          <div className="text-xs font-semibold text-slate-700 mt-0.5 truncate max-w-[230px]">
                            {lc.modelName}
                            {lc.colorName ? ` · ${lc.colorName}` : ""}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {lc.engineNumber ? `Eng: ${lc.engineNumber}` : lc.purchaseVoucherNo || "Yamaha Unit"}
                          </div>
                        </td>

                        {/* Compact Horizontal Start-to-End Timeline Track */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-center gap-1.5 min-w-[380px]">
                            {/* Node 1: Purchase */}
                            <div className="flex-1 min-w-0 bg-amber-50/80 border border-amber-200/80 rounded-xl px-2.5 py-1.5">
                              <div className="flex items-center gap-1 text-[11px] font-bold text-amber-900">
                                <Factory className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="truncate">Purchase</span>
                              </div>
                              <div className="text-[10px] text-amber-800/90 truncate mt-0.5">
                                {lc.purchaseDate || "Inwarded"} · {lc.purchaseMilestone.sublabel}
                              </div>
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Node 2: Moves / YBC */}
                            <div
                              className={`flex-1 min-w-0 rounded-xl px-2.5 py-1.5 border ${
                                lc.transferCount > 0 || lc.returnCount > 0
                                  ? "bg-indigo-50/80 border-indigo-200/80"
                                  : "bg-slate-50 border-slate-200/80"
                              }`}
                            >
                              <div className="flex items-center gap-1 text-[11px] font-bold text-slate-800">
                                <Building2 className="w-3 h-3 text-indigo-600 shrink-0" />
                                <span className="truncate">
                                  {lc.movementMilestone.label}
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-600 truncate mt-0.5">
                                {lc.movementMilestone.sublabel}
                              </div>
                            </div>

                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                            {/* Node 3: Sale / Delivery & RTO */}
                            <div
                              className={`flex-1 min-w-0 rounded-xl px-2.5 py-1.5 border ${
                                lc.isDelivered
                                  ? "bg-emerald-50/80 border-emerald-200/80"
                                  : "bg-slate-50 border-dashed border-slate-300"
                              }`}
                            >
                              <div
                                className={`flex items-center gap-1 text-[11px] font-bold ${
                                  lc.isDelivered ? "text-emerald-900" : "text-slate-600"
                                }`}
                              >
                                {lc.isDelivered ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                )}
                                <span className="truncate">
                                  {lc.isRtoDone
                                    ? "Delivered · RTO"
                                    : lc.isDelivered
                                    ? "Sold / Delivered"
                                    : "Pending Sale"}
                                </span>
                              </div>
                              <div
                                className={`text-[10px] truncate mt-0.5 ${
                                  lc.isDelivered ? "text-emerald-800" : "text-slate-500"
                                }`}
                              >
                                {lc.isDelivered
                                  ? `${lc.deliveredDate || "Sold"} · ${lc.saleMilestone.sublabel}`
                                  : lc.deliveryRtoMilestone.sublabel}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Current Status */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <div className="text-xs text-slate-600 font-medium mt-1 truncate max-w-[180px]">
                            {lc.currentHolderLabel}
                          </div>
                        </td>

                        {/* Events & Latest Timestamp */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px] tabular-nums">
                            {lc.events.length} Step{lc.events.length > 1 ? "s" : ""}
                          </span>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-1">
                            {formatAuditTimestamp(lc.lastActivityAt)}
                          </div>
                        </td>

                        {/* Open Drawer Button */}
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedChassisKey(lc.vehicleKey);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 hover:border-blue-600 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <span>Full Timeline</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3 text-center w-12">S.No</th>
                  <th className="py-3 px-3">Event Type</th>
                  <th className="py-3 px-3">Chassis No (VIN)</th>
                  <th className="py-3 px-3">Movement Trail</th>
                  <th className="py-3 px-3">Reference</th>
                  <th className="py-3 px-3">Notes / Reason</th>
                  <th className="py-3 px-3">Operator</th>
                  <th className="py-3 px-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedEvents.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      {isLoading
                        ? "Syncing live stock movements from Firestore..."
                        : "No stock movement events match your current filters."}
                    </td>
                  </tr>
                ) : (
                  paginatedEvents.map((ev: NormalizedAuditEvent, idx) => {
                    const rowNo = (safePage - 1) * pageSize + idx + 1;
                    const style = getStageStyle(ev.movementType);
                    return (
                      <tr
                        key={ev.movementId}
                        onClick={() => openTimelineForChassis(ev.chassisNumber)}
                        className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-3 text-center text-slate-500 font-medium tabular-nums">
                          {rowNo}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${style.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dotClass}`} />
                            {ev.shortLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                            {ev.chassisNumber}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                            {ev.modelName}
                            {ev.colorName ? ` · ${ev.colorName}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 text-xs">
                            <span className="font-medium text-slate-600">
                              {ev.fromLabel}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            <span className="font-semibold text-slate-900">
                              {ev.toLabel}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap font-mono font-semibold text-blue-700">
                          {ev.documentRefLabel}
                        </td>
                        <td className="py-3 px-3 max-w-[260px]">
                          <p className="text-slate-600 truncate" title={ev.notes}>
                            {ev.notes}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-700 font-medium">
                          {ev.operator}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-500 tabular-nums">
                          {formatAuditTimestamp(ev.timestamp)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          currentPage={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={activeItemsLength}
          itemLabel={viewMode === "timeline" ? "vehicles" : "events"}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Start-to-End Chronological Bike Journey Drawer */}
      <VehicleLifecycleDrawer
        lifecycle={activeDrawerLifecycle}
        onClose={() => setSelectedChassisKey(null)}
      />
    </div>
  );
};
