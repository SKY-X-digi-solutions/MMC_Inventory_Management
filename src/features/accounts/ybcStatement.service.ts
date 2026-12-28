import type { SprintTransferRecord } from "@/features/transfers/transfers.schema";
import type { SubDealerRecord } from "@/features/ybc-registry";
import { roundInr } from "@/shared/utils/currency";
import { VehicleReturnRecord, YbcLedgerEntryRecord } from "./accounts.schema";
import { YbcDealerStatement, YbcStatementRow } from "./ybcReport.schema";

const PAYMENT_MODE_LABEL: Record<string, string> = {
  CASH: "CASH",
  BANK_TRANSFER: "BANK",
  UPI: "UPI",
  FINANCE_PAYOUT: "FINANCE",
  CHEQUE: "CHEQUE",
  ADJUSTMENT: "ADJ",
};

/** Converts a stored balance (+ = dealer owes) into the client Excel sign (- = dealer owes). */
export function toExcelBalance(storedBalance: number): number {
  const v = roundInr(-(Number(storedBalance) || 0));
  return Object.is(v, -0) ? 0 : v;
}

export function buildDealerLedgerTitle(dealerName: string, city?: string): string {
  const name = (dealerName || "").trim().toUpperCase();
  const c = (city || "").trim().toUpperCase();
  return c && !name.includes(c) ? `${name} - ${c}` : name;
}

function near(a: number, b: number): boolean {
  return Math.abs(roundInr(a) - roundInr(b)) < 1;
}

interface RawLine {
  particular: string;
  modelCode: string;
  billNo: string;
  debit: number; // Excel DEBIT (received)
  credit: number; // Excel CREDIT (billed)
}

function vehicleParticular(modelName: string | undefined, chassis: string, suffix = ""): string {
  const model = (modelName || "VEHICLE").trim().toUpperCase();
  return `${model} - ${chassis}${suffix}`;
}

/**
 * Expands one stored ledger entry into Excel-style line(s).
 * Legacy batch vehicle entries (one line per challan / return note) are split
 * into one line per chassis using the linked transfer / return record.
 */
function expandEntry(
  e: YbcLedgerEntryRecord,
  transfersByChallan: Map<string, SprintTransferRecord>,
  returnsByNote: Map<string, VehicleReturnRecord>
): RawLine[] {
  const billed = roundInr(Number(e.debit) || 0);
  const received = roundInr(Number(e.credit) || 0);
  const ref = e.referenceNo || e.voucherNo || "";

  if (e.chassisNumber) {
    const suffix =
      e.txType === "VEHICLE_RETURN"
        ? " - [RETURN]"
        : e.txType === "VEHICLE_PURCHASE_FROM_DEALER"
        ? " - [PURCHASED VEHICLE]"
        : "";
    return [
      {
        particular: vehicleParticular(e.modelName, e.chassisNumber, suffix),
        modelCode: e.modelCode || "",
        billNo: ref,
        debit: received,
        credit: billed,
      },
    ];
  }

  if (e.txType === "VEHICLE_DISPATCH") {
    const t = transfersByChallan.get(ref);
    const items = t?.items || [];
    const sum = items.reduce((s, it) => s + (Number(it.wholesaleRate) || 0), 0);
    if (items.length > 0 && near(sum, billed)) {
      return items.map((it) => ({
        particular: vehicleParticular(it.modelName, it.chassisNumber),
        modelCode: it.modelCode || "",
        billNo: ref,
        debit: 0,
        credit: roundInr(Number(it.wholesaleRate) || 0),
      }));
    }
  }

  if (e.txType === "VEHICLE_RETURN") {
    const r = returnsByNote.get(ref);
    const items = r?.items || [];
    const sum = items.reduce((s, it) => s + (Number(it.creditRate) || 0), 0);
    if (items.length > 0 && near(sum, received)) {
      return items.map((it) => ({
        particular: vehicleParticular(it.modelName, it.chassisNumber, " - [RETURN]"),
        modelCode: it.modelCode || "",
        billNo: ref,
        debit: roundInr(Number(it.creditRate) || 0),
        credit: 0,
      }));
    }
  }

  const mode = e.paymentMode ? PAYMENT_MODE_LABEL[e.paymentMode] : "";
  const desc = (e.description || "").trim();
  const particular =
    e.txType === "PAYMENT_RECEIVED" && mode && !desc.toUpperCase().includes(mode)
      ? `${desc}  (${mode})`
      : desc;

  return [{ particular, modelCode: "", billNo: e.referenceNo || "", debit: received, credit: billed }];
}

/**
 * Builds the dealer ledger exactly like the client sheet:
 * DATE | PARTICULAR | MODEL | BILL NO | DEBIT | CREDIT | BALANCE
 */
export function buildDealerStatement(params: {
  subDealerId: string;
  dealerCode: string;
  dealerName: string;
  city?: string;
  openingBalance: number; // stored sign (+ = dealer owes)
  entries: YbcLedgerEntryRecord[]; // already sorted by date asc
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  asOfDate?: string;
}): YbcDealerStatement {
  const transfersByChallan = new Map<string, SprintTransferRecord>();
  params.transfers.forEach((t) => {
    if (t.challanNumber) transfersByChallan.set(t.challanNumber, t);
  });
  const returnsByNote = new Map<string, VehicleReturnRecord>();
  params.returns.forEach((r) => {
    if (r.returnNoteNo) returnsByNote.set(r.returnNoteNo, r);
  });

  const opening = roundInr(Number(params.openingBalance) || 0);
  let balance = toExcelBalance(opening);
  const rows: YbcStatementRow[] = [
    {
      key: "OPENING",
      date: "",
      particular: "OPENING BALANCE",
      modelCode: "",
      billNo: "",
      debit: opening < 0 ? Math.abs(opening) : 0,
      credit: opening > 0 ? opening : 0,
      balance,
      txType: "OPENING",
    },
  ];

  let totalDebit = rows[0].debit;
  let totalCredit = rows[0].credit;

  params.entries
    .filter((e) => !params.asOfDate || (e.entryDate || "").slice(0, 10) <= params.asOfDate)
    .forEach((e) => {
      expandEntry(e, transfersByChallan, returnsByNote).forEach((line, idx) => {
        balance = roundInr(balance + line.debit - line.credit);
        totalDebit += line.debit;
        totalCredit += line.credit;
        rows.push({
          key: `${e.entryId}-${idx}`,
          date: (e.entryDate || "").slice(0, 10),
          particular: line.particular,
          modelCode: line.modelCode,
          billNo: line.billNo,
          debit: line.debit,
          credit: line.credit,
          balance: Object.is(balance, -0) ? 0 : balance,
          txType: e.txType,
          entryId: e.entryId,
        });
      });
    });

  return {
    subDealerId: params.subDealerId,
    dealerCode: params.dealerCode,
    dealerName: params.dealerName,
    title: buildDealerLedgerTitle(params.dealerName, params.city),
    rows,
    totalDebit: roundInr(totalDebit),
    totalCredit: roundInr(totalCredit),
    closingBalance: balance,
  };
}

/** D-Mmm-YYYY like the client ledger, e.g. 25-Nov-2026 (blank for empty). */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatLedgerDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return iso || "";
  return `${Number(iso.slice(8, 10))}-${MONTHS[Number(iso.slice(5, 7)) - 1]}-${iso.slice(0, 4)}`;
}

/** Builds one Excel-style ledger per dealer (used for the full YBC workbook export). */
export function buildAllDealerStatements(params: {
  dealers: SubDealerRecord[];
  entries: YbcLedgerEntryRecord[];
  transfers: SprintTransferRecord[];
  returns: VehicleReturnRecord[];
  asOfDate?: string;
}): YbcDealerStatement[] {
  const byDealer = new Map<string, YbcLedgerEntryRecord[]>();
  params.entries.forEach((e) => {
    const list = byDealer.get(e.subDealerId) || [];
    list.push(e);
    byDealer.set(e.subDealerId, list);
  });
  return params.dealers.map((d) =>
    buildDealerStatement({
      subDealerId: d.subDealerId,
      dealerCode: d.dealerCode,
      dealerName: d.dealerName,
      city: d.city,
      openingBalance: d.openingBalance || 0,
      entries: byDealer.get(d.subDealerId) || [],
      transfers: params.transfers,
      returns: params.returns,
      asOfDate: params.asOfDate,
    })
  );
}
