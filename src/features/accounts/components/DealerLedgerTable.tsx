"use client";

import React, { useEffect, useRef } from "react";
import { formatInr } from "@/shared/utils/currency";
import { YbcDealerStatement, YbcStatementRow } from "../ybcReport.schema";
import { formatLedgerDate } from "../ybcStatement.service";

interface DealerLedgerTableProps {
  statement: YbcDealerStatement;
  rows: YbcStatementRow[]; // filtered view; balances stay as computed on the full ledger
}

const TH = "py-2.5 px-3 text-[11px] font-bold text-slate-700 whitespace-nowrap border-b border-slate-300";
const TD = "py-2 px-3 text-[12.5px] whitespace-nowrap";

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
      <div className="px-4 py-2.5 text-center text-sm font-bold tracking-wide text-slate-900 bg-slate-50 border-b border-slate-200">
        {statement.title}
      </div>
      <div ref={scrollRef} className="max-h-[60vh] overflow-auto">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr>
              <th className={TH}>DATE</th>
              <th className={TH}>PARTICULAR</th>
              <th className={TH}>MODEL</th>
              <th className={TH}>BILL NO</th>
              <th className={`${TH} text-right`}>DEBIT</th>
              <th className={`${TH} text-right`}>CREDIT</th>
              <th className={`${TH} text-right`}>BALANCE</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                  No ledger lines match the current filter.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr
                  key={r.key}
                  className={`border-b border-slate-100 hover:bg-blue-50/30 ${
                    r.txType === "OPENING" ? "bg-amber-50/60 font-semibold" : ""
                  }`}
                >
                  <td className={`${TD} text-slate-600 tabular-nums`}>{formatLedgerDate(r.date)}</td>
                  <td className={`${TD} text-slate-900 whitespace-normal min-w-[260px]`}>{r.particular}</td>
                  <td className={`${TD} font-mono text-[11.5px] text-slate-600`}>{r.modelCode}</td>
                  <td className={`${TD} font-mono text-[11.5px] text-slate-600`}>{r.billNo}</td>
                  <td className={`${TD} text-right tabular-nums text-emerald-700 font-semibold`}>
                    {r.debit ? formatInr(r.debit) : ""}
                  </td>
                  <td className={`${TD} text-right tabular-nums text-blue-800 font-semibold`}>
                    {r.credit ? formatInr(r.credit) : ""}
                  </td>
                  <td
                    className={`${TD} text-right tabular-nums font-bold ${
                      r.balance < 0 ? "text-rose-700" : r.balance > 0 ? "text-emerald-700" : "text-slate-700"
                    }`}
                  >
                    {formatInr(r.balance)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot className="sticky bottom-0 bg-slate-100">
            <tr>
              <td className={`${TD} border-t border-slate-300`} />
              <td className={`${TD} border-t border-slate-300 font-bold text-slate-900`}>TOTAL</td>
              <td className={`${TD} border-t border-slate-300`} />
              <td className={`${TD} border-t border-slate-300`} />
              <td className={`${TD} border-t border-slate-300 text-right font-bold tabular-nums text-emerald-700`}>
                {formatInr(statement.totalDebit)}
              </td>
              <td className={`${TD} border-t border-slate-300 text-right font-bold tabular-nums text-blue-800`}>
                {formatInr(statement.totalCredit)}
              </td>
              <td
                className={`${TD} border-t border-slate-300 text-right font-bold tabular-nums ${
                  statement.closingBalance < 0 ? "text-rose-700" : "text-emerald-700"
                }`}
              >
                {formatInr(statement.closingBalance)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

