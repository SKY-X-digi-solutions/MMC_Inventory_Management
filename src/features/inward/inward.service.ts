import { detectSupplierPlantId } from "@/core/config";
import { parseNumericCell, roundInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { ParsedSheetResult, parseSpreadsheetBuffer } from "@/shared/utils/excelParser";
import { parsePdfInvoiceBuffer } from "@/shared/utils/pdfParser";
import {
  InwardGroupSummary,
  InwardStagingSession,
  ParsedInwardRow,
  RawHeaderAliases,
  YAMAHA_INVOICE_HEADER_ALIASES,
} from "./inward.schema";
import { NormalizedInwardUnit } from "../purchase-vouchers/purchaseVouchers.schema";

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function buildHeaderLookup(headers: string[]): Record<keyof RawHeaderAliases, string | null> {
  const normalizedPairs = headers.map((orig) => ({ orig, norm: normalizeHeader(orig) }));

  const findCol = (aliases: string[]): string | null => {
    for (const alias of aliases) {
      const exact = normalizedPairs.find((p) => p.norm === alias);
      if (exact) return exact.orig;
    }
    for (const alias of aliases) {
      const partial = normalizedPairs.find((p) => p.norm.includes(alias));
      if (partial) return partial.orig;
    }
    return null;
  };

  return {
    serialNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.serialNo),
    invoiceNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.invoiceNo),
    invoiceDate: findCol(YAMAHA_INVOICE_HEADER_ALIASES.invoiceDate),
    partyCode: findCol(YAMAHA_INVOICE_HEADER_ALIASES.partyCode),
    partyName: findCol(YAMAHA_INVOICE_HEADER_ALIASES.partyName),
    modelCode: findCol(YAMAHA_INVOICE_HEADER_ALIASES.modelCode),
    modelName: findCol(YAMAHA_INVOICE_HEADER_ALIASES.modelName),
    specCode: findCol(YAMAHA_INVOICE_HEADER_ALIASES.specCode),
    colorCode: findCol(YAMAHA_INVOICE_HEADER_ALIASES.colorCode),
    colorName: findCol(YAMAHA_INVOICE_HEADER_ALIASES.colorName),
    chassisNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.chassisNo),
    engineNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.engineNo),
    grossAmount: findCol(YAMAHA_INVOICE_HEADER_ALIASES.grossAmount),
    gstAmount: findCol(YAMAHA_INVOICE_HEADER_ALIASES.gstAmount),
    cessAmount: findCol(YAMAHA_INVOICE_HEADER_ALIASES.cessAmount),
    netAmount: findCol(YAMAHA_INVOICE_HEADER_ALIASES.netAmount),
    keyNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.keyNo),
    batteryNo: findCol(YAMAHA_INVOICE_HEADER_ALIASES.batteryNo),
  };
}

function isPdfDispatchBuffer(buffer: ArrayBuffer, fileName: string): boolean {
  if (fileName.toLowerCase().trim().endsWith(".pdf")) return true;
  const bytes = new Uint8Array(buffer.slice(0, 5));
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 // F
  );
}

export class InwardService {
  /**
   * Parses an uploaded Excel (.xlsx/.xls), CSV, or PDF invoice/dispatch file into unified sheet rows.
   */
  public static async parseDispatchBuffer(
    buffer: ArrayBuffer,
    fileName: string
  ): Promise<ParsedSheetResult> {
    if (isPdfDispatchBuffer(buffer, fileName)) {
      return parsePdfInvoiceBuffer(buffer, fileName);
    }
    return parseSpreadsheetBuffer(buffer);
  }

  public static extractIdentifierKeysFromSheet(sheet: ParsedSheetResult): {
    chassisList: string[];
    engineList: string[];
  } {
    const colMap = buildHeaderLookup(sheet.headers);
    const chassisList: string[] = [];
    const engineList: string[] = [];

    sheet.rows.forEach((raw) => {
      const ch = colMap.chassisNo ? (raw[colMap.chassisNo] || "").trim().toUpperCase() : "";
      const eng = colMap.engineNo ? (raw[colMap.engineNo] || "").trim().toUpperCase() : "";
      if (ch) chassisList.push(ch);
      if (eng) engineList.push(eng);
    });

    return { chassisList, engineList };
  }

  /**
   * Extracts raw Chassis and Engine strings from a spreadsheet buffer before parsing
   * so Firestore duplicate checks can run targeted documentId() queries (quota-safe).
   */
  public static extractIdentifierKeys(buffer: ArrayBuffer): {
    chassisList: string[];
    engineList: string[];
  } {
    return this.extractIdentifierKeysFromSheet(parseSpreadsheetBuffer(buffer));
  }

  public static parseSheetToSession(
    sheet: ParsedSheetResult,
    fileName: string,
    fallbackInvoiceNo: string,
    fallbackInvoiceDate: string,
    existingChassisSet: Set<string>,
    existingEngineSet: Set<string>
  ): InwardStagingSession {
    const { sheetName, headers, rows: rawRows } = sheet;
    const colMap = buildHeaderLookup(headers);

    if (!colMap.chassisNo) {
      throw new Error(
        "Missing 'Chassis No.' column in the uploaded file. Please check the file headers."
      );
    }

    const readVal = (r: Record<string, string>, col: string | null): string =>
      col ? (r[col] || "").trim() : "";

    const seenChassisInFile = new Set<string>();
    const seenEngineInFile = new Set<string>();
    const rows: ParsedInwardRow[] = [];

    rawRows.forEach((raw, idx) => {
      const chassisNumber = readVal(raw, colMap.chassisNo).toUpperCase();
      const engineNumber = readVal(raw, colMap.engineNo).toUpperCase();
      const invoiceNo = readVal(raw, colMap.invoiceNo) || fallbackInvoiceNo;
      const invoiceDate = normalizeToIsoDate(readVal(raw, colMap.invoiceDate), false) || fallbackInvoiceDate;
      const partyCode = readVal(raw, colMap.partyCode);
      const partyName = readVal(raw, colMap.partyName);
      const modelCode = readVal(raw, colMap.modelCode).toUpperCase();
      const specCode = readVal(raw, colMap.specCode).toUpperCase();
      const modelName = readVal(raw, colMap.modelName) || modelCode || "Yamaha Motorcycle";
      const colorCode = readVal(raw, colMap.colorCode).toUpperCase();
      const colorName = readVal(raw, colMap.colorName) || colorCode || "Standard";

      const gross = parseNumericCell(readVal(raw, colMap.grossAmount));
      const gst = parseNumericCell(readVal(raw, colMap.gstAmount));
      const cess = parseNumericCell(readVal(raw, colMap.cessAmount));
      const parsedNet = parseNumericCell(readVal(raw, colMap.netAmount));
      const net = parsedNet > 0 ? parsedNet : roundInr(gross + gst + cess);

      let isValid = true;
      let isDuplicate = false;
      let reason: string | undefined;

      if (!chassisNumber) {
        isValid = false;
        reason = "Missing Chassis Number";
      } else if (!engineNumber) {
        isValid = false;
        reason = "Missing Engine Number";
      } else if (seenChassisInFile.has(chassisNumber)) {
        isValid = false;
        isDuplicate = true;
        reason = "Duplicate Chassis No. in uploaded file";
      } else if (existingChassisSet.has(chassisNumber)) {
        isValid = false;
        isDuplicate = true;
        reason = "Chassis No. already registered in dealership stock";
      } else if (seenEngineInFile.has(engineNumber)) {
        isValid = false;
        isDuplicate = true;
        reason = "Duplicate Engine No. in uploaded file";
      } else if (existingEngineSet.has(engineNumber)) {
        isValid = false;
        isDuplicate = true;
        reason = "Engine No. already registered in dealership stock";
      }

      if (isValid) {
        seenChassisInFile.add(chassisNumber);
        seenEngineInFile.add(engineNumber);
      }

      rows.push({
        rowNumber: idx + 1,
        invoiceNo,
        invoiceDate,
        partyCode,
        partyName,
        modelCode,
        specCode,
        modelName,
        colorCode,
        colorName,
        chassisNumber,
        engineNumber,
        grossAmount: gross > 0 ? gross : net,
        gstAmount: gst,
        cessAmount: cess,
        netAmount: net,
        keyNumber: readVal(raw, colMap.keyNo),
        batteryNumber: readVal(raw, colMap.batteryNo),
        isValid,
        isDuplicate,
        reason,
      });
    });

    return this.summarizeSession(fileName, sheetName, rows);
  }

  public static parseWorkbook(
    buffer: ArrayBuffer,
    fileName: string,
    fallbackInvoiceNo: string,
    fallbackInvoiceDate: string,
    existingChassisSet: Set<string>,
    existingEngineSet: Set<string>
  ): InwardStagingSession {
    return this.parseSheetToSession(
      parseSpreadsheetBuffer(buffer),
      fileName,
      fallbackInvoiceNo,
      fallbackInvoiceDate,
      existingChassisSet,
      existingEngineSet
    );
  }

  private static summarizeSession(
    fileName: string,
    sheetName: string,
    rows: ParsedInwardRow[]
  ): InwardStagingSession {
    const valid = rows.filter((r) => r.isValid);
    const groupMap = new Map<string, InwardGroupSummary>();

    valid.forEach((r) => {
      const mCode = r.modelCode || r.modelName;
      const sCode = r.specCode || "STD";
      const cCode = r.colorCode || r.colorName;
      const groupKey = `${mCode}__${sCode}__${cCode}`;

      let grp = groupMap.get(groupKey);
      if (!grp) {
        grp = {
          groupKey,
          modelCode: mCode,
          specCode: sCode,
          modelName: r.modelName,
          colorCode: cCode,
          colorName: r.colorName,
          qty: 0,
          grossTotal: 0,
          gstTotal: 0,
          cessTotal: 0,
          netTotal: 0,
        };
        groupMap.set(groupKey, grp);
      }

      grp.qty += 1;
      grp.grossTotal = roundInr(grp.grossTotal + r.grossAmount);
      grp.gstTotal = roundInr(grp.gstTotal + r.gstAmount);
      grp.cessTotal = roundInr(grp.cessTotal + r.cessAmount);
      grp.netTotal = roundInr(grp.netTotal + r.netAmount);
    });

    const first = rows[0];
    const distinctInvoices = Array.from(new Set(valid.map((r) => r.invoiceNo).filter(Boolean)));

    return {
      importId: `IMP-${Date.now()}`,
      fileName,
      sheetName,
      detectedInvoiceNo: first?.invoiceNo || "",
      detectedInvoiceDate: first?.invoiceDate || new Date().toISOString().split("T")[0],
      detectedPartyCode: first?.partyCode || "",
      detectedPartyName: first?.partyName || "",
      detectedPlantId: detectSupplierPlantId(first?.partyName, first?.partyCode),
      distinctInvoices,
      totalRows: rows.length,
      validRows: valid.length,
      duplicateRows: rows.filter((r) => r.isDuplicate).length,
      invalidRows: rows.filter((r) => !r.isValid && !r.isDuplicate).length,
      validGrossTotal: roundInr(valid.reduce((s, r) => s + r.grossAmount, 0)),
      validGstTotal: roundInr(valid.reduce((s, r) => s + r.gstAmount, 0)),
      validCessTotal: roundInr(valid.reduce((s, r) => s + r.cessAmount, 0)),
      validNetTotal: roundInr(valid.reduce((s, r) => s + r.netAmount, 0)),
      groups: Array.from(groupMap.values()),
      rows,
    };
  }

  public static splitValidUnitsByInvoice(
    session: InwardStagingSession,
    overrideInvoiceNo: string,
    overrideInvoiceDate: string
  ): Map<string, NormalizedInwardUnit[]> {
    const valid = session.rows.filter((r) => r.isValid);
    const byInvoice = new Map<string, NormalizedInwardUnit[]>();

    valid.forEach((r) => {
      const invNo = (session.distinctInvoices.length <= 1 ? overrideInvoiceNo || r.invoiceNo : r.invoiceNo) || "YMH-INV";
      const unit: NormalizedInwardUnit = {
        chassisNumber: r.chassisNumber,
        engineNumber: r.engineNumber,
        modelCode: r.modelCode,
        specCode: r.specCode,
        modelName: r.modelName,
        colorCode: r.colorCode,
        colorName: r.colorName,
        grossAmount: r.grossAmount,
        gstAmount: r.gstAmount,
        cessAmount: r.cessAmount,
        netAmount: r.netAmount,
        keyNumber: r.keyNumber,
        batteryNumber: r.batteryNumber,
        invoiceNo: invNo,
        invoiceDate: overrideInvoiceDate || r.invoiceDate,
        partyCode: r.partyCode,
        partyName: r.partyName,
      };
      const existing = byInvoice.get(invNo) || [];
      existing.push(unit);
      byInvoice.set(invNo, existing);
    });

    return byInvoice;
  }

  public static buildSampleInvoiceCsvBuffer(): ArrayBuffer {
    const headers =
      "S.No,Invoice No. ,Invoice Date,Party Dealer Code,Party Network Code,Party Code,Party Name,Model Code,Model Name,Spec Code,Color Code,Color Name,Chassis No.,Engine No,Gross Amount,GST Amount,CESS Amount,Net Amount";
    const lines = [
      headers,
      "1.0,E126012181,20/11/2026,,,5288620,\"M/S India Yamaha Motor P Ltd, Surajpur, UP\",BXUD00,YAMAHA MT-15,010A,SMX,METALLIC BLACK,ME1RGA88BT0014964,G3N4E1377390,128365.54,23105.8,0.0,151471.34",
      "2.0,E126012181,20/11/2026,,,5288620,\"M/S India Yamaha Motor P Ltd, Surajpur, UP\",BXUC00,YAMAHA MT-15,010F,SMX,METALLIC BLACK,ME1RGA89BT0017895,G3N4E1377517,136432.29,24557.81,0.0,160990.10",
    ];
    return new TextEncoder().encode(lines.join("\n")).buffer;
  }
}

