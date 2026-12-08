import { VehicleRecord, StockMovement, TransferRecord } from "@/types/inventory";
import { exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";

export class ExportService {
  /**
   * Export Current Stock Yard directly to Excel (.xlsx) via SheetJS
   */
  public static exportCurrentStock(vehicles: VehicleRecord[], branchName: string): void {
    const headers = [
      "Vehicle ID",
      "Model Name",
      "Model Code",
      "Color",
      "Chassis Number (VIN)",
      "Engine Number",
      "Key No",
      "Battery No",
      "Status",
      "Branch",
      "Purchase Rate (INR)",
      "Received Date",
    ];

    const rows = vehicles.map((v) => [
      v.vehicleId,
      v.modelName,
      v.modelCode || "",
      v.colorName,
      v.chassisNumber,
      v.engineNumber,
      v.keyNumber || "",
      v.batteryNumber || "",
      v.status,
      v.branchName || branchName,
      v.purchaseRate || 0,
      v.createdAt ? v.createdAt.split("T")[0] : "",
    ]);

    const dateStr = new Date().toISOString().split("T")[0];
    exportSingleSheetExcel(`MMC_Yamaha_Stock_${dateStr}.xlsx`, "Current Stock", headers, rows);
  }

  /**
   * Export Current Stock Yard directly to programmatic PDF via jsPDF + autoTable
   */
  public static async exportCurrentStockPdf(
    vehicles: VehicleRecord[],
    branchName: string
  ): Promise<void> {
    const availableCount = vehicles.filter((v) => v.status === "AVAILABLE").length;
    const totalValue = vehicles.reduce((sum, v) => sum + (v.purchaseRate || 0), 0);
    const dateStr = new Date().toISOString().split("T")[0];

    await exportTablePdf({
      fileName: `MMC_Yamaha_Stock_${dateStr}.pdf`,
      title: "Stock Yard — Current Vehicle Inventory",
      subtitle: `Branch: ${branchName}`,
      orientation: "landscape",
      meta: [
        { label: "Total Units", value: String(vehicles.length) },
        { label: "Available Stock", value: String(availableCount) },
        { label: "Total Stock Value", value: formatPdfInr(totalValue) },
        { label: "Branch Scope", value: branchName },
      ],
      headers: [
        "S.No",
        "Model Name",
        "Code",
        "Color",
        "Chassis No (VIN)",
        "Engine No",
        "Branch",
        "Status",
        "Purchase Cost",
        "Received",
      ],
      rows: vehicles.map((v, idx) => [
        idx + 1,
        v.modelName,
        v.modelCode || "-",
        v.colorName,
        v.chassisNumber,
        v.engineNumber,
        v.branchName || branchName,
        v.status,
        formatPdfInr(v.purchaseRate || 0),
        v.createdAt ? v.createdAt.split("T")[0] : "-",
      ]),
      columnStyles: {
        0: { cellWidth: 11, halign: "center" },
        1: { cellWidth: 39 },
        2: { cellWidth: 16 },
        3: { cellWidth: 32 },
        4: { cellWidth: 38 },
        5: { cellWidth: 27 },
        6: { cellWidth: 22 },
        7: { cellWidth: 22 },
        8: { cellWidth: 42, halign: "right", fontStyle: "bold" },
        9: { cellWidth: 24, halign: "center" },
      },
    });
  }

  /**
   * Export Stock Movement Audit Log to Excel (.xlsx)
   */
  public static exportMovementLedger(movements: StockMovement[]): void {
    const headers = [
      "Movement ID",
      "Chassis Number",
      "Movement Type",
      "Reference Type",
      "Reference ID",
      "From Branch",
      "To Branch",
      "Quantity",
      "Date Time",
      "Notes",
    ];

    const rows = movements.map((m) => [
      m.movementId,
      m.chassisNumber,
      m.movementType,
      m.referenceType,
      m.referenceId,
      m.fromBranchName || "",
      m.toBranchName || "",
      m.quantity,
      m.movementDate ? m.movementDate.replace("T", " ").slice(0, 19) : "",
      m.notes || "",
    ]);

    const dateStr = new Date().toISOString().split("T")[0];
    exportSingleSheetExcel(`MMC_Stock_Ledger_${dateStr}.xlsx`, "Movement Audit", headers, rows);
  }

  /**
   * Export Transfers List to Excel (.xlsx)
   */
  public static exportTransfers(transfers: TransferRecord[]): void {
    const headers = [
      "Transfer Number",
      "Transfer Type",
      "From Branch",
      "Destination",
      "Total Units",
      "Status",
      "Initiated Date",
      "Dispatched Date",
      "Received Date",
    ];

    const rows = transfers.map((t) => [
      t.transferNumber,
      t.transferType,
      t.fromBranchName,
      t.toBranchName || t.subDealerName || "",
      t.items.length,
      t.status,
      t.initiatedAt ? t.initiatedAt.split("T")[0] : "",
      t.dispatchedAt ? t.dispatchedAt.split("T")[0] : "",
      t.receivedAt ? t.receivedAt.split("T")[0] : "",
    ]);

    const dateStr = new Date().toISOString().split("T")[0];
    exportSingleSheetExcel(`MMC_Transfers_Report_${dateStr}.xlsx`, "Transfers", headers, rows);
  }
}
