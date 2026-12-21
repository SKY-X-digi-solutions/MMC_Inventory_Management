import { YbcLedgerTxType } from "./accounts.schema";

/**
 * Client "MARUTHI MOTORS YBC ACCOUNT" Excel conventions (display layer only):
 * - DEBIT  = amount received / credited to the dealer (payments, coupons, offers, returns)
 * - CREDIT = amount billed to the dealer (vehicles, spares, payouts)
 * - BALANCE = DEBIT - CREDIT running total => NEGATIVE means the dealer owes Maruthi Motors.
 *
 * Firestore keeps the original accounting fields (`debit` = billed, `credit` = received);
 * these types describe the converted Excel-style view.
 */
export interface YbcStatementRow {
  key: string;
  date: string; // YYYY-MM-DD or "" for opening row
  particular: string;
  modelCode: string;
  billNo: string;
  debit: number;
  credit: number;
  balance: number;
  txType: YbcLedgerTxType | "OPENING";
  entryId?: string;
}

export interface YbcDealerStatement {
  subDealerId: string;
  dealerCode: string;
  dealerName: string;
  title: string; // e.g. "BALAJI MOTORS - KANDHILI"
  rows: YbcStatementRow[];
  totalDebit: number;
  totalCredit: number;
  closingBalance: number; // Excel sign
}

export interface YbcReportPeriod {
  fromDate: string; // YYYY-MM-DD (opening stock is counted before this date)
  asOfDate: string; // YYYY-MM-DD ("TODAY" block and closing figures)
}

export interface YbcStockCells {
  open: number;
  pur: number;
  tra: number | null; // null => blank (hub row, like the Excel)
  ret: number | null;
  sale: number;
  stock: number;
}

export interface YbcRegistrationCells {
  openPending: number;
  sale: number;
  regDone: number;
  closing: number;
}

export interface YbcTodayCells {
  pur: number;
  sale: number;
  tra: number | null;
  ret: number | null;
  regDone: number;
}

export interface YbcReportRow {
  key: string;
  kind: "DEALER" | "BRANCH";
  isHub: boolean;
  sNo: number | null;
  name: string; // DEALERS column
  loc: string; // LOC column (short code)
  subDealerId?: string;
  branchId?: string;
  amount: number | null; // Excel sign; null for own branches
  stock: YbcStockCells;
  registration: YbcRegistrationCells;
  today: YbcTodayCells;
}

export interface YbcReportTotals {
  amount: number;
  stock: Omit<YbcStockCells, "tra" | "ret"> & { tra: number; ret: number };
  registration: YbcRegistrationCells;
  today: Omit<YbcTodayCells, "tra" | "ret"> & { tra: number; ret: number };
}

export interface YbcMasterReport {
  period: YbcReportPeriod;
  rows: YbcReportRow[];
  totals: YbcReportTotals;
}

