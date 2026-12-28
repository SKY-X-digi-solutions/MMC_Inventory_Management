"use client";

import React from "react";
import { YBC_COLORS, YbcReportColumn, ybcAmountText, ybcFill } from "../ybcReport.colors";
import { YbcMasterReport, YbcReportRow, YbcReportTotals } from "../ybcReport.schema";

interface YbcMasterReportTableProps {
  report: YbcMasterReport;
  rows: YbcReportRow[];
  totals: YbcReportTotals;
  onOpenDealer: (subDealerId: string) => void;
  serialOffset?: number;
}

const BORDER = "border border-black";
const GROUP_TH = `${BORDER} py-1.5 px-2 text-center text-[14px] font-bold text-black bg-white whitespace-nowrap`;
const TH = `${BORDER} py-1.5 px-2 text-center text-[12px] font-bold text-black leading-tight whitespace-nowrap`;
const TD = `${BORDER} py-1.5 px-2 text-right tabular-nums text-[13px] text-black whitespace-nowrap`;

function q(v: number | null | undefined): string {
  return v === null || v === undefined || v === 0 ? "" : String(v);
}

function shortDate(iso: string): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
}

function amountText(v: number | null): string {
  if (v === null) return "";
  const n = Math.round(v);
  if (n > 0) return `+${n}`;
  return String(n);
}

const bg = (col: YbcReportColumn, amount?: number | null): React.CSSProperties => ({
  backgroundColor: ybcFill(col, amount),
});

/** Header columns after LOC (LOC is shown only once on the dashboard). */
const STOCK_COLS: [YbcReportColumn, string][] = [
  ["open", "OPEN STO"], ["pur", "PUR"], ["tra", "TRA"], ["ret", "RET"], ["sale", "SALE"], ["stock", "STOCK"],
];
const REG_COLS: [YbcReportColumn, string][] = [
  ["regOpen", "OPE PEN"], ["regSale", "SALE"], ["regDone", "REG DONE"], ["regClos", "CLOS"],
];
const TODAY_COLS: [YbcReportColumn, string][] = [
  ["tPur", "PUR"], ["tSal", "SAL"], ["tTra", "TRA"], ["tRet", "RET"], ["tReg", "REG DON"],
];

function cellValues(r: YbcReportRow): Record<string, string> {
  return {
    open: q(r.stock.open), pur: q(r.stock.pur), tra: q(r.stock.tra), ret: q(r.stock.ret),
    sale: q(r.stock.sale), stock: String(r.stock.stock),
    regOpen: q(r.registration.openPending), regSale: String(r.registration.sale),
    regDone: q(r.registration.regDone), regClos: String(r.registration.closing),
    tPur: q(r.today.pur), tSal: q(r.today.sale), tTra: q(r.today.tra), tRet: q(r.today.ret), tReg: q(r.today.regDone),
  };
}

/**
 * Dashboard version of the client "MARUTHI MOTORS YBC ACCOUNT" REPORT:
 * same blocks and colours as the Excel, with LOC shown once.
 * Negative AMOUNT (`-` Red) = dealer owes Maruthi Motors; positive excess (`+` Green) = advance.
 */
export const YbcMasterReportTable: React.FC<YbcMasterReportTableProps> = ({
  report,
  rows,
  totals: t,
  onOpenDealer,
  serialOffset,
}) => {
  const totalValues: Record<string, string> = {
    open: String(t.stock.open), pur: String(t.stock.pur), tra: String(t.stock.tra), ret: String(t.stock.ret),
    sale: String(t.stock.sale), stock: String(t.stock.stock),
    regOpen: String(t.registration.openPending), regSale: String(t.registration.sale),
    regDone: String(t.registration.regDone), regClos: String(t.registration.closing),
    tPur: String(t.today.pur), tSal: String(t.today.sale), tTra: String(t.today.tra),
    tRet: String(t.today.ret), tReg: String(t.today.regDone),
  };

  return (
    <div className="reports-table-scroll overflow-x-auto">
      <table className="w-full border-collapse text-left bg-white font-sans">
        <thead className="sticky top-0 z-10">
          <tr>
            <th colSpan={4} className={GROUP_TH}>BALANCE</th>
            <th colSpan={6} className={GROUP_TH}>STOCK &amp; SALES</th>
            <th colSpan={4} className={GROUP_TH}>REGISTRATION</th>
            <th colSpan={5} className={GROUP_TH}>TODAY &middot; {shortDate(report.period.asOfDate)}</th>
          </tr>
          <tr>
            <th className={TH} style={bg("sno")}>S.NO</th>
            <th className={TH} style={bg("dealer")}>DEALERS</th>
            <th className={TH} style={{ backgroundColor: YBC_COLORS.green }}>AMOUNT</th>
            <th className={TH} style={bg("loc")}>LOC</th>
            {[...STOCK_COLS, ...REG_COLS, ...TODAY_COLS].map(([col, label]) => (
              <th key={col} className={TH} style={bg(col)}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={19} className={`${BORDER} py-10 text-center text-sm text-slate-500`}>
                No accounts match the current filter.
              </td>
            </tr>
          ) : (
            rows.map((r, idx) => {
              const clickable = r.kind === "DEALER" && r.subDealerId;
              const vals = cellValues(r);
              return (
                <tr key={r.key} className={clickable ? "hover:brightness-95" : ""}>
                  <td
                    className={`${BORDER} py-1.5 px-2 text-center tabular-nums text-[13px] text-black whitespace-nowrap font-bold`}
                    style={bg("sno")}
                  >
                    {(serialOffset ?? 0) + idx + 1}
                  </td>
                  <td className={`${BORDER} py-1.5 px-3 text-center text-[13.5px] font-bold whitespace-nowrap`} style={bg("dealer")}>
                    {clickable ? (
                      <button
                        type="button"
                        onClick={() => onOpenDealer(r.subDealerId as string)}
                        className="underline cursor-pointer font-bold"
                        style={{ color: YBC_COLORS.link }}
                        title="Open dealer ledger"
                      >
                        {r.name}
                      </button>
                    ) : (
                      <span title="Tirupattur main branch">{r.name} (MAIN BRANCH)</span>
                    )}
                  </td>
                  <td
                    className={`${TD} font-bold text-center`}
                    style={{ ...bg("amount", r.amount), color: ybcAmountText(r.amount) }}
                  >
                    {amountText(r.amount)}
                  </td>
                  <td className={`${TD} text-center`} style={bg("loc")}>{r.loc}</td>
                  {[...STOCK_COLS, ...REG_COLS, ...TODAY_COLS].map(([col]) => (
                    <td key={col} className={TD} style={bg(col)}>{vals[col]}</td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <td className={TD} style={bg("sno")} />
            <td className={`${BORDER} py-1.5 px-3 text-center text-[13.5px] font-bold whitespace-nowrap`}>TOTAL</td>
            <td className={`${TD} font-bold text-center`} style={{ ...bg("amount", t.amount), color: ybcAmountText(t.amount) }}>{amountText(t.amount)}</td>
            <td className={`${TD} text-center font-bold`}>TOTAL</td>
            {[...STOCK_COLS, ...REG_COLS, ...TODAY_COLS].map(([col]) => (
              <td key={col} className={`${TD} font-bold`} style={bg(col)}>{totalValues[col]}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
