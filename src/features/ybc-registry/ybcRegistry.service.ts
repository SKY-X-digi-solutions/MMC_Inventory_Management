import { getBranchById } from "@/core/config";
import { roundInr } from "@/shared/utils/currency";
import { exportSingleSheetExcel } from "@/shared/utils/excelExport";
import { exportTablePdf, formatPdfInr } from "@/shared/utils/pdfExport";
import { SubDealerInput, SubDealerRecord } from "./ybcRegistry.schema";

export function safeSubDealerId(raw: string): string {
  return raw.toUpperCase().trim().replace(/[^A-Z0-9_-]/g, "_");
}

export function buildSubDealerRecord(
  input: SubDealerInput,
  createdBy: string,
  existing?: SubDealerRecord | null
): SubDealerRecord {
  const now = new Date().toISOString();
  const branch = getBranchById(input.parentBranchId);
  const cleanCode = input.dealerCode.toUpperCase().trim();
  const subDealerId = input.subDealerId
    ? safeSubDealerId(input.subDealerId)
    : safeSubDealerId(`SD-${cleanCode}`);

  const openingBal = roundInr(Number(input.openingBalance) || 0);
  const openingStock = Math.max(0, Math.round(Number(input.openingStock) || 0));

  const prevSummary = existing?.stockFolderSummary;
  const openStock = prevSummary ? prevSummary.openStock : openingStock;
  const transferredIn = prevSummary ? prevSummary.transferredIn : 0;
  const returned = prevSummary ? prevSummary.returned : 0;
  const manualSold = prevSummary ? prevSummary.manualSold : 0;
  const closingWithDealer = Math.max(0, openStock + transferredIn - returned - manualSold);

  return {
    id: subDealerId,
    scopeId: branch.branchId,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    createdBy: createdBy || "Admin",
    isActive: true,
    subDealerId,
    dealerCode: cleanCode,
    dealerName: input.dealerName.trim(),
    dealerType: input.dealerType,
    parentBranchId: branch.branchId,
    parentBranchName: branch.branchName,
    city: input.city.trim(),
    rtoZone: input.rtoZone.trim(),
    contactPerson: input.contactPerson.trim(),
    mobile: input.mobile.trim(),
    address: input.address?.trim() || undefined,
    enableYbcLedger: input.dealerType === "YBC_SUB_DEALER" ? input.enableYbcLedger : false,
    syncToMmc: false,
    openingBalance: openingBal,
    currentBalance: existing ? existing.currentBalance : openingBal,
    stockFolderSummary: {
      openStock,
      transferredIn,
      returned,
      manualSold,
      closingWithDealer,
    },
  };
}

/**
 * Default 21 Maruthi Motors YBC Sub-Dealers & external outlets from the client's
 * MARUTHI MOTORS YBC ACCOUNT sheet (mapped to active branch Tirupattur BR001).
 */
export function buildDefaultMaruthiYbcDealers(
  createdBy: string = "System Seed"
): SubDealerRecord[] {
  const rows: {
    id: string;
    code: string;
    name: string;
    city: string;
    rto: string;
    contact: string;
    mobile: string;
    balance: number;
    openStock: number;
    tra: number;
    ret: number;
    sale: number;
    closing: number;
  }[] = [
    { id: "SD-KND", code: "KND", name: "Kandhili Sub-Dealer", city: "Kandhili", rto: "Tirupattur / Kandhili", contact: "K. Mohan", mobile: "+91 94432 78901", balance: -40976, openStock: 6, tra: 9, ret: 4, sale: 3, closing: 8 },
    { id: "SD-AMBUR", code: "AMBUR", name: "Muthu Auto Agency - Ambur", city: "Ambur", rto: "Vaniyambadi / Ambur", contact: "A. Muthu", mobile: "+91 94432 89012", balance: 1030257, openStock: 17, tra: 14, ret: 2, sale: 13, closing: 16 },
    { id: "SD-SVM-NTP", code: "SVM-NTP", name: "SVM Motors - Natrampalli", city: "Natrampalli", rto: "Tirupattur / Natrampalli", contact: "S. Venkatesan", mobile: "+91 94432 67890", balance: -51252, openStock: 7, tra: 16, ret: 4, sale: 12, closing: 7 },
    { id: "SD-KUPPAM", code: "KUPPAM", name: "Kuppam Two Wheeler Agency", city: "Kuppam", rto: "Kuppam / AP Border", contact: "P. Ramesh", mobile: "+91 94432 12345", balance: -519993, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-VELLORE", code: "VELLORE", name: "Vedha Motors - Vellore", city: "Vellore", rto: "Vellore RTO", contact: "V. Shankar", mobile: "+91 94432 23456", balance: -56089, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-ARAKK", code: "ARAKK", name: "Arakkonam Yamaha Center", city: "Arakkonam", rto: "Ranipet / Arakkonam", contact: "R. Mani", mobile: "+91 94432 34567", balance: -16149, openStock: 0, tra: 1, ret: 0, sale: 1, closing: 0 },
    { id: "SD-KRIS", code: "KRIS", name: "Sri Muthu Auto Agency - Krishnagiri", city: "Krishnagiri", rto: "Krishnagiri RTO", contact: "M. Kumar", mobile: "+91 94432 45678", balance: 13661, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-PS-HOSUR", code: "PS-HOSUR", name: "P.S. Motors - Hosur", city: "Hosur", rto: "Hosur RTO", contact: "P. Sundaram", mobile: "+91 94432 56789", balance: -1858784, openStock: 126, tra: 95, ret: 1, sale: 99, closing: 121 },
    { id: "SD-DHARMAPURI", code: "DHARMAPURI", name: "Sri Muthu Auto Agencies - Dharmapuri", city: "Dharmapuri", rto: "Dharmapuri RTO", contact: "D. Senthil", mobile: "+91 94432 67891", balance: 91, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-CSK", code: "CSK", name: "CSK Motors", city: "Tirupattur", rto: "Tirupattur RTO", contact: "C. Sivakumar", mobile: "+91 94432 78912", balance: 0, openStock: 1, tra: 0, ret: 0, sale: 0, closing: 1 },
    { id: "SD-MAHAVEER", code: "MAHAVEER", name: "Mahaveer Motors - TV.Malai", city: "Thiruvannamalai", rto: "Thiruvannamalai RTO", contact: "M. Paras", mobile: "+91 94432 89023", balance: 0, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-GUD", code: "GUD", name: "Gudiyatham Bike Agency", city: "Gudiyatham", rto: "Gudiyatham / Vellore", contact: "G. Anand", mobile: "+91 94432 90134", balance: 1, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-PENN", code: "PENN", name: "Pennagaram Auto Agency", city: "Pennagaram", rto: "Dharmapuri / Pennagaram", contact: "P. Murugan", mobile: "+91 94432 01245", balance: 21741, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-POCH", code: "POCH", name: "Pochampalli Two Wheelers", city: "Pochampalli", rto: "Krishnagiri / Pochampalli", contact: "K. Ravi", mobile: "+91 94432 12356", balance: -6082, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-KVP", code: "KVP", name: "Kaveripattinam Motors", city: "Kaveripattinam", rto: "Krishnagiri / KVP", contact: "S. Velu", mobile: "+91 94432 23467", balance: -9010, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-ALANG", code: "ALANG", name: "Gokul Motors - Alangayam", city: "Alangayam", rto: "Vaniyambadi / Alangayam", contact: "G. Gokul", mobile: "+91 94432 34578", balance: -8981, openStock: 0, tra: 1, ret: 0, sale: 1, closing: 0 },
    { id: "SD-WALAJA", code: "WALAJA", name: "Vishal Auto Agency - Walaja", city: "Walajapet", rto: "Ranipet / Walaja", contact: "V. Vishal", mobile: "+91 94432 45689", balance: -5659, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-GURU-POCH", code: "GURU-POCH", name: "Guru Motors - Pochampalli", city: "Pochampalli", rto: "Krishnagiri / Pochampalli", contact: "G. Palani", mobile: "+91 94432 56790", balance: 89145, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-GURU-BARGUR", code: "GURU-BARGUR", name: "Guru Motors - Bargur", city: "Bargur", rto: "Krishnagiri / Bargur", contact: "B. Balaji", mobile: "+91 94432 67801", balance: 3475, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-KARIMANGALAM", code: "KARIMANGALAM", name: "Karimangalam Auto Agency", city: "Karimangalam", rto: "Dharmapuri / Karimangalam", contact: "K. Elango", mobile: "+91 94432 78912", balance: -1561, openStock: 0, tra: 0, ret: 0, sale: 0, closing: 0 },
    { id: "SD-VNB", code: "VNB", name: "Vaniyambadi Outlet", city: "Vaniyambadi", rto: "Vaniyambadi TN-83Y", contact: "N. Vignesh", mobile: "+91 94432 90134", balance: 0, openStock: 6, tra: 23, ret: 4, sale: 18, closing: 7 },
  ];

  const now = new Date().toISOString();
  const branch = getBranchById("BR001");

  return rows.map((r) => ({
    id: r.id,
    scopeId: branch.branchId,
    createdAt: now,
    updatedAt: now,
    createdBy,
    isActive: true,
    subDealerId: r.id,
    dealerCode: r.code,
    dealerName: r.name,
    dealerType: "YBC_SUB_DEALER",
    parentBranchId: branch.branchId,
    parentBranchName: branch.branchName,
    city: r.city,
    rtoZone: r.rto,
    contactPerson: r.contact,
    mobile: r.mobile,
    enableYbcLedger: true,
    syncToMmc: false,
    openingBalance: r.balance,
    currentBalance: r.balance,
    stockFolderSummary: {
      openStock: r.openStock,
      transferredIn: r.tra,
      returned: r.ret,
      manualSold: r.sale,
      closingWithDealer: r.closing,
    },
  }));
}

export function exportYbcRegistryExcel(dealers: SubDealerRecord[]): void {
  const headers = [
    "Sub-Dealer ID",
    "Dealer Code",
    "Dealer Name",
    "Type",
    "Parent Branch",
    "City",
    "RTO Zone",
    "Contact",
    "Mobile",
    "YBC Ledger",
    "MMC Sync",
    "Opening Balance",
    "Current Balance",
    "Folder Closing Stock",
  ];
  const rows = dealers.map((d) => [
    d.subDealerId,
    d.dealerCode,
    d.dealerName,
    d.dealerType,
    `${d.parentBranchName} (${d.parentBranchId})`,
    d.city,
    d.rtoZone,
    d.contactPerson,
    d.mobile,
    d.enableYbcLedger ? "ENABLED" : "DISABLED",
    "NO",
    d.openingBalance,
    d.currentBalance,
    d.stockFolderSummary.closingWithDealer,
  ]);
  exportSingleSheetExcel(
    `MMC_YBC_Master_Registry_${new Date().toISOString().split("T")[0]}.xlsx`,
    "YBC Sub-Dealers",
    headers,
    rows
  );
}

export async function exportYbcRegistryPdf(dealers: SubDealerRecord[]): Promise<void> {
  const netBalance = dealers.reduce((s, d) => s + (d.currentBalance || 0), 0);
  const totalFolderStock = dealers.reduce(
    (s, d) => s + (d.stockFolderSummary?.closingWithDealer || 0),
    0
  );

  await exportTablePdf({
    fileName: `MMC_YBC_Master_Registry_${new Date().toISOString().split("T")[0]}.pdf`,
    title: "YBC & Sub-Dealer Master Registry Report",
    subtitle: `${dealers.length} Mapped Dealers`,
    orientation: "landscape",
    meta: [
      { label: "Total Mapped Dealers", value: String(dealers.length) },
      { label: "Folder Closing Stock", value: `${totalFolderStock} units` },
      {
        label: "Net Network Balance",
        value: `${netBalance < 0 ? "-" : "+"}${formatPdfInr(Math.abs(netBalance))}`,
      },
      { label: "MMC Sync Policy", value: "Disabled (Inventory Only)" },
    ],
    headers: [
      "S.No",
      "Code",
      "Dealer Name",
      "Parent Branch",
      "RTO Zone",
      "Contact / Mobile",
      "Folder Stock",
      "Current Balance",
      "Ledger",
    ],
    rows: dealers.map((d, i) => [
      i + 1,
      d.dealerCode,
      d.dealerName,
      d.parentBranchName,
      d.rtoZone || d.city,
      `${d.contactPerson || "-"} (${d.mobile || "-"})`,
      d.stockFolderSummary?.closingWithDealer ?? 0,
      `${d.currentBalance < 0 ? "-" : d.currentBalance > 0 ? "+" : ""}${formatPdfInr(Math.abs(d.currentBalance))}`,
      d.enableYbcLedger ? "ON" : "OFF",
    ]),
    columnStyles: {
      0: { cellWidth: 11, halign: "center" },
      1: { cellWidth: 22 },
      2: { cellWidth: 46 },
      3: { cellWidth: 32 },
      4: { cellWidth: 28 },
      5: { cellWidth: 52 },
      6: { cellWidth: 24, halign: "center" },
      7: { cellWidth: 40, halign: "right", fontStyle: "bold" },
      8: { cellWidth: 18, halign: "center" },
    },
  });
}

