"use client";

import React from "react";
import { StockReportSubView } from "../reports.schema";
import { StockTrackerReport, TrackerUploadUnitRow } from "../stockTracker.service";

interface StockTrackerTablesProps {
  subView: Exclude<StockReportSubView, "aging">;
  report: StockTrackerReport;
  pagedUploadRows: TrackerUploadUnitRow[];
  onSelectModel?: (modelName: string) => void;
}

const CELL_BORDER = "border border-slate-300";
const NAVY_TH = `${CELL_BORDER} bg-[#1F4E78] text-white font-bold text-[12px] py-2 px-2.5 text-center whitespace-nowrap`;

function qtyDisplay(v: number): string {
  return String(v || 0);
}

export const StockTrackerTables: React.FC<StockTrackerTablesProps> = ({
  subView,
  report,
  pagedUploadRows,
  onSelectModel,
}) => {
  if (subView === "model-wise") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px] leading-snug bg-white">
          <thead>
            <tr>
              <th className={`${NAVY_TH} text-left min-w-[210px]`}>Model Name</th>
              {report.locations.map((loc) => (
                <th key={loc} className={`${NAVY_TH} min-w-[100px]`}>
                  {loc}
                </th>
              ))}
              <th className={`${NAVY_TH} min-w-[105px]`}>Overall Total</th>
            </tr>
          </thead>
          <tbody>
            {report.modelWiseRows.length === 0 ? (
              <tr>
                <td
                  colSpan={report.locations.length + 2}
                  className="py-10 text-center text-slate-500 border border-slate-200"
                >
                  No active vehicle stock matches the selected filter.
                </td>
              </tr>
            ) : (
              report.modelWiseRows.map((row) => (
                <tr key={row.modelName} className="hover:brightness-95 transition-[filter] duration-100">
                  <td
                    className={`${CELL_BORDER} bg-[#B6D7A8] font-semibold text-slate-900 py-1.5 px-3 text-left whitespace-nowrap`}
                  >
                    {onSelectModel ? (
                      <button
                        type="button"
                        onClick={() => onSelectModel(row.modelName)}
                        className="text-left hover:underline cursor-pointer font-semibold text-slate-900"
                        title={`View chassis & colour details for ${row.modelName}`}
                      >
                        {row.modelName}
                      </button>
                    ) : (
                      row.modelName
                    )}
                  </td>
                  {report.locations.map((loc) => {
                    const count = row.counts[loc] || 0;
                    return (
                      <td
                        key={`${row.modelName}-${loc}`}
                        className={`${CELL_BORDER} bg-[#D9D9D9]/65 py-1.5 px-2.5 text-center tabular-nums whitespace-nowrap ${
                          count > 0 ? "font-bold text-slate-950" : "font-normal text-slate-500"
                        }`}
                      >
                        {qtyDisplay(count)}
                      </td>
                    );
                  })}
                  <td
                    className={`${CELL_BORDER} bg-[#6D9EEB]/60 py-1.5 px-3 text-center font-bold tabular-nums text-slate-950 whitespace-nowrap`}
                  >
                    {qtyDisplay(row.overallTotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {report.modelWiseRows.length > 0 && (
            <tfoot>
              <tr>
                <td
                  className={`${CELL_BORDER} bg-[#6D9EEB] py-2 px-3 text-center font-bold text-slate-950 whitespace-nowrap`}
                >
                  GRAND TOTAL
                </td>
                {report.locations.map((loc) => (
                  <td
                    key={`grand-${loc}`}
                    className={`${CELL_BORDER} bg-[#6D9EEB] py-2 px-2.5 text-center font-bold tabular-nums text-slate-950 whitespace-nowrap`}
                  >
                    {qtyDisplay(report.grandTotalsByLocation[loc] || 0)}
                  </td>
                ))}
                <td
                  className={`${CELL_BORDER} bg-[#6D9EEB] py-2 px-3 text-center font-bold tabular-nums text-slate-950 whitespace-nowrap`}
                >
                  {qtyDisplay(report.grandTotal)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    );
  }

  if (subView === "model-colour") {
    return (
      <div className="reports-table-scroll overflow-x-auto">
        <table className="w-full border-collapse text-[12.5px] leading-snug bg-white">
          <thead>
            <tr>
              <th className={`${NAVY_TH} text-left min-w-[210px]`}>Model Name</th>
              <th className={`${NAVY_TH} text-left min-w-[180px]`}>Colour</th>
              {report.locations.map((loc) => (
                <th key={loc} className={`${NAVY_TH} min-w-[100px]`}>
                  {loc}
                </th>
              ))}
              <th className={`${NAVY_TH} min-w-[95px]`}>Total</th>
            </tr>
            <tr className="bg-[#B6D7A8]">
              <th className={`${CELL_BORDER} bg-[#B6D7A8] py-1.5 px-3 text-center font-bold text-slate-950`}>
                TOTAL ({report.grandTotal})
              </th>
              <th className={`${CELL_BORDER} bg-[#B6D7A8] py-1.5 px-2.5`} />
              {report.locations.map((loc) => (
                <th
                  key={`cm-total-${loc}`}
                  className={`${CELL_BORDER} bg-[#B6D7A8] py-1.5 px-2.5 text-center font-bold tabular-nums text-slate-950`}
                >
                  {qtyDisplay(report.colorMasterColumnTotals[loc] || 0)}
                </th>
              ))}
              <th
                className={`${CELL_BORDER} bg-[#B6D7A8] py-1.5 px-2.5 text-center font-bold tabular-nums text-slate-950`}
              >
                {qtyDisplay(report.grandTotal)}
              </th>
            </tr>
          </thead>
          <tbody>
            {report.colorMasterRows.length === 0 ? (
              <tr>
                <td
                  colSpan={report.locations.length + 3}
                  className="py-10 text-center text-slate-500 border border-slate-200"
                >
                  No colour master stock records found for the selected filter.
                </td>
              </tr>
            ) : (
              report.colorMasterRows.map((row) => (
                <tr key={row.key} className="hover:bg-blue-50/40 transition-colors duration-100">
                  {row.isFirstOfModel && (
                    <td
                      rowSpan={row.modelRowSpan}
                      className={`${CELL_BORDER} bg-slate-50/70 font-semibold text-slate-900 py-2 px-3 text-center align-middle whitespace-nowrap`}
                    >
                      {row.masterModel}
                    </td>
                  )}
                  <td className={`${CELL_BORDER} py-1.5 px-3 text-slate-800 whitespace-nowrap`}>
                    {row.color}
                  </td>
                  {report.locations.map((loc) => {
                    const count = row.counts[loc] || 0;
                    return (
                      <td
                        key={`${row.key}-${loc}`}
                        className={`${CELL_BORDER} py-1.5 px-2.5 text-center tabular-nums whitespace-nowrap ${
                          count > 0 ? "font-bold text-slate-950 bg-blue-50/40" : "text-slate-400"
                        }`}
                      >
                        {qtyDisplay(count)}
                      </td>
                    );
                  })}
                  <td
                    className={`${CELL_BORDER} bg-slate-50 py-1.5 px-2.5 text-center font-bold tabular-nums text-slate-900 whitespace-nowrap`}
                  >
                    {qtyDisplay(row.rowTotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    );
  }

  // Daily Stock Upload (Chassis / Unit List matching Sheet 1)
  return (
    <div className="reports-table-scroll overflow-x-auto">
      <table className="w-full border-collapse text-[12.5px] leading-snug bg-white">
        <thead>
          <tr>
            <th className={`${NAVY_TH} w-14`}>RNo</th>
            <th className={`${NAVY_TH} text-left`}>Master Model</th>
            <th className={`${NAVY_TH} text-left`}>Master Colour</th>
            <th className={`${NAVY_TH} text-left`}>Chassis No</th>
            <th className={`${NAVY_TH} text-left`}>Engine No</th>
            <th className={`${NAVY_TH} text-left`}>Branch / Dealer</th>
            <th className={`${NAVY_TH} text-left`}>Invoice Model</th>
            <th className={`${NAVY_TH}`}>Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {pagedUploadRows.length === 0 ? (
            <tr>
              <td colSpan={8} className="py-10 text-center text-slate-500">
                No active vehicles match the selected filter.
              </td>
            </tr>
          ) : (
            pagedUploadRows.map((u) => (
              <tr key={u.vehicleId} className="hover:bg-blue-50/40 transition-colors duration-100">
                <td className="py-2 px-2.5 text-center tabular-nums font-medium text-slate-500 border-b border-slate-100">
                  {u.rNo}
                </td>
                <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap border-b border-slate-100">
                  {u.masterModel}
                </td>
                <td className="py-2 px-3 text-slate-700 whitespace-nowrap border-b border-slate-100">
                  {u.masterColor}
                </td>
                <td className="py-2 px-3 font-mono font-semibold text-slate-900 whitespace-nowrap border-b border-slate-100">
                  {u.chassisNumber}
                </td>
                <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap border-b border-slate-100">
                  {u.engineNumber}
                </td>
                <td className="py-2 px-3 whitespace-nowrap border-b border-slate-100">
                  <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700">
                    {u.branchLocation}
                  </span>
                </td>
                <td className="py-2 px-3 text-xs text-slate-500 whitespace-nowrap border-b border-slate-100">
                  {u.rawModel}
                </td>
                <td className="py-2 px-3 text-center whitespace-nowrap border-b border-slate-100">
                  <span
                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      u.status === "WITH_DEALER"
                        ? "bg-indigo-50 text-indigo-700"
                        : u.status === "IN_TRANSIT"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {u.status}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
