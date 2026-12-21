import { BranchConfigItem, getLocalDealershipBranches } from "@/core/config";
import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import type { SubDealerRecord } from "@/features/ybc-registry";
import { roundInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { VehicleReturnRecord, YbcLedgerEntryRecord } from "./accounts.schema";
import { toExcelBalance } from "./ybcStatement.service";
import {
  YbcMasterReport,
  YbcRegistrationCells,
  YbcReportPeriod,
  YbcReportRow,
  YbcReportTotals,
} from "./ybcReport.schema";

type EventType = "PUR" | "TRA_IN" | "TRA_OUT" | "RET_OUT" | "RET_IN" | "SALE";

interface StockEvent {
  date: string;
  type: EventType;
  qty: number;
}

interface RegUnit {
  soldDate: string;
  doneDate: string | null;
}

const STOCK_SIGN: Record<EventType, number> = {
  PUR: 1,
  TRA_IN: 1,
  TRA_OUT: -1,
  RET_OUT: -1,
  RET_IN: 1,
  SALE: -1,
};

const BRANCH_STOCK_STATUSES = new Set([
  "AVAILABLE",
  "RESERVED",
  "TRANSFER_PENDING",
  "DAMAGED",
  "SERVICE",
  "RETURNED",
]);

const day = (v?: string | null): string => (v || "").slice(0, 10);
const dealerKey = (id: string) => `D:${id}`;
const branchKey = (id: string) => `B:${id}`;

export function defaultYbcReportPeriod(today = new Date()): YbcReportPeriod {
  const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
  return { fromDate: `${iso.slice(0, 7)}-01`, asOfDate: iso };
}

function isDealerHeld(v: VehicleRecord): boolean {
  return Boolean(v.currentSubDealerId) && v.currentHolderType !== "BRANCH";
}

function collectEvents(params: {
  vehicles: VehicleRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  hubId: string;
}) {
  const events = new Map<string, StockEvent[]>();
  const regUnits = new Map<string, RegUnit[]>();
  const push = (loc: string, date: string, type: EventType, qty: number) => {
    if (qty <= 0) return;
    const list = events.get(loc) || [];
    list.push({ date, type, qty });
    events.set(loc, list);
  };

  params.transfers.forEach((t) => {
    if (t.status === "CANCELLED" || t.isActive === false) return;
    const qty = t.items?.length || t.totalQuantity || 0;
    const date = day(t.dispatchDate || t.dispatchedAt || t.createdAt);
    push(branchKey(t.fromBranchId), date, "TRA_OUT", qty);
    if (t.toSubDealerId) {
      push(dealerKey(t.toSubDealerId), date, "TRA_IN", qty);
    } else if (t.toBranchId && t.status === "COMPLETED" && !t.isRemoteTarget) {
      push(branchKey(t.toBranchId), day(t.receivedAt || t.dispatchDate), "TRA_IN", qty);
    }
  });

  params.returns.forEach((r) => {
    if (r.isActive === false) return;
    const qty = r.totalQuantity || r.items?.length || 0;
    const date = day(r.returnDate || r.createdAt);
    if (r.fromSubDealerId) push(dealerKey(r.fromSubDealerId), date, "RET_OUT", qty);
    else if (r.fromBranchId) push(branchKey(r.fromBranchId), date, "RET_OUT", qty);
    push(branchKey(r.toBranchId || params.hubId), date, "RET_IN", qty);
  });

  params.vehicles.forEach((v) => {
    push(branchKey(params.hubId), day(v.inwardDate || v.createdAt), "PUR", 1);

    if (v.status !== "SOLD" && v.status !== "DELIVERED") return;
    const dealerSale = isDealerHeld(v);
    const loc = dealerSale ? dealerKey(v.currentSubDealerId as string) : branchKey(v.branchId);
    const soldDate = day(v.soldAt || v.updatedAt);
    push(loc, soldDate, "SALE", 1);

    if (dealerSale || v.registrationStatus) {
      const list = regUnits.get(loc) || [];
      list.push({
        soldDate,
        doneDate: v.registrationStatus === "DONE" ? day(v.registrationDoneAt || v.updatedAt) : null,
      });
      regUnits.set(loc, list);
    }
  });

  return { events, regUnits };
}

function sumEvents(
  list: StockEvent[],
  match: (e: StockEvent) => boolean,
  type?: EventType
): number {
  return list.reduce((s, e) => {
    if (!match(e)) return s;
    if (type) return e.type === type ? s + e.qty : s;
    return s + STOCK_SIGN[e.type] * e.qty;
  }, 0);
}

function buildRow(params: {
  base: Pick<YbcReportRow, "key" | "kind" | "isHub" | "name" | "loc" | "subDealerId" | "branchId">;
  amount: number | null;
  liveNow: number;
  events: StockEvent[];
  regUnits: RegUnit[];
  period: YbcReportPeriod;
}): YbcReportRow {
  const { base, events, regUnits, period, liveNow } = params;
  const { fromDate, asOfDate } = period;
  const inRange = (e: { date: string }) => e.date >= fromDate && e.date <= asOfDate;
  const isToday = (e: { date: string }) => e.date === asOfDate;
  const after = (e: { date: string }) => e.date > asOfDate;

  const stockClose = liveNow - sumEvents(events, after);
  const stockOpen = stockClose - sumEvents(events, inRange);

  const reg: YbcRegistrationCells = {
    openPending: regUnits.filter(
      (u) => u.soldDate < fromDate && (!u.doneDate || u.doneDate >= fromDate)
    ).length,
    sale: regUnits.filter((u) => u.soldDate >= fromDate && u.soldDate <= asOfDate).length,
    regDone: regUnits.filter((u) => u.doneDate && u.doneDate >= fromDate && u.doneDate <= asOfDate)
      .length,
    closing: 0,
  };
  reg.closing = Math.max(0, reg.openPending + reg.sale - reg.regDone);

  return {
    ...base,
    sNo: null,
    amount: params.amount,
    stock: {
      open: stockOpen,
      pur: sumEvents(events, inRange, "PUR"),
      tra: base.isHub ? null : sumEvents(events, inRange, "TRA_IN"),
      ret: base.isHub ? null : sumEvents(events, inRange, "RET_OUT"),
      sale: sumEvents(events, inRange, "SALE"),
      stock: stockClose,
    },
    registration: reg,
    today: {
      pur: sumEvents(events, isToday, "PUR"),
      sale: sumEvents(events, isToday, "SALE"),
      tra: base.isHub ? null : sumEvents(events, isToday, "TRA_IN"),
      ret: base.isHub ? null : sumEvents(events, isToday, "RET_OUT"),
      regDone: regUnits.filter((u) => u.doneDate === asOfDate).length,
    },
  };
}

function dealerBalanceAsOf(
  dealer: SubDealerRecord,
  entries: YbcLedgerEntryRecord[],
  asOfDate: string
): number {
  const stored = entries.reduce((s, e) => {
    if (day(e.entryDate) > asOfDate) return s;
    return s + (Number(e.debit) || 0) - (Number(e.credit) || 0);
  }, Number(dealer.openingBalance) || 0);
  return toExcelBalance(stored);
}

export function computeYbcReportTotals(rows: YbcReportRow[]): YbcReportTotals {
  const t: YbcReportTotals = {
    amount: 0,
    stock: { open: 0, pur: 0, tra: 0, ret: 0, sale: 0, stock: 0 },
    registration: { openPending: 0, sale: 0, regDone: 0, closing: 0 },
    today: { pur: 0, sale: 0, tra: 0, ret: 0, regDone: 0 },
  };
  rows.forEach((r) => {
    t.amount += r.amount || 0;
    t.stock.open += r.stock.open;
    t.stock.pur += r.stock.pur;
    t.stock.tra += r.stock.tra || 0;
    t.stock.ret += r.stock.ret || 0;
    t.stock.sale += r.stock.sale;
    t.stock.stock += r.stock.stock;
    t.registration.openPending += r.registration.openPending;
    t.registration.sale += r.registration.sale;
    t.registration.regDone += r.registration.regDone;
    t.registration.closing += r.registration.closing;
    t.today.pur += r.today.pur;
    t.today.sale += r.today.sale;
    t.today.tra += r.today.tra || 0;
    t.today.ret += r.today.ret || 0;
    t.today.regDone += r.today.regDone;
  });
  t.amount = roundInr(t.amount);
  return t;
}

/**
 * Builds the client "MARUTHI MOTORS YBC ACCOUNT" REPORT:
 * BALANCE | STOCK & SALES | REGISTRATION | TODAY — one row per sub-dealer, then the Tirupattur main branch.
 * Closing stock is anchored on live data; opening stock is derived by reversing period movements.
 */
export function buildYbcMasterReport(params: {
  dealers: SubDealerRecord[];
  entries: YbcLedgerEntryRecord[];
  vehicles: VehicleRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  period: YbcReportPeriod;
}): YbcMasterReport {
  const { dealers, entries, vehicles, transfers, returns, period } = params;
  const localBranches = getLocalDealershipBranches();
  const hub: BranchConfigItem = localBranches.find((b) => b.isHeadquarters) || localBranches[0];
  const { events, regUnits } = collectEvents({ vehicles, transfers, returns, hubId: hub.branchId });

  const entriesByDealer = new Map<string, YbcLedgerEntryRecord[]>();
  entries.forEach((e) => {
    const list = entriesByDealer.get(e.subDealerId) || [];
    list.push(e);
    entriesByDealer.set(e.subDealerId, list);
  });

  const rows: YbcReportRow[] = dealers.map((d) => {
    const held = vehicles.filter(
      (v) => v.status === "WITH_DEALER" && v.currentSubDealerId === d.subDealerId
    ).length;
    return buildRow({
      base: {
        key: dealerKey(d.subDealerId),
        kind: "DEALER",
        isHub: false,
        name: (d.dealerName || "").toUpperCase(),
        loc: d.dealerCode,
        subDealerId: d.subDealerId,
      },
      amount: dealerBalanceAsOf(d, entriesByDealer.get(d.subDealerId) || [], period.asOfDate),
      liveNow: d.stockFolderSummary ? d.stockFolderSummary.closingWithDealer || 0 : held,
      events: events.get(dealerKey(d.subDealerId)) || [],
      regUnits: regUnits.get(dealerKey(d.subDealerId)) || [],
      period,
    });
  });

  // Tirupattur is the only main branch (Yamaha main dealer). Every other location
  // (VNB, KND, AMBUR, ...) is a sub-dealer and appears above as a ledger row.
  const hubKey = branchKey(hub.branchId);
  rows.push(
    buildRow({
      base: {
        key: hubKey,
        kind: "BRANCH",
        isHub: true,
        name: hub.branchName.toUpperCase(),
        loc: hub.branchCode,
        branchId: hub.branchId,
      },
      amount: null,
      liveNow: vehicles.filter(
        (v) => v.branchId === hub.branchId && !isDealerHeld(v) && BRANCH_STOCK_STATUSES.has(v.status)
      ).length,
      events: events.get(hubKey) || [],
      regUnits: regUnits.get(hubKey) || [],
      period,
    })
  );

  rows.forEach((r, i) => {
    r.sNo = i + 1;
  });

  return { period, rows, totals: computeYbcReportTotals(rows) };
}
