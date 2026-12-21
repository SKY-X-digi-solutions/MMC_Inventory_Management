"use client";

import React, { useEffect, useRef } from "react";
import { BookOpen } from "lucide-react";
import { formatInr } from "@/shared/utils/currency";
import { YbcDealerStatement, YbcStatementRow } from "../ybcReport.schema";
import { formatLedgerDate } from "../ybcStatement.service";

interface DealerLedgerTableProps {
  statement: YbcDealerStatement;
  rows: YbcStatementRow[]; // filtered view; balances stay as computed on the full ledger
}

const TH =
  "py-3 px-4 text-[12px] font-semibold uppercase tracking-wide text-slate-600 whitespace-nowrap border-b border-slate-200";
const TD = "py-3 px-4 text-[13px] whitespace-nowrap border-b border-slate-100";

/**
 * Dealer ledger in the client Excel layout:
 * DATE | PARTICULAR | MODEL | BILL NO | DEBIT | CREDIT | BALANCE (chronological, opening first).
 */
export const DealerLedgerTable: React.FC<DealerLedgerTableProps> = ({ statement, rows }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight; // latest entries visible, like the bottom of the sheet
  }, [statement.subDealerId, rows.length]);

  return (
    <div>
      <div className="px-4 py-3 flex items-center justify-between gap-2 bg-slate-50/70 border-b border-slate-200">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </span>
          <h3 className="text-[14px] font-semibold tracking-tight text-slate-900 truncate">
            {statement.title}
          </h3>
        </div>
        <span className="text-[12px] font-medium text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
          {Math.max(0, rows.length - 1)} {rows.length - 1 === 1 ? "entry" : "entries"}
        </span>
      </div>
      <div ref={scrollRef} className="max-h-[60vh] overflow-x-auto overflow-y-auto">
        <table className="w-full text-left border-separate border-spacing-0 min-w-[760px]">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              <th className={TH}>Date</th>
              <th className={TH}>Particular</th>
              <th className={TH}>Model</th>
              <th className={TH}>Bill No</th>
              <th className={`${TH} text-right`}>Debit (₹)</th>
              <th className={`${TH} text-right`}>Credit (₹)</th>
              <th className={`${TH} text-right`}>Balance (₹)</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[13px] text-slate-500">
                  No ledger lines match the current filter.
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const isOpening = r.txType === "OPENING";
                return (
                  <tr
                    key={r.key}
                    className={`transition-colors duration-150 ${
                      isOpening
                        ? "bg-amber-50/60 hover:bg-amber-50/90 font-semibold"
                        : "bg-white hover:bg-blue-50/40"
                    }`}
                  >
                    <td className={`${TD} text-slate-600 tabular-nums`}>
                      {formatLedgerDate(r.date)}
                    </td>
                    <td className={`${TD} text-slate-900 min-w-[240px]`}>{r.particular}</td>
                    <td className={`${TD} text-[12.5px] font-medium text-slate-600`}>
                      {r.modelCode}
                    </td>
                    <td className={`${TD} text-[12.5px] font-medium text-slate-600`}>
                      {r.billNo}
                    </td>
                    <td className={`${TD} text-right tabular-nums text-emerald-700 font-semibold`}>
                      {r.debit ? `₹${formatInr(r.debit)}` : ""}
                    </td>
                    <td className={`${TD} text-right tabular-nums text-blue-700 font-semibold`}>
                      {r.credit ? `₹${formatInr(r.credit)}` : ""}
                    </td>
                    <td
                      className={`${TD} text-right tabular-nums font-bold ${
                        r.balance < 0
                          ? "text-rose-700"
                          : r.balance > 0
                          ? "text-emerald-700"
                          : "text-slate-700"
                      }`}
                    >
                      ₹{formatInr(r.balance)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          <tfoot className="sticky bottom-0 z-10 bg-slate-100">
            <tr>
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 whitespace-nowrap" />
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 font-bold text-slate-900 whitespace-nowrap">
                TOTAL
              </td>
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 whitespace-nowrap" />
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 whitespace-nowrap" />
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 text-right font-bold tabular-nums text-emerald-700 whitespace-nowrap">
                ₹{formatInr(statement.totalDebit)}
              </td>
              <td className="py-3 px-4 text-[13px] border-t border-slate-200 text-right font-bold tabular-nums text-blue-700 whitespace-nowrap">
                ₹{formatInr(statement.totalCredit)}
              </td>
              <td
                className={`py-3 px-4 text-[13px] border-t border-slate-200 text-right font-bold tabular-nums whitespace-nowrap ${
                  statement.closingBalance < 0
                    ? "text-rose-700"
                    : statement.closingBalance > 0
                    ? "text-emerald-700"
                    : "text-slate-900"
                }`}
              >
                ₹{formatInr(statement.closingBalance)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

