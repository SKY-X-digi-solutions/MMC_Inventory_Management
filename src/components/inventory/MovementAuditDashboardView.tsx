"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { DASHBOARD_PAGE_ICONS, PageHeading } from "@/shared/ui/PageHeading";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Factory,
  GitBranch,
  History,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
  X,
} from "lucide-react";
import { CheckboxDropdown } from "@/components/ui/CheckboxDropdown";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import {
  DateRangeFilterPopover,
  type DatePresetId,
} from "@/components/ui/DateRangeFilterPopover";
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
import {
  BUTTON_VARIANTS,
  FILTER_TAB_BUTTON,
} from "@/shared/ui/buttonStyles";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { PaginationBar } from "@/shared/ui/PaginationBar";
import { matchesFlexibleQuery } from "@/shared/utils/search";
import type { VehicleRecord } from "@/types/inventory";

interface MovementAuditDashboardViewProps {
  vehicles?: (VehicleRecord | BranchVehicleDoc)[];
}

type AuditViewMode = "timeline" | "events";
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

type TimelineOptionalField = "MODEL_COLOR" | "ENGINE_NO" | "HOLDER" | "STEPS_UPDATED";
type EventOptionalField = "MODEL_COLOR" | "ENGINE_NO" | "REFERENCE" | "NOTES" | "OPERATOR";

const TIMELINE_FIELD_OPTIONS: { value: TimelineOptionalField; label: string }[] = [
  { value: "MODEL_COLOR", label: "Model & Color" },
  { value: "ENGINE_NO", label: "Engine No" },
  { value: "HOLDER", label: "Holder / Location" },
  { value: "STEPS_UPDATED", label: "Steps / Updated" },
];

const EVENT_FIELD_OPTIONS: { value: EventOptionalField; label: string }[] = [
  { value: "MODEL_COLOR", label: "Model & Color" },
  { value: "ENGINE_NO", label: "Engine No" },
  { value: "REFERENCE", label: "Reference" },
  { value: "NOTES", label: "Notes / Reason" },
  { value: "OPERATOR", label: "Operator" },
];

function buildAuditSearchPlaceholder(
  viewMode: AuditViewMode,
  timelineFields: TimelineOptionalField[],
  eventFields: EventOptionalField[]
): string {
  if (viewMode === "timeline" && timelineFields.length > 0) {
    const labels = timelineFields.map(
      (f) => TIMELINE_FIELD_OPTIONS.find((opt) => opt.value === f)?.label || f
    );
    return `Search by ${labels.join(", ")}...`;
  }
  if (viewMode === "events" && eventFields.length > 0) {
    const labels = eventFields.map(
      (f) => EVENT_FIELD_OPTIONS.find((opt) => opt.value === f)?.label || f
    );
    return `Search by ${labels.join(", ")}...`;
  }
  return "Search Chassis No (VIN), Engine, Model, Challan, Dealer, Customer...";
}

function matchesDateRange(
  dateKey: string,
  preset: DatePresetId,
  startDate: string,
  endDate: string
): boolean {
  if (preset === "all" && !startDate && !endDate) return true;
  if (!dateKey) return false;
  if (startDate && dateKey < startDate) return false;
  if (endDate && dateKey > endDate) return false;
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
  const [datePreset, setDatePreset] = useState<DatePresetId>("all");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [lifecycleFilter, setLifecycleFilter] = useState<LifecycleStageFilter>("ALL");
  const [eventTypeFilter, setEventTypeFilter] = useState<EventTypeFilter>("ALL");
  const [timelineFields, setTimelineFields] = useState<TimelineOptionalField[]>([]);
  const [eventFields, setEventFields] = useState<EventOptionalField[]>([]);
  const [selectedChassisKey, setSelectedChassisKey] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const rootRef = useRef<HTMLDivElement>(null);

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

      if (datePreset !== "all" || startDate || endDate) {
        const hasEventInDateRange = lc.events.some((ev) =>
          matchesDateRange(ev.dateKey, datePreset, startDate, endDate)
        );
        if (!hasEventInDateRange) return false;
      }

      if (!searchTerm.trim()) return true;

      if (timelineFields.length > 0) {
        const selectedValues: (string | number | undefined | null)[] = [];
        if (timelineFields.includes("MODEL_COLOR")) {
          selectedValues.push(lc.modelName, lc.modelCode, lc.colorName);
        }
        if (timelineFields.includes("ENGINE_NO")) {
          selectedValues.push(lc.engineNumber);
        }
        if (timelineFields.includes("HOLDER")) {
          selectedValues.push(lc.currentHolderLabel);
        }
        if (timelineFields.includes("STEPS_UPDATED")) {
          selectedValues.push(
            `${lc.events.length} step`,
            `${lc.events.length} steps`,
            formatAuditTimestamp(lc.lastActivityAt)
          );
        }
        return matchesFlexibleQuery(searchTerm, ...selectedValues);
      }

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
  }, [lifecycles, lifecycleFilter, datePreset, startDate, endDate, searchTerm, timelineFields]);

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

      if (!matchesDateRange(ev.dateKey, datePreset, startDate, endDate)) return false;

      if (!searchTerm.trim()) return true;

      if (eventFields.length > 0) {
        const selectedValues: (string | number | undefined | null)[] = [];
        if (eventFields.includes("MODEL_COLOR")) {
          selectedValues.push(ev.modelName, ev.modelCode, ev.colorName);
        }
        if (eventFields.includes("ENGINE_NO")) {
          selectedValues.push(ev.engineNumber);
        }
        if (eventFields.includes("REFERENCE")) {
          selectedValues.push(ev.documentRefLabel, ev.referenceId);
        }
        if (eventFields.includes("NOTES")) {
          selectedValues.push(ev.notes);
        }
        if (eventFields.includes("OPERATOR")) {
          selectedValues.push(ev.operator);
        }
        return matchesFlexibleQuery(searchTerm, ...selectedValues);
      }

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
  }, [events, eventTypeFilter, datePreset, startDate, endDate, searchTerm, eventFields]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    viewMode,
    searchTerm,
    datePreset,
    startDate,
    endDate,
    lifecycleFilter,
    eventTypeFilter,
    timelineFields,
    eventFields,
  ]);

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

  const isDateAll = datePreset === "all" && !startDate && !endDate;
  const activeFieldCount =
    viewMode === "timeline" ? timelineFields.length : eventFields.length;
  const isAnyFilterActive =
    searchTerm.trim() !== "" ||
    !isDateAll ||
    activeFieldCount > 0 ||
    (viewMode === "timeline" ? lifecycleFilter !== "ALL" : eventTypeFilter !== "ALL");

  const resetFilters = () => {
    setSearchTerm("");
    setDatePreset("all");
    setStartDate("");
    setEndDate("");
    setLifecycleFilter("ALL");
    setEventTypeFilter("ALL");
    setTimelineFields([]);
    setEventFields([]);
  };

  const showModelColorCol = timelineFields.includes("MODEL_COLOR");
  const showEngineNoCol = timelineFields.includes("ENGINE_NO");
  const showHolderCol = timelineFields.includes("HOLDER");
  const showStepsUpdatedCol = timelineFields.includes("STEPS_UPDATED");
  const timelineVisibleColCount =
    5 +
    (showModelColorCol ? 1 : 0) +
    (showEngineNoCol ? 1 : 0) +
    (showHolderCol ? 1 : 0) +
    (showStepsUpdatedCol ? 1 : 0);

  const showEventModelColorCol = eventFields.includes("MODEL_COLOR");
  const showEventEngineNoCol = eventFields.includes("ENGINE_NO");
  const showEventRefCol = eventFields.includes("REFERENCE");
  const showEventNotesCol = eventFields.includes("NOTES");
  const showEventOperatorCol = eventFields.includes("OPERATOR");
  const eventVisibleColCount =
    5 +
    (showEventModelColorCol ? 1 : 0) +
    (showEventEngineNoCol ? 1 : 0) +
    (showEventRefCol ? 1 : 0) +
    (showEventNotesCol ? 1 : 0) +
    (showEventOperatorCol ? 1 : 0);

  const openTimelineForChassis = (chassisNumber?: string) => {
    const key = normalizeChassisKey(chassisNumber);
    if (key && lifecycleByChassis.has(key)) {
      setSelectedChassisKey(key);
    }
  };

  const stageDropdownOptions = useMemo(
    () => [
      { value: "ALL", label: `All Bikes (${kpiStats.totalVehicles})` },
      { value: "IN_YARD", label: `In Yard (${kpiStats.inYardCount})` },
      {
        value: "PIPELINE",
        label: `In Transit & YBC (${kpiStats.inTransitCount + kpiStats.withDealerCount})`,
      },
      { value: "IN_TRANSIT", label: `In Transit (${kpiStats.inTransitCount})` },
      { value: "WITH_DEALER", label: `With YBC (${kpiStats.withDealerCount})` },
      { value: "DELIVERED", label: `Delivered (${kpiStats.deliveredCount})` },
      { value: "RTO_DONE", label: `RTO Done (${kpiStats.rtoDoneCount})` },
      {
        value: "RTO_PENDING",
        label: `RTO Pending (${Math.max(0, kpiStats.deliveredCount - kpiStats.rtoDoneCount)})`,
      },
    ],
    [kpiStats]
  );

  const eventDropdownOptions = useMemo(
    () => [
      { value: "ALL", label: `All Events (${eventCounts.all})` },
      { value: "PURCHASE", label: `Purchases (${eventCounts.purchase})` },
      {
        value: "TRANSFER_AND_RETURN",
        label: `Transfers & Returns (${eventCounts.transfer + eventCounts.returns})`,
      },
      { value: "TRANSFER", label: `Transfers (${eventCounts.transfer})` },
      { value: "TRANSFER_OUT", label: "Transfer Out" },
      { value: "TRANSFER_IN", label: "Transfer In" },
      { value: "DEALER_TRANSFER", label: "Dealer Transfer" },
      { value: "RETURN", label: `Returns (${eventCounts.returns})` },
      {
        value: "SALE_AND_CLOSURE",
        label: `Sales, RTO & Adj. (${eventCounts.sale + eventCounts.rto + eventCounts.adjustment})`,
      },
      { value: "SALE_ALL", label: `Sales (${eventCounts.sale})` },
      { value: "REGISTRATION_DONE", label: `RTO Done (${eventCounts.rto})` },
      { value: "ADJUSTMENT", label: `Adjustments (${eventCounts.adjustment})` },
    ],
    [eventCounts]
  );

  return (
    <div ref={rootRef} className="relative space-y-3.5 sm:space-y-4 font-sans" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-3.5 sm:space-y-4 pointer-events-none select-none"
            : "space-y-3.5 sm:space-y-4"
        }
      >
        {/* 1. Compact Header Bar */}
        <div className="dashboard-page-header mobile-single-row-header bg-white px-3.5 py-2.5 sm:px-5 sm:py-3 rounded-2xl border border-slate-200 shadow-xs flex flex-row items-center justify-between gap-2 sm:gap-3">
          <PageHeading
            icon={DASHBOARD_PAGE_ICONS["movement-audit"]}
            className="flex-1 min-w-0"
            headingClassName="text-[15px] sm:text-xl font-semibold leading-snug text-slate-900 tracking-tight truncate"
          >
            <span className="sm:hidden">Movement Audit</span>
            <span className="hidden sm:inline">Stock Movement &amp; Vehicle Lifecycle Audit</span>
          </PageHeading>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void reload()}
              disabled={isLoading}
              className={`h-10 px-3 sm:px-3.5 rounded-[10px] inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold whitespace-nowrap ${BUTTON_VARIANTS.secondary}`}
              title="Refresh live audit trail"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${isLoading ? "animate-spin text-blue-600" : "text-slate-600"}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <ExportDropdown
              label="Report"
              triggerClassName="h-10 px-3.5 rounded-[10px] text-[13px] font-semibold"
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

        {dbError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
            Live sync notice: {dbError}
          </div>
        )}

        {/* 2. Navigation Row (Individual Inventory Reports-style buttons) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("timeline")}
            aria-pressed={viewMode === "timeline"}
            className={`${FILTER_TAB_BUTTON.base} sm:h-10 sm:min-h-[40px] ${
              viewMode === "timeline" ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
            }`}
          >
            <GitBranch className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Lifecycle Timeline</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums leading-none ${
                viewMode === "timeline"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {lifecycles.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("events")}
            aria-pressed={viewMode === "events"}
            className={`${FILTER_TAB_BUTTON.base} sm:h-10 sm:min-h-[40px] ${
              viewMode === "events" ? FILTER_TAB_BUTTON.active : FILTER_TAB_BUTTON.inactive
            }`}
          >
            <History className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>All Events Ledger</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums leading-none ${
                viewMode === "events"
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {events.length}
            </span>
          </button>
        </div>

        {/* 3. Shared KPI Cards (2×2 mobile, 4×1 desktop, no descriptions below values) */}
        {viewMode === "timeline" ? (
          <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setLifecycleFilter("ALL")}
              aria-pressed={lifecycleFilter === "ALL"}
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                lifecycleFilter === "ALL"
                  ? "bg-blue-50/50 border-blue-400 ring-2 ring-blue-500/15"
                  : "bg-white border-slate-200 hover:border-blue-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-slate-600 leading-snug">
                  Tracked Vehicles
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    lifecycleFilter === "ALL"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white"
                  }`}
                >
                  <GitBranch className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {kpiStats.totalVehicles}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLifecycleFilter("IN_YARD")}
              aria-pressed={lifecycleFilter === "IN_YARD"}
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 ${
                lifecycleFilter === "IN_YARD"
                  ? "bg-amber-50/50 border-amber-400 ring-2 ring-amber-500/15"
                  : "bg-white border-amber-200/80 hover:border-amber-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-amber-700 leading-snug">
                  In Showroom Yard
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    lifecycleFilter === "IN_YARD"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white"
                  }`}
                >
                  <Factory className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-2 tabular-nums">
                {kpiStats.inYardCount}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLifecycleFilter("PIPELINE")}
              aria-pressed={
                lifecycleFilter === "PIPELINE" ||
                lifecycleFilter === "IN_TRANSIT" ||
                lifecycleFilter === "WITH_DEALER"
              }
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 ${
                lifecycleFilter === "PIPELINE" ||
                lifecycleFilter === "IN_TRANSIT" ||
                lifecycleFilter === "WITH_DEALER"
                  ? "bg-violet-50/50 border-violet-400 ring-2 ring-violet-500/15"
                  : "bg-white border-violet-200/80 hover:border-violet-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-violet-700 leading-snug">
                  In Transit &amp; YBC
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    lifecycleFilter === "PIPELINE" ||
                    lifecycleFilter === "IN_TRANSIT" ||
                    lifecycleFilter === "WITH_DEALER"
                      ? "bg-violet-600 text-white shadow-xs"
                      : "bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white"
                  }`}
                >
                  <Truck className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-violet-700 mt-2 tabular-nums">
                {kpiStats.inTransitCount + kpiStats.withDealerCount}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setLifecycleFilter("DELIVERED")}
              aria-pressed={
                lifecycleFilter === "DELIVERED" ||
                lifecycleFilter === "RTO_DONE" ||
                lifecycleFilter === "RTO_PENDING"
              }
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
                lifecycleFilter === "DELIVERED" ||
                lifecycleFilter === "RTO_DONE" ||
                lifecycleFilter === "RTO_PENDING"
                  ? "bg-emerald-50/50 border-emerald-400 ring-2 ring-emerald-500/15"
                  : "bg-white border-emerald-200/80 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-emerald-700 leading-snug">
                  Sold &amp; Delivered
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    lifecycleFilter === "DELIVERED" ||
                    lifecycleFilter === "RTO_DONE" ||
                    lifecycleFilter === "RTO_PENDING"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                  }`}
                >
                  <PackageCheck className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
                {kpiStats.deliveredCount}
              </div>
            </button>
          </div>
        ) : (
          <div className="dashboard-kpi-grid grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setEventTypeFilter("ALL")}
              aria-pressed={eventTypeFilter === "ALL"}
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                eventTypeFilter === "ALL"
                  ? "bg-blue-50/50 border-blue-400 ring-2 ring-blue-500/15"
                  : "bg-white border-slate-200 hover:border-blue-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-slate-600 leading-snug">
                  All Logged Events
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    eventTypeFilter === "ALL"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white"
                  }`}
                >
                  <History className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                {eventCounts.all}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEventTypeFilter("PURCHASE")}
              aria-pressed={eventTypeFilter === "PURCHASE"}
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 ${
                eventTypeFilter === "PURCHASE"
                  ? "bg-amber-50/50 border-amber-400 ring-2 ring-amber-500/15"
                  : "bg-white border-amber-200/80 hover:border-amber-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-amber-700 leading-snug">
                  Purchase Events
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    eventTypeFilter === "PURCHASE"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white"
                  }`}
                >
                  <Factory className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-amber-700 mt-2 tabular-nums">
                {eventCounts.purchase}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEventTypeFilter("TRANSFER_AND_RETURN")}
              aria-pressed={
                eventTypeFilter === "TRANSFER_AND_RETURN" ||
                eventTypeFilter === "TRANSFER" ||
                eventTypeFilter === "TRANSFER_OUT" ||
                eventTypeFilter === "TRANSFER_IN" ||
                eventTypeFilter === "DEALER_TRANSFER" ||
                eventTypeFilter === "RETURN"
              }
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 ${
                eventTypeFilter === "TRANSFER_AND_RETURN" ||
                eventTypeFilter === "TRANSFER" ||
                eventTypeFilter === "TRANSFER_OUT" ||
                eventTypeFilter === "TRANSFER_IN" ||
                eventTypeFilter === "DEALER_TRANSFER" ||
                eventTypeFilter === "RETURN"
                  ? "bg-violet-50/50 border-violet-400 ring-2 ring-violet-500/15"
                  : "bg-white border-violet-200/80 hover:border-violet-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-violet-700 leading-snug">
                  Transfers &amp; Returns
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    eventTypeFilter === "TRANSFER_AND_RETURN" ||
                    eventTypeFilter === "TRANSFER" ||
                    eventTypeFilter === "TRANSFER_OUT" ||
                    eventTypeFilter === "TRANSFER_IN" ||
                    eventTypeFilter === "DEALER_TRANSFER" ||
                    eventTypeFilter === "RETURN"
                      ? "bg-violet-600 text-white shadow-xs"
                      : "bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white"
                  }`}
                >
                  <Truck className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-violet-700 mt-2 tabular-nums">
                {eventCounts.transfer + eventCounts.returns}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setEventTypeFilter("SALE_AND_CLOSURE")}
              aria-pressed={
                eventTypeFilter === "SALE_AND_CLOSURE" ||
                eventTypeFilter === "SALE_ALL" ||
                eventTypeFilter === "REGISTRATION_DONE" ||
                eventTypeFilter === "ADJUSTMENT"
              }
              className={`group flex flex-col justify-between h-full min-h-[98px] text-left p-4 rounded-2xl border cursor-pointer shadow-xs select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
                eventTypeFilter === "SALE_AND_CLOSURE" ||
                eventTypeFilter === "SALE_ALL" ||
                eventTypeFilter === "REGISTRATION_DONE" ||
                eventTypeFilter === "ADJUSTMENT"
                  ? "bg-emerald-50/50 border-emerald-400 ring-2 ring-emerald-500/15"
                  : "bg-white border-emerald-200/80 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <span className="text-xs sm:text-[13px] font-semibold text-emerald-700 leading-snug">
                  Sales, RTO &amp; Adj.
                </span>
                <span
                  className={`p-2 rounded-lg shrink-0 transition-colors duration-200 ${
                    eventTypeFilter === "SALE_AND_CLOSURE" ||
                    eventTypeFilter === "SALE_ALL" ||
                    eventTypeFilter === "REGISTRATION_DONE" ||
                    eventTypeFilter === "ADJUSTMENT"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white"
                  }`}
                >
                  <PackageCheck className="w-4 h-4" />
                </span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
                {eventCounts.sale + eventCounts.rto + eventCounts.adjustment}
              </div>
            </button>
          </div>
        )}

        {/* 4. Filter Bar (Matching Purchase Voucher Single-Row Layout) */}
        <div className="movement-audit-filter-layout relative z-20 bg-white p-3 sm:p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-2.5">
          {/* Primary Dropdowns: Status & Date Filter */}
          <div className="movement-audit-filter-primary-row grid grid-cols-2 gap-1.5 sm:gap-2">
            {viewMode === "timeline" ? (
              <CustomDropdown
                value={lifecycleFilter}
                onChange={(v) => setLifecycleFilter(v as LifecycleStageFilter)}
                options={stageDropdownOptions}
                searchable={false}
                placement="down"
                ariaLabel="Filter by vehicle status"
              />
            ) : (
              <CustomDropdown
                value={eventTypeFilter}
                onChange={(v) => setEventTypeFilter(v as EventTypeFilter)}
                options={eventDropdownOptions}
                searchable={false}
                placement="down"
                ariaLabel="Filter by event type"
              />
            )}

            <div className="w-full min-w-0">
              <DateRangeFilterPopover
                fullWidth
                isAllSelected={isDateAll}
                startDate={startDate}
                endDate={endDate}
                popoverAlign="left"
                onApplyRange={(preset, fromIso, toIso) => {
                  setDatePreset(preset);
                  setStartDate(fromIso);
                  setEndDate(toIso);
                }}
                matchingLabel={`${activeItemsLength} ${
                  viewMode === "timeline" ? "vehicles" : "events"
                } matching`}
              />
            </div>
          </div>

          {/* Field Filters, Search Bar & Reset */}
          <div
            className={`movement-audit-filter-search-row pt-2 border-t border-slate-100 grid items-center gap-1.5 sm:flex sm:gap-2 ${
              isAnyFilterActive
                ? "grid-cols-[124px_minmax(0,1fr)_40px]"
                : "grid-cols-[124px_minmax(0,1fr)]"
            }`}
          >
            {viewMode === "timeline" ? (
              <CheckboxDropdown
                selectedValues={timelineFields}
                onChange={(next) =>
                  setTimelineFields(next as TimelineOptionalField[])
                }
                options={TIMELINE_FIELD_OPTIONS}
                placeholder="Field Filters"
                className="movement-audit-field-filter w-[124px] sm:w-48 shrink-0"
              />
            ) : (
              <CheckboxDropdown
                selectedValues={eventFields}
                onChange={(next) =>
                  setEventFields(next as EventOptionalField[])
                }
                options={EVENT_FIELD_OPTIONS}
                placeholder="Field Filters"
                className="movement-audit-field-filter w-[124px] sm:w-48 shrink-0"
              />
            )}

            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={buildAuditSearchPlaceholder(
                  viewMode,
                  timelineFields,
                  eventFields
                )}
                className="w-full h-10 pl-8.5 pr-8 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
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

            {isAnyFilterActive && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer sm:w-auto sm:px-3 whitespace-nowrap"
                aria-label="Reset filters"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* 5. Main Content Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
            <h3 className="text-sm sm:text-base font-semibold text-slate-900 flex items-center gap-2 min-w-0">
              {viewMode === "timeline" ? (
                <GitBranch className="w-4 h-4 text-blue-600 shrink-0" />
              ) : (
                <History className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span className="truncate">
                {viewMode === "timeline" ? (
                  <>
                    <span className="sm:hidden">Movement Audit ({filteredLifecycles.length})</span>
                    <span className="hidden sm:inline">
                      Movement Audit ({filteredLifecycles.length}
                      {isAnyFilterActive ? ` of ${lifecycles.length}` : ""})
                    </span>
                  </>
                ) : (
                  <>
                    <span className="sm:hidden">Movement Events ({filteredEvents.length})</span>
                    <span className="hidden sm:inline">
                      Movement Events ({filteredEvents.length}
                      {isAnyFilterActive ? ` of ${events.length}` : ""})
                    </span>
                  </>
                )}
              </span>
            </h3>
          </div>
          {viewMode === "timeline" ? (
            <div className="overflow-x-auto">
              <table
                className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                  timelineFields.length === 0
                    ? "min-w-[860px]"
                    : timelineFields.length === 1
                    ? "min-w-[1020px]"
                    : timelineFields.length === 2
                    ? "min-w-[1180px]"
                    : timelineFields.length === 3
                    ? "min-w-[1340px]"
                    : "min-w-[1500px]"
                }`}
              >
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 whitespace-nowrap">
                    <th className="py-3 px-3 text-center w-14 min-w-[52px]">S.No</th>
                    <th className="py-3 px-4">Chassis No (VIN)</th>
                    {showModelColorCol && (
                      <th className="py-3 px-4">Model &amp; Color</th>
                    )}
                    {showEngineNoCol && (
                      <th className="py-3 px-4">Engine No</th>
                    )}
                    <th className="py-3 px-4">
                      Journey Timeline (Purchase &rarr; Transfers / YBC &rarr; Delivery &amp; RTO)
                    </th>
                    <th className="py-3 px-4">Current Status</th>
                    {showHolderCol && (
                      <th className="py-3 px-4">Holder / Location</th>
                    )}
                    {showStepsUpdatedCol && (
                      <th className="py-3 px-4">Steps / Updated</th>
                    )}
                    <th className="py-3 px-4 text-right">Timeline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedLifecycles.length === 0 ? (
                    <tr>
                      <td
                        colSpan={timelineVisibleColCount}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No vehicles match the active search or stage filter.
                      </td>
                    </tr>
                  ) : (
                    paginatedLifecycles.map((lc, idx) => {
                      const rowNo = (safePage - 1) * pageSize + idx + 1;
                      const badge = getLifecycleStatusBadge(lc);
                      const modelColorLabel = `${lc.modelName}${
                        lc.colorName ? ` · ${lc.colorName}` : ""
                      }`;
                      return (
                        <tr
                          key={lc.vehicleKey}
                          onClick={() => setSelectedChassisKey(lc.vehicleKey)}
                          className="hover:bg-blue-50/40 transition-colors cursor-pointer group whitespace-nowrap"
                        >
                          <td className="py-3 px-3 text-center text-slate-500 font-medium tabular-nums whitespace-nowrap">
                            {rowNo}
                          </td>

                          {/* Chassis No (VIN) — Single Line */}
                          <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-900 text-[13px] tabular-nums group-hover:text-blue-700 transition-colors">
                            {lc.chassisNumber}
                          </td>

                          {/* Model & Color (Optional Field Filter — Single Line) */}
                          {showModelColorCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-700">
                              {modelColorLabel}
                            </td>
                          )}

                          {/* Engine No (Optional Field Filter — Single Line) */}
                          {showEngineNoCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-600 tabular-nums">
                              {lc.engineNumber || "—"}
                            </td>
                          )}

                          {/* Single-Line Horizontal Start-to-End Timeline Track */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                              {/* Node 1: Purchase */}
                              <span
                                title={`Purchase · ${lc.purchaseDate || "Inwarded"} · ${lc.purchaseMilestone.sublabel}`}
                                className="inline-flex items-center gap-1.5 bg-amber-50/80 border border-amber-200/80 rounded-lg px-2.5 py-1 text-[11px] whitespace-nowrap"
                              >
                                <Factory className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="font-semibold text-amber-900">Purchase</span>
                                <span className="text-amber-800/80 tabular-nums">
                                  · {lc.purchaseDate || "Inwarded"}
                                </span>
                              </span>

                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />

                              {/* Node 2: Moves / YBC */}
                              <span
                                title={`${lc.movementMilestone.label} · ${lc.movementMilestone.sublabel}`}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 border text-[11px] whitespace-nowrap ${
                                  lc.transferCount > 0 || lc.returnCount > 0
                                    ? "bg-indigo-50/80 border-indigo-200/80 text-indigo-900"
                                    : "bg-slate-50 border-slate-200/80 text-slate-700"
                                }`}
                              >
                                <Building2 className="w-3 h-3 text-indigo-600 shrink-0" />
                                <span className="font-semibold">{lc.movementMilestone.label}</span>
                              </span>

                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />

                              {/* Node 3: Sale / Delivery & RTO */}
                              <span
                                title={
                                  lc.isDelivered
                                    ? `${lc.deliveredDate || "Sold"} · ${lc.saleMilestone.sublabel}`
                                    : lc.deliveryRtoMilestone.sublabel
                                }
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 border text-[11px] whitespace-nowrap ${
                                  lc.isDelivered
                                    ? "bg-emerald-50/80 border-emerald-200/80 text-emerald-900"
                                    : "bg-slate-50 border-dashed border-slate-300 text-slate-600"
                                }`}
                              >
                                {lc.isDelivered ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                ) : (
                                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                )}
                                <span className="font-semibold">
                                  {lc.isRtoDone
                                    ? "Delivered · RTO"
                                    : lc.isDelivered
                                    ? "Sold / Delivered"
                                    : "Pending Sale"}
                                </span>
                              </span>
                            </div>
                          </td>

                          {/* Current Status (Always Visible — Single Line) */}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>

                          {/* Holder / Location (Optional Field Filter — Single Line) */}
                          {showHolderCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-600">
                              {lc.currentHolderLabel || "—"}
                            </td>
                          )}

                          {/* Steps / Updated (Optional Field Filter — Single Line) */}
                          {showStepsUpdatedCol && (
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="inline-flex items-center gap-2 whitespace-nowrap">
                                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px] tabular-nums whitespace-nowrap">
                                  {lc.events.length} Step{lc.events.length > 1 ? "s" : ""}
                                </span>
                                <span className="text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                                  {formatAuditTimestamp(lc.lastActivityAt)}
                                </span>
                              </div>
                            </td>
                          )}

                          {/* Open Drawer Button */}
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedChassisKey(lc.vehicleKey);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[9px] bg-[#EFF6FF] hover:bg-blue-600 text-[#2563EB] hover:text-white border border-blue-200/90 hover:border-blue-600 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <span>Full Timeline</span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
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
              <table
                className={`w-full text-left border-collapse text-xs sm:text-[13px] ${
                  eventFields.length === 0
                    ? "min-w-[780px]"
                    : eventFields.length === 1
                    ? "min-w-[960px]"
                    : eventFields.length === 2
                    ? "min-w-[1120px]"
                    : "min-w-[1280px]"
                }`}
              >
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 whitespace-nowrap">
                    <th className="py-3 px-3 text-center w-14 min-w-[52px]">S.No</th>
                    <th className="py-3 px-4">Event Type</th>
                    <th className="py-3 px-4">Chassis No (VIN)</th>
                    {showEventModelColorCol && (
                      <th className="py-3 px-4">Model &amp; Color</th>
                    )}
                    {showEventEngineNoCol && (
                      <th className="py-3 px-4">Engine No</th>
                    )}
                    <th className="py-3 px-4">Movement Trail</th>
                    {showEventRefCol && (
                      <th className="py-3 px-4">Reference</th>
                    )}
                    {showEventNotesCol && (
                      <th className="py-3 px-4">Notes / Reason</th>
                    )}
                    {showEventOperatorCol && (
                      <th className="py-3 px-4">Operator</th>
                    )}
                    <th className="py-3 px-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedEvents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={eventVisibleColCount}
                        className="py-12 text-center text-sm text-slate-500"
                      >
                        No stock movement events match your current filters.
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
                          className="hover:bg-blue-50/40 transition-colors cursor-pointer group whitespace-nowrap"
                        >
                          <td className="py-3 px-3 text-center text-slate-500 font-medium tabular-nums whitespace-nowrap">
                            {rowNo}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${style.badgeClass}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${style.dotClass}`} />
                              {ev.shortLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-900 tabular-nums group-hover:text-blue-700 transition-colors">
                            {ev.chassisNumber}
                          </td>
                          {showEventModelColorCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-700">
                              {ev.modelName}
                              {ev.colorName ? ` · ${ev.colorName}` : ""}
                            </td>
                          )}
                          {showEventEngineNoCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-xs font-medium text-slate-600 tabular-nums">
                              {ev.engineNumber || "—"}
                            </td>
                          )}
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
                              <span className="font-medium text-slate-600">{ev.fromLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                              <span className="font-semibold text-slate-900">{ev.toLabel}</span>
                            </div>
                          </td>
                          {showEventRefCol && (
                            <td className="py-3 px-4 whitespace-nowrap font-semibold text-blue-700 tabular-nums">
                              {ev.documentRefLabel}
                            </td>
                          )}
                          {showEventNotesCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-slate-600" title={ev.notes}>
                              {ev.notes}
                            </td>
                          )}
                          {showEventOperatorCol && (
                            <td className="py-3 px-4 whitespace-nowrap text-slate-700 font-medium">
                              {ev.operator}
                            </td>
                          )}
                          <td className="py-3 px-4 whitespace-nowrap text-slate-500 tabular-nums">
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
      </div>

      {/* 8. Scoped Content-Area Gear Loader Overlay (Sidebar & Header remain clear) */}
      <ScopedContentLoader
        containerRef={rootRef}
        isLoading={isLoading}
        label="Loading live audit trail..."
      />

      {/* Start-to-End Chronological Bike Journey Drawer */}
      <VehicleLifecycleDrawer
        lifecycle={activeDrawerLifecycle}
        onClose={() => setSelectedChassisKey(null)}
      />
    </div>
  );
};
