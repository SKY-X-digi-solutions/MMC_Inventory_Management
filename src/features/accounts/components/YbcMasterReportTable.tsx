"use client";

import React from "react";
import { formatInr } from "@/shared/utils/currency";
import { YbcMasterReport, YbcReportRow, YbcReportTotals } from "../ybcReport.schema";

interface YbcMasterReportTableProps {
  report: YbcMasterReport;
  rows: YbcReportRow[];
  totals: YbcReportTotals;
  onOpenDealer: (subDealerId: string) => void;
}

const GROUP_TH = "py-1.5 px-2 text-center text-[11px] font-bold tracking-wide text-white";
const TH = "py-2 px-2 text-center text-[11px] font-semibold text-slate-600 whitespace-nowrap";
const TD = "py-2 px-2 text-center tabular-nums text-[12.5px] text-slate-700 whitespace-nowrap";
const GAP = "w-2 bg-white border-0 p-0";

function q(v: number | null | undefined): string {
  return v === null || v === undefined || v === 0 ? "" : String(v);
}

function shortDate(iso: string): string {
  return iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}` : "";
}

function amountClass(v: number | null): string {
  if (v === null) return "text-slate-400";
  if (v < 0) return "text-rose-700";
  if (v > 0) return "text-emerald-700";
  return "text-slate-600";
}

/**
 * On-screen replica of the client "MARUTHI MOTORS YBC ACCOUNT" REPORT sheet.
 * Negative AMOUNT = dealer owes Maruthi Motors (same as the Excel).
 */
export const YbcMasterReportTable: React.FC<YbcMasterReportTableProps> = ({
  report,
  rows,
  totals: t,
  onOpenDealer,
}) => {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-0 text-left">
        <thead className="sticky top-0 z-10">
          <tr>
            <th colSpan={3} className={`${GROUP_TH} bg-slate-800 rounded-tl-lg`}>BALANCE</th>
            <th className={GAP} />
            <th colSpan={7} className={`${GROUP_TH} bg-blue-800`}>STOCK &amp; SALES</th>
            <th className={GAP} />
            <th colSpan={5} className={`${GROUP_TH} bg-amber-700`}>REGISTRATION</th>
            <th className={GAP} />
            <th colSpan={6} className={`${GROUP_TH} bg-emerald-800 rounded-tr-lg`}>
              TODAY &middot; {shortDate(report.period.asOfDate)}
            </th>
          </tr>
          <tr className="bg-slate-50">
            <th className={TH}>S.NO</th>
            <th className={`${TH} text-left`}>DEALERS</th>
            <th className={`${TH} text-right`}>AMOUNT</th>
            <th className={GAP} />
            {["LOC", "OPEN STO", "PUR", "TRA", "RET", "SALE", "STOCK"].map((h) => (
              <th key={`s-${h}`} className={TH}>{h}</th>
            ))}
            <th className={GAP} />
            {["LOC", "OPE PEN", "SALE", "REG DONE", "CLOS"].map((h) => (
              <th key={`r-${h}`} className={TH}>{h}</th>
            ))}
            <th className={GAP} />
            {["LOC", "PUR", "SAL", "TRA", "RET", "REG DON"].map((h) => (
              <th key={`t-${h}`} className={TH}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={24} className="py-10 text-center text-sm text-slate-500">
                No accounts match the current filter.
              </td>
            </tr>
          ) : (
            rows.map((r) => {
              const clickable = r.kind === "DEALER" && r.subDealerId;
              return (
                <tr
                  key={r.key}
                  onClick={clickable ? () => onOpenDealer(r.subDealerId as string) : undefined}
                  className={`border-b border-slate-100 ${
                    clickable ? "cursor-pointer hover:bg-blue-50/50" : "bg-slate-50/70"
                  }`}
                  title={clickable ? "Open dealer ledger" : "Own branch"}
                >
                  <td className={`${TD} text-slate-500`}>{r.sNo}</td>
                  <td className="py-2 px-2 text-[12.5px] font-semibold text-slate-900 whitespace-nowrap">
                    {r.name}
                    {r.kind === "BRANCH" && (
                      <span className="ml-1.5 text-[10px] font-semibold text-slate-500">(BRANCH)</span>
                    )}
                  </td>
                  <td className={`${TD} text-right font-bold ${amountClass(r.amount)}`}>
                    {r.amount === null ? "" : formatInr(r.amount)}
                  </td>
                  <td className={GAP} />
                  <td className={`${TD} font-semibold text-slate-800`}>{r.loc}</td>
                  <td className={TD}>{q(r.stock.open)}</td>
                  <td className={TD}>{q(r.stock.pur)}</td>
                  <td className={`${TD} text-blue-700`}>{q(r.stock.tra)}</td>
                  <td className={`${TD} text-cyan-700`}>{q(r.stock.ret)}</td>
                  <td className={`${TD} text-emerald-700`}>{q(r.stock.sale)}</td>
                  <td className={`${TD} font-bold text-slate-900`}>{r.stock.stock}</td>
                  <td className={GAP} />
                  <td className={`${TD} font-semibold text-slate-800`}>{r.loc}</td>
                  <td className={TD}>{q(r.registration.openPending)}</td>
                  <td className={TD}>{q(r.registration.sale)}</td>
                  <td className={TD}>{q(r.registration.regDone)}</td>
                  <td className={`${TD} font-bold ${r.registration.closing > 0 ? "text-amber-700" : "text-slate-900"}`}>
                    {r.registration.closing}
                  </td>
                  <td className={GAP} />
                  <td className={`${TD} font-semibold text-slate-800`}>{r.loc}</td>
                  <td className={TD}>{q(r.today.pur)}</td>
                  <td className={TD}>{q(r.today.sale)}</td>
                  <td className={TD}>{q(r.today.tra)}</td>
                  <td className={TD}>{q(r.today.ret)}</td>
                  <td className={TD}>{q(r.today.regDone)}</td>
                </tr>
              );
            })
          )}
        </tbody>
        <tfoot>
          <tr className="bg-slate-100 font-bold">
            <td className={TD} />
            <td className="py-2.5 px-2 text-[12.5px] font-bold text-slate-900">TOTAL</td>
            <td className={`${TD} text-right font-bold ${amountClass(t.amount)}`}>{formatInr(t.amount)}</td>
            <td className={GAP} />
            <td className={`${TD} font-bold`}>TOTAL</td>
            <td className={`${TD} font-bold`}>{t.stock.open}</td>
            <td className={`${TD} font-bold`}>{t.stock.pur}</td>
            <td className={`${TD} font-bold`}>{t.stock.tra}</td>
            <td className={`${TD} font-bold`}>{t.stock.ret}</td>
            <td className={`${TD} font-bold`}>{t.stock.sale}</td>
            <td className={`${TD} font-bold text-slate-900`}>{t.stock.stock}</td>
            <td className={GAP} />
            <td className={`${TD} font-bold`}>TOTAL</td>
            <td className={`${TD} font-bold`}>{t.registration.openPending}</td>
            <td className={`${TD} font-bold`}>{t.registration.sale}</td>
            <td className={`${TD} font-bold`}>{t.registration.regDone}</td>
            <td className={`${TD} font-bold`}>{t.registration.closing}</td>
            <td className={GAP} />
            <td className={`${TD} font-bold`}>TOTAL</td>
            <td className={`${TD} font-bold`}>{t.today.pur}</td>
            <td className={`${TD} font-bold`}>{t.today.sale}</td>
            <td className={`${TD} font-bold`}>{t.today.tra}</td>
            <td className={`${TD} font-bold`}>{t.today.ret}</td>
            <td className={`${TD} font-bold`}>{t.today.regDone}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
