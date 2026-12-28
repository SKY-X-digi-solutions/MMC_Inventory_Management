/**
 * EXACT colours of the client "MARUTHI MOTORS YBC ACCOUNT" Excel REPORT
 * (sampled from the client sheet). Do not soften — the client wants the same look.
 * One palette shared by the dashboard, the Excel export and the PDF export.
 */
export const YBC_COLORS = {
  green: "#92D050", // AMOUNT header, positive amount, SALE, REG DONE, TODAY SAL / REG DON
  orange: "#FF9900", // negative amount (dealer owes)
  cream: "#FFF2CC", // OPEN STO, TRA, RET, OPE PEN, TODAY PUR / TRA / RET
  pink: "#EA9999", // PUR, STOCK, REGISTRATION SALE, CLOS
  white: "#FFFFFF", // S.NO, DEALERS, LOC, zero amount
  link: "#0000FF", // dealer name hyperlinks (blue, underlined)
  border: "#000000", // thin black grid
  ledgerHeader: "#FBBC04", // dealer ledger header row (DATE | PARTICULAR | Chassis | ...)
  textOwes: "#DC2626", // negative balance text: - Red
  textAdvance: "#15803D", // excess / positive balance text: + Green
  amountOwesBg: "#FEF2F2", // soft red tint so - Red text stays crisp
  amountAdvanceBg: "#ECFDF5", // soft green tint so + Green text stays crisp
  debit: "#D97706", // orange-yellow debit entry color
  credit: "#2563EB", // blue credit entry color
  text: "#000000",
} as const;

export type YbcColorKey = "green" | "orange" | "cream" | "pink" | "white";

/** Column ids of the REPORT (one entry per data column, in sheet order). */
export type YbcReportColumn =
  | "sno"
  | "dealer"
  | "amount"
  | "loc"
  | "open"
  | "pur"
  | "tra"
  | "ret"
  | "sale"
  | "stock"
  | "regOpen"
  | "regSale"
  | "regDone"
  | "regClos"
  | "tPur"
  | "tSal"
  | "tTra"
  | "tRet"
  | "tReg";

/** Background colour per column, as in the client sheet. `amount` depends on the value. */
export const YBC_COLUMN_FILL: Record<Exclude<YbcReportColumn, "amount">, YbcColorKey> = {
  sno: "white",
  dealer: "white",
  loc: "white",
  open: "cream",
  pur: "pink",
  tra: "cream",
  ret: "cream",
  sale: "green",
  stock: "pink",
  regOpen: "cream",
  regSale: "pink",
  regDone: "green",
  regClos: "pink",
  tPur: "cream",
  tSal: "green",
  tTra: "cream",
  tRet: "cream",
  tReg: "green",
};

/** Negative = orange (dealer owes), positive = green (advance), zero / blank = white. */
export function ybcAmountColor(amount: number | null | undefined): YbcColorKey {
  if (amount === null || amount === undefined || Math.abs(amount) < 0.5) return "white";
  return amount < 0 ? "orange" : "green";
}

export function ybcFill(col: YbcReportColumn, amount?: number | null): string {
  if (col === "amount") {
    const k = ybcAmountColor(amount);
    if (k === "green") return YBC_COLORS.amountAdvanceBg;
    if (k === "orange") return YBC_COLORS.amountOwesBg;
    return YBC_COLORS.white;
  }
  return YBC_COLORS[YBC_COLUMN_FILL[col]];
}

/** AMOUNT text colour — `+ Green` for excess positive balance, `- Red` for negative balance. */
export function ybcAmountText(amount: number | null | undefined): string {
  const k = ybcAmountColor(amount);
  return k === "orange" ? YBC_COLORS.textOwes : k === "green" ? YBC_COLORS.textAdvance : YBC_COLORS.text;
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
