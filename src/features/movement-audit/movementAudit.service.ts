import { getBranchById } from "@/core/config";
import type { VehicleReturnRecord } from "@/features/accounts/accounts.schema";
import type { BranchVehicleDoc } from "@/features/branch-stock/branchStock.schema";
import type { SprintVoucherRecord } from "@/features/purchase-vouchers/purchaseVouchers.schema";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import type { SubDealerRecord } from "@/features/ybc-registry/ybcRegistry.schema";
import { buildSafeCsvContent } from "@/shared/utils/csvExport";
import { exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import type {
  StockMovement,
  StockMovementReferenceType,
  StockMovementType,
  VehicleRecord,
  VehicleStatus,
} from "@/types/inventory";

export type MovementStageCategory =
  | "PURCHASE"
  | "TRANSFER"
  | "RETURN"
  | "SALE"
  | "REGISTRATION"
  | "ADJUSTMENT";

export interface StageStyleMeta {
  type: StockMovementType;
  category: MovementStageCategory;
  shortLabel: string;
  timelineTitle: string;
  stageOrder: number;
  badgeClass: string;
  dotClass: string;
  iconBgClass: string;
}

export interface NormalizedAuditEvent {
  movementId: string;
  vehicleId: string;
  chassisNumber: string;
  engineNumber: string;
  modelName: string;
  modelCode: string;
  colorName: string;
  movementType: StockMovementType;
  category: MovementStageCategory;
  stageTitle: string;
  shortLabel: string;
  referenceType: StockMovementReferenceType;
  referenceId: string;
  documentRefLabel: string;
  fromLabel: string;
  toLabel: string;
  notes: string;
  operator: string;
  timestamp: string;
  dateKey: string;
  stageOrder: number;
  isDerived: boolean;
}

export interface MilestoneNodeState {
  label: string;
  sublabel: string;
  completed: boolean;
  active: boolean;
  date?: string;
}

export interface VehicleLifecycleRecord {
  vehicleKey: string;
  vehicleId: string;
  chassisNumber: string;
  engineNumber: string;
  modelName: string;
  modelCode: string;
  colorName: string;
  purchaseRate: number;
  plantLocation: string;
  supplierInvoiceNo: string;
  purchaseVoucherNo: string;
  purchaseDate: string;
  deliveredDate: string;
  rtoDoneDate: string;
  lastActivityAt: string;
  currentStatus: VehicleStatus | "UNKNOWN";
  currentHolderLabel: string;
  isDelivered: boolean;
  isRtoDone: boolean;
  transferCount: number;
  returnCount: number;
  events: NormalizedAuditEvent[];
  purchaseMilestone: MilestoneNodeState;
  movementMilestone: MilestoneNodeState;
  saleMilestone: MilestoneNodeState;
  deliveryRtoMilestone: MilestoneNodeState;
}

const STAGE_STYLE_TABLE: Record<StockMovementType, StageStyleMeta> = {
  PURCHASE: {
    type: "PURCHASE",
    category: "PURCHASE",
    shortLabel: "PURCHASE",
    timelineTitle: "Purchased from India Yamaha Motors",
    stageOrder: 10,
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
    iconBgClass: "bg-amber-100 text-amber-700 border-amber-200",
  },
  TRANSFER_OUT: {
    type: "TRANSFER_OUT",
    category: "TRANSFER",
    shortLabel: "TRANSFER OUT",
    timelineTitle: "Dispatched to Branch",
    stageOrder: 20,
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    dotClass: "bg-violet-500",
    iconBgClass: "bg-violet-100 text-violet-700 border-violet-200",
  },
  DEALER_TRANSFER: {
    type: "DEALER_TRANSFER",
    category: "TRANSFER",
    shortLabel: "YBC DISPATCH",
    timelineTitle: "Issued to YBC / Sub-Dealer Folder",
    stageOrder: 25,
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-500",
    iconBgClass: "bg-indigo-100 text-indigo-700 border-indigo-200",
  },
  TRANSFER_IN: {
    type: "TRANSFER_IN",
    category: "TRANSFER",
    shortLabel: "TRANSFER IN",
    timelineTitle: "Received at Destination Branch",
    stageOrder: 30,
    badgeClass: "bg-cyan-50 text-cyan-800 border-cyan-200",
    dotClass: "bg-cyan-500",
    iconBgClass: "bg-cyan-100 text-cyan-700 border-cyan-200",
  },
  DEALER_RETURN: {
    type: "DEALER_RETURN",
    category: "RETURN",
    shortLabel: "YBC RETURN",
    timelineTitle: "Returned from Sub-Dealer to Yard",
    stageOrder: 35,
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    dotClass: "bg-orange-500",
    iconBgClass: "bg-orange-100 text-orange-700 border-orange-200",
  },
  RETURN_IN: {
    type: "RETURN_IN",
    category: "RETURN",
    shortLabel: "BRANCH RETURN",
    timelineTitle: "Returned to Receiving Branch",
    stageOrder: 36,
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    dotClass: "bg-orange-500",
    iconBgClass: "bg-orange-100 text-orange-700 border-orange-200",
  },
  RETURN: {
    type: "RETURN",
    category: "RETURN",
    shortLabel: "RETURN",
    timelineTitle: "Stock Returned",
    stageOrder: 37,
    badgeClass: "bg-orange-50 text-orange-800 border-orange-200",
    dotClass: "bg-orange-500",
    iconBgClass: "bg-orange-100 text-orange-700 border-orange-200",
  },
  ADJUSTMENT: {
    type: "ADJUSTMENT",
    category: "ADJUSTMENT",
    shortLabel: "ADJUSTMENT",
    timelineTitle: "Yard Status Updated",
    stageOrder: 40,
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    dotClass: "bg-slate-500",
    iconBgClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  SALE: {
    type: "SALE",
    category: "SALE",
    shortLabel: "RETAIL SALE",
    timelineTitle: "Sold & Delivered to Customer",
    stageOrder: 50,
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-500",
    iconBgClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  DEALER_SALE: {
    type: "DEALER_SALE",
    category: "SALE",
    shortLabel: "YBC SALE",
    timelineTitle: "Sold via YBC Sub-Dealer",
    stageOrder: 52,
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-500",
    iconBgClass: "bg-emerald-100 text-emerald-700 border-emerald-200",
  },
  REGISTRATION_DONE: {
    type: "REGISTRATION_DONE",
    category: "REGISTRATION",
    shortLabel: "RTO DONE",
    timelineTitle: "RTO Registration Completed",
    stageOrder: 60,
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-500",
    iconBgClass: "bg-sky-100 text-sky-700 border-sky-200",
  },
};

export function getStageStyle(type: string): StageStyleMeta {
  return STAGE_STYLE_TABLE[type as StockMovementType] ?? STAGE_STYLE_TABLE.ADJUSTMENT;
}

export function normalizeChassisKey(raw?: string | null): string {
  return (raw || "").toUpperCase().trim();
}

export function formatAuditTimestamp(raw?: string | null): string {
  if (!raw) return "—";
  const cleaned = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) return cleaned.replace("T", " ").slice(0, 16);
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  const hh = String(parsed.getHours()).padStart(2, "0");
  const mm = String(parsed.getMinutes()).padStart(2, "0");
  if (cleaned.includes("T")) {
    return `${y}-${m}-${d} ${hh}:${mm}`;
  }
  return `${y}-${m}-${d}`;
}

export function extractDateKey(raw?: string | null): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toISOString().slice(0, 10);
}

function toSortMillis(raw?: string | null): number {
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return Date.parse(`${trimmed}T00:00:00.000Z`) || 0;
  }
  const ms = Date.parse(trimmed);
  return Number.isNaN(ms) ? 0 : ms;
}

function sortTimelineAsc(a: NormalizedAuditEvent, b: NormalizedAuditEvent): number {
  const diff = toSortMillis(a.timestamp) - toSortMillis(b.timestamp);
  if (Math.abs(diff) > 1000 * 60 * 60 * 24) {
    return diff;
  }
  // Same day or same second: enforce logical Purchase -> Transfer -> Return -> Sale -> RTO order
  if (a.dateKey && b.dateKey && a.dateKey === b.dateKey && a.stageOrder !== b.stageOrder) {
    return a.stageOrder - b.stageOrder;
  }
  if (diff !== 0) return diff;
  return a.stageOrder - b.stageOrder;
}

function sortEventsNewestFirst(a: NormalizedAuditEvent, b: NormalizedAuditEvent): number {
  const diff = toSortMillis(b.timestamp) - toSortMillis(a.timestamp);
  if (diff !== 0) return diff;
  return b.stageOrder - a.stageOrder;
}

export interface MovementAuditDatasetInput {
  rawMovements: StockMovement[];
  vehicles: (VehicleRecord | BranchVehicleDoc)[];
  vouchers: SprintVoucherRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  subDealers: SubDealerRecord[];
}

export interface BuiltMovementAuditDataset {
  events: NormalizedAuditEvent[];
  lifecycles: VehicleLifecycleRecord[];
}

/**
 * Reconciles live Firestore `stockMovements` with `vehicles`, `purchaseVouchers`, `transfers`,
 * and `vehicleReturns` so every bike displays a complete Start -> End lifecycle trail from
 * India Yamaha purchase through branches/sub-dealers up to final customer sale & RTO delivery.
 */
export function buildMovementAuditDataset(
  input: MovementAuditDatasetInput
): BuiltMovementAuditDataset {
  const vehicleById = new Map<string, BranchVehicleDoc & VehicleRecord>();
  const vehicleByChassis = new Map<string, BranchVehicleDoc & VehicleRecord>();
  input.vehicles.forEach((raw) => {
    const v = raw as BranchVehicleDoc & VehicleRecord;
    if (v.vehicleId) vehicleById.set(v.vehicleId, v);
    const ch = normalizeChassisKey(v.chassisNumber);
    if (ch) vehicleByChassis.set(ch, v);
  });

  const voucherById = new Map<string, SprintVoucherRecord>();
  const voucherByChassis = new Map<string, SprintVoucherRecord>();
  input.vouchers.forEach((v) => {
    if (v.purchaseId) voucherById.set(v.purchaseId, v);
    if (v.voucherNumber) voucherById.set(v.voucherNumber, v);
    v.items?.forEach((it) => {
      it.chassisList?.forEach((c) => {
        const ch = normalizeChassisKey(c.chassisNumber);
        if (ch && !voucherByChassis.has(ch)) voucherByChassis.set(ch, v);
      });
    });
  });

  const transferById = new Map<string, SprintTransferRecord>();
  const transfersByChassis = new Map<string, SprintTransferRecord[]>();
  input.transfers.forEach((t) => {
    if (t.transferId) transferById.set(t.transferId, t);
    if (t.challanNumber) transferById.set(t.challanNumber, t);
    t.items?.forEach((it) => {
      const ch = normalizeChassisKey(it.chassisNumber);
      if (!ch) return;
      const list = transfersByChassis.get(ch) || [];
      list.push(t);
      transfersByChassis.set(ch, list);
    });
  });

  const returnById = new Map<string, VehicleReturnRecord>();
  const returnsByChassis = new Map<string, VehicleReturnRecord[]>();
  input.returns.forEach((ret) => {
    if (ret.returnId) returnById.set(ret.returnId, ret);
    if (ret.returnNoteNo) returnById.set(ret.returnNoteNo, ret);
    ret.items?.forEach((it) => {
      const ch = normalizeChassisKey(it.chassisNumber);
      if (!ch) return;
      const list = returnsByChassis.get(ch) || [];
      list.push(ret);
      returnsByChassis.set(ch, list);
    });
  });

  const dealerById = new Map<string, SubDealerRecord>();
  input.subDealers.forEach((d) => {
    if (d.subDealerId) dealerById.set(d.subDealerId, d);
  });

  const findVehicle = (vehicleId?: string, chassisNumber?: string) => {
    const ch = normalizeChassisKey(chassisNumber);
    return (ch ? vehicleByChassis.get(ch) : undefined) || (vehicleId ? vehicleById.get(vehicleId) : undefined);
  };

  // Deduplicate incoming movement records by movementId
  const seenMovementIds = new Set<string>();
  const allEvents: NormalizedAuditEvent[] = [];

  const pushNormalizedEvent = (evt: NormalizedAuditEvent) => {
    if (seenMovementIds.has(evt.movementId)) return;
    seenMovementIds.add(evt.movementId);
    allEvents.push(evt);
  };

  // 1. Normalize all logged STOCK_MOVEMENTS docs
  input.rawMovements.forEach((m) => {
    if (!m.movementId || m.isActive === false) return;
    const veh = findVehicle(m.vehicleId, m.chassisNumber);
    const ch = normalizeChassisKey(m.chassisNumber || veh?.chassisNumber);
    const style = getStageStyle(m.movementType);
    const timestamp = m.movementDate || m.createdAt || "";

    const matchedVoucher =
      voucherById.get(m.referenceId) ||
      (veh?.purchaseId ? voucherById.get(veh.purchaseId) : undefined) ||
      (ch ? voucherByChassis.get(ch) : undefined);

    const matchedTransfer =
      m.referenceType === "TRANSFER" || (m.referenceId || "").startsWith("TRF-")
        ? transferById.get(m.referenceId)
        : undefined;

    const matchedReturn =
      m.referenceType === "RETURN" || (m.referenceId || "").startsWith("RET-")
        ? returnById.get(m.referenceId)
        : undefined;

    let fromLabel = m.fromHolder?.trim() || m.fromBranchName?.trim() || "";
    let toLabel = m.toHolder?.trim() || m.toBranchName?.trim() || "";
    let documentRefLabel = m.referenceId || "-";

    if (m.movementType === "PURCHASE") {
      const plant = matchedVoucher?.plantLocation || veh?.plantLocation || "Factory";
      const homeBranch =
        matchedVoucher?.branchName ||
        (veh?.homeBranchId ? getBranchById(veh.homeBranchId).branchName : "") ||
        m.toBranchName ||
        veh?.branchName ||
        "Main Showroom";
      const homeCode = matchedVoucher?.branchId
        ? getBranchById(matchedVoucher.branchId).branchCode
        : "";
      fromLabel = m.fromHolder?.trim() || `India Yamaha Motors (${plant})`;
      toLabel = m.toHolder?.trim() || `${homeBranch}${homeCode ? ` (${homeCode})` : ""}`;
      documentRefLabel =
        matchedVoucher?.voucherNumber ||
        matchedVoucher?.supplierInvoiceNo ||
        veh?.supplierInvoiceNo ||
        m.referenceId;
    } else if (
      m.movementType === "TRANSFER_OUT" ||
      m.movementType === "DEALER_TRANSFER" ||
      m.movementType === "TRANSFER_IN"
    ) {
      if (matchedTransfer) {
        const isBranchMove = matchedTransfer.transferType === "BRANCH_TO_BRANCH";
        documentRefLabel = matchedTransfer.challanNumber || m.referenceId;
        if (m.movementType === "TRANSFER_IN") {
          fromLabel = `${matchedTransfer.fromBranchName} (In Transit)`;
          toLabel = `${matchedTransfer.toBranchName || m.toBranchName || "Branch"}${
            matchedTransfer.toBranchCode ? ` (${matchedTransfer.toBranchCode})` : ""
          }`;
        } else if (isBranchMove) {
          fromLabel =
            m.fromHolder?.trim() ||
            `${matchedTransfer.fromBranchName} (${matchedTransfer.fromBranchCode})`;
          if (
            matchedTransfer.toBranchId &&
            matchedTransfer.fromBranchId === matchedTransfer.toBranchId
          ) {
            toLabel = `${matchedTransfer.toBranchName || "Same Branch"} (Local Yard Reallocation)`;
          } else {
            toLabel = `${matchedTransfer.toBranchName || "Branch"}${
              matchedTransfer.isRemoteTarget
                ? " (Tiruvannamalai DB)"
                : matchedTransfer.toBranchCode
                ? ` (${matchedTransfer.toBranchCode})`
                : ""
            }`;
          }
        } else {
          const dealerName =
            matchedTransfer.toSubDealerName ||
            (matchedTransfer.toSubDealerId
              ? dealerById.get(matchedTransfer.toSubDealerId)?.dealerName
              : undefined) ||
            m.toHolder ||
            "YBC Sub-Dealer";
          fromLabel =
            m.fromHolder?.trim() ||
            `${matchedTransfer.fromBranchName} (${matchedTransfer.fromBranchCode})`;
          toLabel = `${dealerName}${
            matchedTransfer.toSubDealerCode ? ` (${matchedTransfer.toSubDealerCode})` : " (Dealer Folder)"
          }`;
        }
      } else {
        if (!fromLabel) fromLabel = "Dealership Branch";
        if (!toLabel) toLabel = m.movementType === "TRANSFER_IN" ? "Receiving Branch" : "Destination";
        if (
          m.movementType === "TRANSFER_OUT" &&
          fromLabel.toLowerCase() === toLabel.toLowerCase()
        ) {
          toLabel = `${toLabel} (Internal / Same-Branch Move)`;
        }
      }
    } else if (
      m.movementType === "DEALER_RETURN" ||
      m.movementType === "RETURN_IN" ||
      m.movementType === "RETURN"
    ) {
      if (matchedReturn) {
        documentRefLabel = matchedReturn.returnNoteNo || m.referenceId;
        fromLabel =
          matchedReturn.fromSubDealerName ||
          matchedReturn.fromBranchName ||
          m.fromHolder ||
          "Sub-Dealer";
        toLabel = matchedReturn.toBranchName || m.toHolder || "HQ Yard";
      } else {
        fromLabel = fromLabel || "YBC / Sub-Dealer";
        toLabel = toLabel || "Showroom Yard";
      }
    } else if (m.movementType === "SALE" || m.movementType === "DEALER_SALE") {
      fromLabel =
        fromLabel ||
        (veh?.currentSubDealerId
          ? dealerById.get(veh.currentSubDealerId)?.dealerName || "YBC Sub-Dealer"
          : veh?.branchName || "Showroom Floor");
      toLabel =
        toLabel ||
        (veh?.customerName
          ? `${veh.customerName}${veh.customerPhone ? ` (${veh.customerPhone})` : ""}`
          : "Customer Delivery");
      documentRefLabel = veh?.salesInvoiceId || m.referenceId;
    } else if (m.movementType === "REGISTRATION_DONE") {
      fromLabel = fromLabel || veh?.branchName || "Dealership";
      toLabel = toLabel || "RTO Registered";
    } else {
      fromLabel = fromLabel || veh?.branchName || "Dealership Yard";
      toLabel = toLabel || m.toBranchName || "Status Updated";
    }

    pushNormalizedEvent({
      movementId: m.movementId,
      vehicleId: m.vehicleId || veh?.vehicleId || ch,
      chassisNumber: ch || m.vehicleId,
      engineNumber: veh?.engineNumber || "",
      modelName: veh?.modelName || matchedVoucher?.items?.[0]?.modelName || "Yamaha Bike",
      modelCode: veh?.modelCode || "",
      colorName: veh?.colorName || "",
      movementType: m.movementType,
      category: style.category,
      stageTitle: style.timelineTitle,
      shortLabel: style.shortLabel,
      referenceType: m.referenceType,
      referenceId: m.referenceId || "-",
      documentRefLabel,
      fromLabel,
      toLabel,
      notes: m.notes || style.timelineTitle,
      operator: m.createdBy || "System",
      timestamp,
      dateKey: extractDateKey(timestamp),
      stageOrder: style.stageOrder,
      isDerived: false,
    });
  });

  // Group existing real events by chassis key so we only fill missing documentary steps
  const eventsByChassis = new Map<string, NormalizedAuditEvent[]>();
  allEvents.forEach((ev) => {
    const ch = normalizeChassisKey(ev.chassisNumber || ev.vehicleId);
    if (!ch) return;
    const list = eventsByChassis.get(ch) || [];
    list.push(ev);
    eventsByChassis.set(ch, list);
  });

  // Build union of all known chassis keys across vehicles, events, transfers, and returns
  const allChassisKeys = new Set<string>();
  vehicleByChassis.forEach((_, ch) => allChassisKeys.add(ch));
  eventsByChassis.forEach((_, ch) => allChassisKeys.add(ch));
  transfersByChassis.forEach((_, ch) => allChassisKeys.add(ch));
  returnsByChassis.forEach((_, ch) => allChassisKeys.add(ch));

  // 2. Synthesize any missing documentary lifecycle steps from live records
  allChassisKeys.forEach((ch) => {
    const veh = vehicleByChassis.get(ch);
    const existing = eventsByChassis.get(ch) || [];
    const matchedVoucher =
      (veh?.purchaseId ? voucherById.get(veh.purchaseId) : undefined) ||
      voucherByChassis.get(ch);
    const vehTransfers = transfersByChassis.get(ch) || [];
    const vehReturns = returnsByChassis.get(ch) || [];

    const firstTransfer = [...vehTransfers].sort(
      (a, b) => toSortMillis(a.dispatchedAt || a.createdAt) - toSortMillis(b.dispatchedAt || b.createdAt)
    )[0];

    const firstTransferItem = firstTransfer?.items?.find(
      (it) => normalizeChassisKey(it.chassisNumber) === ch
    );

    const modelName =
      veh?.modelName ||
      firstTransferItem?.modelName ||
      existing[0]?.modelName ||
      matchedVoucher?.items?.[0]?.modelName ||
      "Yamaha Bike";
    const modelCode = veh?.modelCode || firstTransferItem?.modelCode || existing[0]?.modelCode || "";
    const colorName = veh?.colorName || firstTransferItem?.colorName || existing[0]?.colorName || "";
    const engineNumber = veh?.engineNumber || firstTransferItem?.engineNumber || existing[0]?.engineNumber || "";
    const vehicleId = veh?.vehicleId || existing[0]?.vehicleId || firstTransferItem?.vehicleId || ch;

    // 2a. Ensure Yamaha Purchase / Inward start step exists when documentary date is present
    const hasPurchase = existing.some((e) => e.movementType === "PURCHASE");
    const purchaseTs =
      matchedVoucher?.invoiceDate ||
      veh?.inwardDate ||
      veh?.createdAt ||
      matchedVoucher?.createdAt;

    if (!hasPurchase && purchaseTs && (veh || matchedVoucher)) {
      const style = getStageStyle("PURCHASE");
      const plant = matchedVoucher?.plantLocation || veh?.plantLocation || "Factory";
      const originBranchId =
        matchedVoucher?.branchId || veh?.homeBranchId || firstTransfer?.fromBranchId || veh?.branchId;
      const originBranch = originBranchId ? getBranchById(originBranchId) : null;
      const originBranchName =
        matchedVoucher?.branchName ||
        originBranch?.branchName ||
        firstTransfer?.fromBranchName ||
        veh?.branchName ||
        "Tirupattur";
      const invNo = matchedVoucher?.supplierInvoiceNo || veh?.supplierInvoiceNo;
      const voucherRef = matchedVoucher?.voucherNumber || veh?.purchaseId || invNo || "INWARD";

      const synthPurchase: NormalizedAuditEvent = {
        movementId: `SYN-PUR-${vehicleId}`,
        vehicleId,
        chassisNumber: ch,
        engineNumber,
        modelName,
        modelCode,
        colorName,
        movementType: "PURCHASE",
        category: style.category,
        stageTitle: style.timelineTitle,
        shortLabel: style.shortLabel,
        referenceType: "PURCHASE_VOUCHER",
        referenceId: matchedVoucher?.purchaseId || veh?.purchaseId || voucherRef,
        documentRefLabel: voucherRef,
        fromLabel: `India Yamaha Motors (${plant})`,
        toLabel: `${originBranchName}${originBranch ? ` (${originBranch.branchCode})` : ""}`,
        notes: `${invNo ? `Invoice ${invNo} | ` : ""}${modelName}${colorName ? ` (${colorName})` : ""}`,
        operator: matchedVoucher?.createdBy || veh?.createdBy || "Inventory Staff",
        timestamp: purchaseTs,
        dateKey: extractDateKey(purchaseTs),
        stageOrder: style.stageOrder,
        isDerived: true,
      };
      pushNormalizedEvent(synthPurchase);
      existing.push(synthPurchase);
    }

    // 2b. Ensure transfer dispatch & receipt steps exist if recorded in `transfers` collection
    vehTransfers.forEach((tr) => {
      const hasDispatch = existing.some(
        (e) =>
          (e.movementType === "TRANSFER_OUT" || e.movementType === "DEALER_TRANSFER") &&
          (e.referenceId === tr.transferId || e.documentRefLabel === tr.challanNumber)
      );
      const isBranchMove = tr.transferType === "BRANCH_TO_BRANCH";
      if (!hasDispatch && (tr.dispatchedAt || tr.dispatchDate || tr.createdAt)) {
        const movType: StockMovementType = isBranchMove ? "TRANSFER_OUT" : "DEALER_TRANSFER";
        const style = getStageStyle(movType);
        const ts = tr.dispatchedAt || tr.dispatchDate || tr.createdAt;
        const toLabel = isBranchMove
          ? tr.toBranchId && tr.fromBranchId === tr.toBranchId
            ? `${tr.toBranchName || "Same Branch"} (Local Yard Reallocation)`
            : `${tr.toBranchName || "Branch"}${
                tr.isRemoteTarget
                  ? " (Tiruvannamalai DB)"
                  : tr.toBranchCode
                  ? ` (${tr.toBranchCode})`
                  : ""
              }`
          : `${
              tr.toSubDealerName ||
              (tr.toSubDealerId ? dealerById.get(tr.toSubDealerId)?.dealerName : undefined) ||
              "YBC Dealer"
            }${tr.toSubDealerCode ? ` (${tr.toSubDealerCode})` : " (Dealer Folder)"}`;

        const synthTrOut: NormalizedAuditEvent = {
          movementId: `SYN-TR-${tr.transferId}-${vehicleId}`,
          vehicleId,
          chassisNumber: ch,
          engineNumber,
          modelName,
          modelCode,
          colorName,
          movementType: movType,
          category: style.category,
          stageTitle: style.timelineTitle,
          shortLabel: style.shortLabel,
          referenceType: "TRANSFER",
          referenceId: tr.transferId,
          documentRefLabel: tr.challanNumber || tr.transferId,
          fromLabel: `${tr.fromBranchName} (${tr.fromBranchCode})`,
          toLabel,
          notes: `${tr.challanNumber} | ${tr.fromBranchName} -> ${toLabel}`,
          operator: tr.dispatchedBy || tr.createdBy || "Transfer Staff",
          timestamp: ts,
          dateKey: extractDateKey(ts),
          stageOrder: style.stageOrder,
          isDerived: true,
        };
        pushNormalizedEvent(synthTrOut);
        existing.push(synthTrOut);
      }

      if (isBranchMove && tr.status === "COMPLETED" && tr.receivedAt) {
        const hasReceive = existing.some(
          (e) =>
            e.movementType === "TRANSFER_IN" &&
            (e.referenceId === tr.transferId || e.documentRefLabel === tr.challanNumber)
        );
        if (!hasReceive) {
          const style = getStageStyle("TRANSFER_IN");
          const synthTrIn: NormalizedAuditEvent = {
            movementId: `SYN-RCV-${tr.transferId}-${vehicleId}`,
            vehicleId,
            chassisNumber: ch,
            engineNumber,
            modelName,
            modelCode,
            colorName,
            movementType: "TRANSFER_IN",
            category: style.category,
            stageTitle: style.timelineTitle,
            shortLabel: style.shortLabel,
            referenceType: "TRANSFER",
            referenceId: tr.transferId,
            documentRefLabel: tr.challanNumber || tr.transferId,
            fromLabel: `${tr.fromBranchName} (In Transit)`,
            toLabel: `${tr.toBranchName || "Branch"}${tr.toBranchCode ? ` (${tr.toBranchCode})` : ""}`,
            notes: `Receipt confirmed for ${tr.challanNumber} at ${tr.toBranchName || "Branch"}`,
            operator: tr.receivedBy || "Branch Supervisor",
            timestamp: tr.receivedAt,
            dateKey: extractDateKey(tr.receivedAt),
            stageOrder: style.stageOrder,
            isDerived: true,
          };
          pushNormalizedEvent(synthTrIn);
          existing.push(synthTrIn);
        }
      }
    });

    // 2c. Ensure returns exist if recorded in `vehicleReturns`
    vehReturns.forEach((ret) => {
      const hasReturn = existing.some(
        (e) =>
          e.category === "RETURN" &&
          (e.referenceId === ret.returnId || e.documentRefLabel === ret.returnNoteNo)
      );
      if (!hasReturn && (ret.returnDate || ret.createdAt)) {
        const isDealerRet = ret.sourceType !== "BRANCH";
        const movType: StockMovementType = isDealerRet ? "DEALER_RETURN" : "RETURN_IN";
        const style = getStageStyle(movType);
        const ts = ret.createdAt || ret.returnDate;
        const synthRet: NormalizedAuditEvent = {
          movementId: `SYN-RET-${ret.returnId}-${vehicleId}`,
          vehicleId,
          chassisNumber: ch,
          engineNumber,
          modelName,
          modelCode,
          colorName,
          movementType: movType,
          category: style.category,
          stageTitle: style.timelineTitle,
          shortLabel: style.shortLabel,
          referenceType: "RETURN",
          referenceId: ret.returnId,
          documentRefLabel: ret.returnNoteNo || ret.returnId,
          fromLabel: ret.fromSubDealerName || ret.fromBranchName || "Sub-Dealer",
          toLabel: ret.toBranchName || "Tirupattur",
          notes: `${ret.returnNoteNo} | ${ret.reason || "Vehicle returned"}`,
          operator: ret.recordedBy || ret.createdBy || "Admin",
          timestamp: ts,
          dateKey: extractDateKey(ret.returnDate || ts),
          stageOrder: style.stageOrder,
          isDerived: true,
        };
        pushNormalizedEvent(synthRet);
        existing.push(synthRet);
      }
    });

    // 2d. Ensure Sale / Delivery step exists when vehicle status is SOLD or DELIVERED
    const isSoldStatus = veh?.status === "SOLD" || veh?.status === "DELIVERED";
    const hasSaleEvent = existing.some((e) => e.category === "SALE");
    if (veh && isSoldStatus && !hasSaleEvent) {
      const isDealerSale = Boolean(veh.currentSubDealerId);
      const movType: StockMovementType = isDealerSale ? "DEALER_SALE" : "SALE";
      const style = getStageStyle(movType);
      const dealer = veh.currentSubDealerId ? dealerById.get(veh.currentSubDealerId) : undefined;
      const fromLabel = dealer
        ? `${dealer.dealerName} (${dealer.dealerCode})`
        : veh.branchName || "Showroom Floor";
      const toLabel = veh.customerName
        ? `${veh.customerName}${veh.customerPhone ? ` (${veh.customerPhone})` : ""}`
        : isDealerSale
        ? "Retail Customer (YBC Sale)"
        : "Customer Delivery";
      const ts = veh.soldAt || veh.updatedAt || veh.createdAt;
      const synthSale: NormalizedAuditEvent = {
        movementId: `SYN-SALE-${vehicleId}`,
        vehicleId,
        chassisNumber: ch,
        engineNumber,
        modelName,
        modelCode,
        colorName,
        movementType: movType,
        category: style.category,
        stageTitle: style.timelineTitle,
        shortLabel: style.shortLabel,
        referenceType: isDealerSale ? "DEALER_FOLDER" : "SALES_INVOICE",
        referenceId: veh.salesInvoiceId || dealer?.subDealerId || "RETAIL-SALE",
        documentRefLabel: veh.salesInvoiceId || (isDealerSale ? "YBC-SALE" : "RETAIL-SALE"),
        fromLabel,
        toLabel,
        notes: veh.customerName
          ? `Delivered to ${veh.customerName}`
          : isDealerSale && dealer
          ? `Marked sold in ${dealer.dealerName} folder`
          : "Customer delivery recorded",
        operator: veh.createdBy || "Sales Staff",
        timestamp: ts,
        dateKey: extractDateKey(ts),
        stageOrder: style.stageOrder,
        isDerived: true,
      };
      pushNormalizedEvent(synthSale);
      existing.push(synthSale);
    }

    // 2e. Ensure RTO registration done step exists when marked DONE on vehicle
    const hasRtoEvent = existing.some((e) => e.movementType === "REGISTRATION_DONE");
    if (veh && veh.registrationStatus === "DONE" && !hasRtoEvent) {
      const style = getStageStyle("REGISTRATION_DONE");
      const ts = veh.registrationDoneAt || veh.updatedAt || veh.createdAt;
      const dealer = veh.currentSubDealerId ? dealerById.get(veh.currentSubDealerId) : undefined;
      const synthRto: NormalizedAuditEvent = {
        movementId: `SYN-RTO-${vehicleId}`,
        vehicleId,
        chassisNumber: ch,
        engineNumber,
        modelName,
        modelCode,
        colorName,
        movementType: "REGISTRATION_DONE",
        category: style.category,
        stageTitle: style.timelineTitle,
        shortLabel: style.shortLabel,
        referenceType: "REGISTRATION",
        referenceId: dealer?.subDealerId || veh.branchId || "RTO",
        documentRefLabel: "RTO-REG",
        fromLabel: dealer ? `${dealer.dealerName} (${dealer.dealerCode})` : veh.branchName || "Dealership",
        toLabel: "RTO Registered",
        notes: `RTO registration completed${veh.registrationDoneAt ? ` on ${veh.registrationDoneAt}` : ""}`,
        operator: veh.createdBy || "RTO Desk",
        timestamp: ts,
        dateKey: extractDateKey(ts),
        stageOrder: style.stageOrder,
        isDerived: true,
      };
      pushNormalizedEvent(synthRto);
      existing.push(synthRto);
    }

    eventsByChassis.set(ch, existing);
  });

  // 3. Build Per-Bike Start -> End Lifecycle Records
  const lifecycles: VehicleLifecycleRecord[] = [];
  eventsByChassis.forEach((rawVehEvents, ch) => {
    const events = [...rawVehEvents].sort(sortTimelineAsc);
    const veh = vehicleByChassis.get(ch);
    const latestEvent = events[events.length - 1];
    const purchaseEvent = events.find((e) => e.movementType === "PURCHASE");
    const transferEvents = events.filter((e) => e.category === "TRANSFER");
    const returnEvents = events.filter((e) => e.category === "RETURN");
    const saleEvent = events.find((e) => e.category === "SALE");
    const rtoEvent = events.find((e) => e.movementType === "REGISTRATION_DONE");

    const dealer = veh?.currentSubDealerId ? dealerById.get(veh.currentSubDealerId) : undefined;
    const matchedVoucher =
      (veh?.purchaseId ? voucherById.get(veh.purchaseId) : undefined) || voucherByChassis.get(ch);

    const currentStatus: VehicleStatus | "UNKNOWN" =
      veh?.status ||
      (rtoEvent || saleEvent
        ? "DELIVERED"
        : transferEvents.some((e) => e.movementType === "DEALER_TRANSFER") &&
          returnEvents.length === 0
        ? "WITH_DEALER"
        : "AVAILABLE");

    const isDelivered = currentStatus === "SOLD" || currentStatus === "DELIVERED" || Boolean(saleEvent);
    const isRtoDone = veh?.registrationStatus === "DONE" || Boolean(rtoEvent);

    let currentHolderLabel = "Showroom Yard";
    if (isDelivered) {
      currentHolderLabel = veh?.customerName
        ? `Delivered to ${veh.customerName}`
        : saleEvent?.toLabel || "Delivered to Customer";
    } else if (currentStatus === "IN_TRANSIT" || currentStatus === "TRANSFER_PENDING") {
      const lastTr = transferEvents[transferEvents.length - 1];
      currentHolderLabel = lastTr ? `In Transit -> ${lastTr.toLabel}` : "In Transit";
    } else if (dealer || currentStatus === "WITH_DEALER") {
      currentHolderLabel = dealer
        ? `${dealer.dealerName} (YBC Folder)`
        : transferEvents[transferEvents.length - 1]?.toLabel || "YBC Sub-Dealer";
    } else if (veh?.branchName) {
      currentHolderLabel = `${veh.branchName} Yard`;
    } else if (latestEvent?.toLabel) {
      currentHolderLabel = latestEvent.toLabel;
    }

    const plantLocation =
      matchedVoucher?.plantLocation || veh?.plantLocation || "Yamaha Plant";
    const purchaseDate = purchaseEvent?.dateKey || extractDateKey(veh?.inwardDate || veh?.createdAt);
    const deliveredDate = saleEvent?.dateKey || extractDateKey(veh?.soldAt);
    const rtoDoneDate = rtoEvent?.dateKey || extractDateKey(veh?.registrationDoneAt);

    const purchaseMilestone: MilestoneNodeState = {
      label: "Yamaha Purchase",
      sublabel: purchaseEvent
        ? `${purchaseEvent.toLabel}`
        : veh?.branchName || "Inwarded",
      completed: Boolean(purchaseEvent || purchaseDate),
      active: !isDelivered && transferEvents.length === 0 && !saleEvent,
      date: purchaseDate || undefined,
    };

    const hasMovement = transferEvents.length > 0 || returnEvents.length > 0;
    const lastMovementEvent = [...transferEvents, ...returnEvents].sort(sortTimelineAsc).pop();
    const movementMilestone: MilestoneNodeState = {
      label: hasMovement
        ? `${transferEvents.length} Move${transferEvents.length > 1 ? "s" : ""}${
            returnEvents.length > 0 ? ` · ${returnEvents.length} Ret` : ""
          }`
        : "Direct Yard Stock",
      sublabel: lastMovementEvent
        ? lastMovementEvent.toLabel
        : veh?.branchName
        ? `At ${veh.branchName}`
        : "No dispatch yet",
      completed: hasMovement || isDelivered,
      active:
        !isDelivered &&
        (currentStatus === "IN_TRANSIT" ||
          currentStatus === "TRANSFER_PENDING" ||
          currentStatus === "WITH_DEALER"),
      date: lastMovementEvent?.dateKey || undefined,
    };

    const saleMilestone: MilestoneNodeState = {
      label: isDelivered ? "Sold / Delivered" : "Awaiting Sale",
      sublabel: isDelivered
        ? saleEvent?.toLabel || veh?.customerName || "Customer Delivery"
        : currentHolderLabel,
      completed: isDelivered,
      active: isDelivered && !isRtoDone,
      date: deliveredDate || undefined,
    };

    const deliveryRtoMilestone: MilestoneNodeState = {
      label: isRtoDone ? "RTO Completed" : isDelivered ? "RTO Pending" : "Delivery Pending",
      sublabel: isRtoDone
        ? "Full Lifecycle Complete"
        : isDelivered
        ? "Delivered · Reg Waiting"
        : currentStatus === "AVAILABLE"
        ? "Ready for Dispatch / Sale"
        : currentHolderLabel,
      completed: isDelivered && isRtoDone,
      active: false,
      date: rtoDoneDate || undefined,
    };

    lifecycles.push({
      vehicleKey: ch,
      vehicleId: veh?.vehicleId || events[0]?.vehicleId || ch,
      chassisNumber: ch,
      engineNumber: veh?.engineNumber || events.find((e) => e.engineNumber)?.engineNumber || "",
      modelName: veh?.modelName || events[0]?.modelName || "Yamaha Bike",
      modelCode: veh?.modelCode || events[0]?.modelCode || "",
      colorName: veh?.colorName || events.find((e) => e.colorName)?.colorName || "",
      purchaseRate: veh?.purchaseRate || 0,
      plantLocation,
      supplierInvoiceNo: matchedVoucher?.supplierInvoiceNo || veh?.supplierInvoiceNo || "",
      purchaseVoucherNo: matchedVoucher?.voucherNumber || veh?.purchaseId || "",
      purchaseDate,
      deliveredDate,
      rtoDoneDate,
      lastActivityAt: latestEvent?.timestamp || veh?.updatedAt || veh?.createdAt || "",
      currentStatus,
      currentHolderLabel,
      isDelivered,
      isRtoDone,
      transferCount: transferEvents.length,
      returnCount: returnEvents.length,
      events,
      purchaseMilestone,
      movementMilestone,
      saleMilestone,
      deliveryRtoMilestone,
    });
  });

  lifecycles.sort((a, b) => toSortMillis(b.lastActivityAt) - toSortMillis(a.lastActivityAt));
  allEvents.sort(sortEventsNewestFirst);

  return { events: allEvents, lifecycles };
}

export function exportLifecycleTimelineExcel(lifecycles: VehicleLifecycleRecord[]): void {
  const headers = [
    "S.No",
    "Chassis No (VIN)",
    "Engine No",
    "Model Name",
    "Model Code",
    "Color",
    "Purchase Date",
    "Purchase Voucher / Invoice",
    "Transfers Count",
    "Returns Count",
    "Current Status",
    "Current Holder / Customer",
    "Sold / Delivery Date",
    "RTO Done Date",
    "Step-by-Step Timeline",
  ];

  const rows = lifecycles.map((lc, idx) => [
    idx + 1,
    lc.chassisNumber,
    lc.engineNumber || "-",
    lc.modelName,
    lc.modelCode || "-",
    lc.colorName || "-",
    lc.purchaseDate || "-",
    lc.supplierInvoiceNo || lc.purchaseVoucherNo || "-",
    lc.transferCount,
    lc.returnCount,
    lc.currentStatus,
    lc.currentHolderLabel,
    lc.deliveredDate || "-",
    lc.rtoDoneDate || "-",
    lc.events
      .map(
        (e, i) =>
          `[${i + 1}] ${formatAuditTimestamp(e.timestamp)} ${e.shortLabel}: ${e.fromLabel} -> ${e.toLabel} (${e.documentRefLabel})`
      )
      .join(" | "),
  ]);

  const today = new Date().toISOString().split("T")[0];
  exportSingleSheetExcel(`MMC_Vehicle_Lifecycle_Timeline_${today}.xlsx`, "Lifecycle Timeline", headers, rows);
}

export function exportLifecycleTimelineCsv(lifecycles: VehicleLifecycleRecord[]): void {
  const headers = [
    "S.No",
    "Chassis No (VIN)",
    "Engine No",
    "Model Name",
    "Color",
    "Purchase Date",
    "Invoice / Voucher",
    "Current Status",
    "Current Holder",
    "Delivery Date",
    "Full Journey Timeline",
  ];

  const rows = lifecycles.map((lc, idx) => [
    idx + 1,
    lc.chassisNumber,
    lc.engineNumber || "-",
    lc.modelName,
    lc.colorName || "-",
    lc.purchaseDate || "-",
    lc.supplierInvoiceNo || lc.purchaseVoucherNo || "-",
    lc.currentStatus,
    lc.currentHolderLabel,
    lc.deliveredDate || "-",
    lc.events
      .map(
        (e, i) =>
          `${i + 1}. ${formatAuditTimestamp(e.timestamp)} ${e.shortLabel} (${e.fromLabel} -> ${e.toLabel})`
      )
      .join(" -> "),
  ]);

  const csv = buildSafeCsvContent(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `MMC_Vehicle_Lifecycle_Timeline_${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportLifecycleTimelinePdf(
  lifecycles: VehicleLifecycleRecord[]
): Promise<void> {
  const headers = [
    "#",
    "Chassis No (VIN)",
    "Model / Color",
    "Purchase Date",
    "Journey Summary",
    "Current Holder",
    "Delivery Date",
  ];

  const rows = lifecycles.map((lc, idx) => [
    idx + 1,
    lc.chassisNumber,
    `${lc.modelName}${lc.colorName ? ` (${lc.colorName})` : ""}`,
    lc.purchaseDate || "-",
    `${lc.events.length} step${lc.events.length > 1 ? "s" : ""}: ${lc.events
      .map((e) => e.shortLabel)
      .join(" -> ")}`,
    lc.currentHolderLabel,
    lc.deliveredDate || lc.currentStatus,
  ]);

  await exportTablePdf({
    fileName: `MMC_Vehicle_Lifecycle_Timeline_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "Vehicle Lifecycle Audit Report (Purchase to Delivery)",
    subtitle: `${lifecycles.length} Bikes Tracked`,
    orientation: "landscape",
    meta: [
      { label: "Total Bikes Tracked", value: String(lifecycles.length) },
      {
        label: "Delivered / Sold",
        value: String(lifecycles.filter((l) => l.isDelivered).length),
      },
      {
        label: "In Stock / Pipeline",
        value: String(lifecycles.filter((l) => !l.isDelivered).length),
      },
      {
        label: "RTO Completed",
        value: String(lifecycles.filter((l) => l.isRtoDone).length),
      },
    ],
    headers,
    rows,
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 38 },
      3: { cellWidth: 24 },
      6: { cellWidth: 28 },
    },
  });
}

export function exportNormalizedEventsExcel(events: NormalizedAuditEvent[]): void {
  const headers = [
    "S.No",
    "Event Stage",
    "Chassis No (VIN)",
    "Engine No",
    "Model",
    "From",
    "To",
    "Reference",
    "Notes",
    "Operator",
    "Timestamp",
  ];

  const rows = events.map((e, idx) => [
    idx + 1,
    e.shortLabel,
    e.chassisNumber,
    e.engineNumber || "-",
    e.modelName,
    e.fromLabel,
    e.toLabel,
    e.documentRefLabel,
    e.notes,
    e.operator,
    formatAuditTimestamp(e.timestamp),
  ]);

  exportSingleSheetExcel(
    `MMC_Stock_Movement_Events_${new Date().toISOString().split("T")[0]}.xlsx`,
    "Movement Events",
    headers,
    rows
  );
}

export function exportNormalizedEventsCsv(events: NormalizedAuditEvent[]): void {
  const headers = [
    "S.No",
    "Event Stage",
    "Chassis No (VIN)",
    "Model",
    "From",
    "To",
    "Reference",
    "Notes",
    "Operator",
    "Timestamp",
  ];

  const rows = events.map((e, idx) => [
    idx + 1,
    e.shortLabel,
    e.chassisNumber,
    e.modelName,
    e.fromLabel,
    e.toLabel,
    e.documentRefLabel,
    e.notes,
    e.operator,
    formatAuditTimestamp(e.timestamp),
  ]);

  const csv = buildSafeCsvContent(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `MMC_Stock_Movement_Events_${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportNormalizedEventsPdf(events: NormalizedAuditEvent[]): Promise<void> {
  const headers = [
    "#",
    "Stage",
    "Chassis No (VIN)",
    "Model",
    "From -> To",
    "Reference",
    "Operator",
    "Timestamp",
  ];

  const rows = events.map((e, idx) => [
    idx + 1,
    e.shortLabel,
    e.chassisNumber,
    e.modelName,
    `${e.fromLabel} -> ${e.toLabel}`,
    e.documentRefLabel,
    e.operator,
    formatAuditTimestamp(e.timestamp),
  ]);

  await exportTablePdf({
    fileName: `MMC_Stock_Movement_Events_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "Stock Movement Event Audit Ledger",
    subtitle: `${events.length} Chronological Events`,
    orientation: "landscape",
    headers,
    rows,
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 28 },
      2: { cellWidth: 36 },
      7: { cellWidth: 28 },
    },
  });
}

export function exportSingleVehicleTimelinePdf(lifecycle: VehicleLifecycleRecord): Promise<void> {
  const headers = ["Step", "Date & Time", "Stage", "From -> To", "Reference", "Notes / Operator"];
  const rows = lifecycle.events.map((e, idx) => [
    `#${String(idx + 1).padStart(2, "0")}`,
    formatAuditTimestamp(e.timestamp),
    e.stageTitle,
    `${e.fromLabel} -> ${e.toLabel}`,
    e.documentRefLabel,
    `${e.notes}${e.operator ? ` (${e.operator})` : ""}`,
  ]);

  return exportTablePdf({
    fileName: `Timeline_${lifecycle.chassisNumber}.pdf`,
    title: `Complete Bike Lifecycle Audit: ${lifecycle.chassisNumber}`,
    subtitle: `${lifecycle.modelName}${lifecycle.colorName ? ` · ${lifecycle.colorName}` : ""}`,
    orientation: "landscape",
    meta: [
      { label: "Chassis No (VIN)", value: lifecycle.chassisNumber },
      { label: "Engine No", value: lifecycle.engineNumber || "-" },
      {
        label: "Purchase Cost",
        value: lifecycle.purchaseRate > 0 ? formatPdfInr(lifecycle.purchaseRate) : "-",
      },
      { label: "Current Status", value: lifecycle.currentHolderLabel },
    ],
    headers,
    rows,
    columnStyles: {
      0: { cellWidth: 14, halign: "center" },
      1: { cellWidth: 32 },
      4: { cellWidth: 32 },
    },
  });
}
