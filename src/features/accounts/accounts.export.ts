import { exportMultiSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import { roundInr } from "@/shared/utils/currency";
import { VehicleReturnRecord } from "./accounts.schema";

/** Client-format YBC exports (REPORT workbook + dealer ledgers). */
export { downloadYbcAccountWorkbook, downloadDealerLedgerExcel } from "./ybcReport.excel";
export { downloadYbcReportPdf, downloadDealerLedgerPdf } from "./ybcReport.pdf";

export function downloadReturnsRegisterExcel(returns: VehicleReturnRecord[]): void {
  const stamp = new Date().toISOString().slice(0, 10);
  const summaryRows = returns.map((r, i) => [
    i + 1,
    r.returnNoteNo,
    r.dcNumber || "-",
    r.returnDate,
    r.sourceType === "BRANCH" ? "Own Branch" : "Sub-Dealer / YBC",
    r.fromSubDealerName || r.fromBranchName || "-",
    r.toBranchName,
    r.totalQuantity,
    r.totalCreditAmount,
    r.vehicleDetails || "-",
    r.reason,
    r.recordedBy,
  ]);

  const itemRows: (string | number)[][] = [];
  returns.forEach((r) => {
    r.items.forEach((it) => {
      itemRows.push([
        r.returnNoteNo,
        r.returnDate,
        r.fromSubDealerName || r.fromBranchName || "-",
        it.chassisNumber,
        it.engineNumber,
        it.modelCode,
        it.modelName,
        it.colorName,
        it.creditRate,
      ]);
    });
  });

  exportMultiSheetExcel(`MMC_Vehicle_Returns_${stamp}.xlsx`, [
    {
      name: "Returns Register",
      headers: [
        "S.No",
        "Return Note No",
        "DC Number",
        "Date",
        "Source Type",
        "Returned From",
        "Returned To",
        "Units",
        "Credit Value (INR)",
        "Vehicle Details",
        "Reason",
        "Recorded By",
      ],
      rows: summaryRows,
    },
    {
      name: "Returned Chassis",
      headers: [
        "Return Note No",
        "Date",
        "Returned From",
        "Chassis No",
        "Engine No",
        "Model Code",
        "Model Name",
        "Color",
        "Credit Rate (INR)",
      ],
      rows: itemRows,
    },
  ]);
}

export async function downloadReturnsRegisterPdf(
  returns: VehicleReturnRecord[]
): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10);
  const totalUnits = returns.reduce((s, r) => s + r.totalQuantity, 0);
  const totalCredit = roundInr(returns.reduce((s, r) => s + r.totalCreditAmount, 0));

  await exportTablePdf({
    fileName: `MMC_Vehicle_Returns_${stamp}.pdf`,
    title: "Vehicle Returns Register",
    subtitle: `${returns.length} Return Notes | ${totalUnits} Units Returned to Inventory`,
    orientation: "landscape",
    meta: [
      { label: "Total Return Notes", value: String(returns.length) },
      { label: "Total Units Returned", value: String(totalUnits) },
      { label: "Total YBC Credit Reversed", value: formatPdfInr(totalCredit) },
    ],
    headers: [
      "S.No",
      "Return Note No",
      "DC No",
      "Date",
      "Returned From",
      "Units",
      "Credit Value",
      "Vehicle Details",
      "Reason",
    ],
    rows: returns.map((r, i) => [
      i + 1,
      r.returnNoteNo,
      r.dcNumber || "-",
      r.returnDate,
      r.fromSubDealerName || r.fromBranchName || "-",
      r.totalQuantity,
      formatPdfInr(r.totalCreditAmount),
      r.vehicleDetails || "-",
      r.reason,
    ]),
  });
}

