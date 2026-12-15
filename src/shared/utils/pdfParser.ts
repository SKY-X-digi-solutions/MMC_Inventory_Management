import { parseNumericCell, roundInr } from "./currency";
import { normalizeToIsoDate } from "./date";
import type { ParsedSheetResult } from "./excelParser";

interface PdfSpan {
  str: string;
  x: number;
  y: number;
  w: number;
  endX: number;
}

interface PdfCell {
  text: string;
  x: number;
  endX: number;
  centerX: number;
}

interface PdfLine {
  pageNo: number;
  y: number;
  text: string;
  cells: PdfCell[];
}

interface PdfInvoiceMeta {
  invoiceNo: string;
  invoiceDate: string;
  partyCode: string;
  partyName: string;
}

type TableRole =
  | "serialNo"
  | "invoiceNo"
  | "invoiceDate"
  | "partyCode"
  | "partyName"
  | "modelCode"
  | "modelName"
  | "specCode"
  | "colorCode"
  | "colorName"
  | "chassisNo"
  | "engineNo"
  | "keyNo"
  | "batteryNo"
  | "keyBattery"
  | "modelSpecCombined"
  | "voucherInvoiceCombined"
  | "qty"
  | "grossAmount"
  | "gstAmount"
  | "cgstAmount"
  | "sgstAmount"
  | "cessAmount"
  | "netAmount";

interface HeaderColumn {
  role: TableRole;
  rawLabel: string;
  x: number;
  endX: number;
  centerX: number;
  isRightAligned: boolean;
}

interface SummaryPricingEntry {
  modelName: string;
  modelCode: string;
  specCode: string;
  colorCode: string;
  colorName: string;
  unitGross: number;
  unitGst: number;
  unitCess: number;
  unitNet: number;
}

const STANDARD_HEADERS = [
  "S.No",
  "Invoice No.",
  "Invoice Date",
  "Party Code",
  "Party Name",
  "Model Code",
  "Model Name",
  "Spec Code",
  "Color Code",
  "Color Name",
  "Chassis No.",
  "Engine No",
  "Key No",
  "Battery No",
  "Gross Amount",
  "GST Amount",
  "CESS Amount",
  "Net Amount",
];

const RIGHT_ALIGNED_ROLES = new Set<TableRole>([
  "qty",
  "grossAmount",
  "gstAmount",
  "cgstAmount",
  "sgstAmount",
  "cessAmount",
  "netAmount",
]);

function normToken(text: string): string {
  return text.trim().toLowerCase().replace(/[^a-z0-9#]/g, "");
}

function classifyHeaderCell(label: string): TableRole | null {
  const n = normToken(label);
  if (!n) return null;

  if (n === "#" || n === "sno" || n === "srno" || n === "slno" || n === "serialno") {
    return "serialNo";
  }
  if (n.includes("voucher") && n.includes("invoice")) {
    return "voucherInvoiceCombined";
  }
  if ((n.includes("model") && n.includes("spec")) || n === "modelcodespec") {
    return "modelSpecCombined";
  }
  if (n.includes("key") && n.includes("battery")) {
    return "keyBattery";
  }
  if (
    n === "chassis" ||
    n === "chassisno" ||
    n === "chassisnumber" ||
    n === "chassisnovin" ||
    n === "vin" ||
    n === "frameno" ||
    n.includes("chassisno")
  ) {
    return "chassisNo";
  }
  if (
    n === "engine" ||
    n === "engineno" ||
    n === "enginenumber" ||
    n === "motorno" ||
    n.includes("engineno")
  ) {
    return "engineNo";
  }
  if (n === "invoiceno" || n === "invoicenumber" || n === "invno" || n === "billno") {
    return "invoiceNo";
  }
  if (n === "invoicedate" || n === "invdate" || n === "billdate") {
    return "invoiceDate";
  }
  if (n === "partycode" || n === "vendorcode" || n === "suppliercode") {
    return "partyCode";
  }
  if (
    n === "partyname" ||
    n === "suppliername" ||
    n === "vendorname" ||
    n === "partydescription"
  ) {
    return "partyName";
  }
  if (n === "modelcode" || n === "itemcode") {
    return "modelCode";
  }
  if (n === "modelname" || n === "vehiclename" || n === "model" || n === "description") {
    return "modelName";
  }
  if (n === "speccode" || n === "variantcode" || n === "spec" || n === "variant") {
    return "specCode";
  }
  if (n === "colorcode" || n === "colourcode") {
    return "colorCode";
  }
  if (
    n === "color" ||
    n === "colour" ||
    n === "colorname" ||
    n === "colourname" ||
    n === "shade"
  ) {
    return "colorName";
  }
  if (n === "keyno" || n === "keynumber" || n === "key") {
    return "keyNo";
  }
  if (n === "batteryno" || n === "batterynumber" || n === "battery") {
    return "batteryNo";
  }
  if (n === "qty" || n === "quantity" || n === "units") {
    return "qty";
  }
  if (
    n === "gross" ||
    n === "grossamount" ||
    n === "basicprice" ||
    n === "taxablevalue" ||
    n === "purchaserate" ||
    n === "baseprice" ||
    n === "rate"
  ) {
    return "grossAmount";
  }
  if (
    n === "gst" ||
    n === "gstamount" ||
    n === "taxamount" ||
    n === "igst" ||
    n === "igstamount" ||
    n === "totalgst" ||
    n === "totaltax" ||
    n === "cgstsgst"
  ) {
    return "gstAmount";
  }
  if (n.startsWith("cgst")) {
    return "cgstAmount";
  }
  if (n.startsWith("sgst") || n.startsWith("ugst") || n.startsWith("utgst")) {
    return "sgstAmount";
  }
  if (n === "cess" || n === "cessamount") {
    return "cessAmount";
  }
  if (
    n === "net" ||
    n === "nettotal" ||
    n === "netamount" ||
    n === "totalamount" ||
    n === "invoicevalue" ||
    n === "grandtotal" ||
    n === "netprice" ||
    n === "amount" ||
    n === "total"
  ) {
    return "netAmount";
  }

  return null;
}

function isFooterOrNoiseLine(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (/^page\s+\d+(\s+of\s+\d+)?$/i.test(t)) return true;
  if (/^maruthi\s+motors\b.*\bsystem\s+generated\b/i.test(t)) return true;
  if (/^generated\s*:/i.test(t)) return true;
  if (/^authorized\s+signatory/i.test(t)) return true;
  if (/^gross\s+taxable\s+value\b/i.test(t)) return true;
  if (/^grand\s+net\s+total\b/i.test(t)) return true;
  return false;
}

function cleanPlaceholder(val?: string): string {
  const trimmed = (val || "").trim();
  if (!trimmed || trimmed === "-" || trimmed === "—" || trimmed === "N/A" || trimmed === "NA") {
    return "";
  }
  return trimmed;
}

/**
 * Splits combined cells such as "YAMAHA MT-15\nBXUD00 / 010A" or "BXUD00/010A".
 */
function parseModelSpecText(raw: string): {
  modelName: string;
  modelCode: string;
  specCode: string;
} {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return { modelName: "", modelCode: "", specCode: "" };
  }

  let modelName = "";
  let modelCode = "";
  let specCode = "";

  const codePairRegex = /\b([A-Z0-9]{4,8})\s*\/\s*([A-Z0-9]{2,6})\b/;
  for (const line of lines) {
    const pairMatch = line.match(codePairRegex);
    if (pairMatch) {
      modelCode = pairMatch[1].toUpperCase();
      specCode = pairMatch[2].toUpperCase();
      const remainder = line.replace(pairMatch[0], "").trim();
      if (remainder && !modelName) {
        modelName = remainder;
      }
    } else if (/^[A-Z0-9]{5,8}$/.test(line) && /\d/.test(line) && !modelCode) {
      modelCode = line.toUpperCase();
    } else if (!modelName) {
      modelName = line;
    }
  }

  return { modelName, modelCode, specCode };
}

/**
 * Splits "METALLIC BLACK (SMX)" into { colorName: "METALLIC BLACK", colorCode: "SMX" }.
 */
function parseColorText(raw: string): { colorName: string; colorCode: string } {
  const cleaned = cleanPlaceholder(raw).replace(/\s*\r?\n\s*/g, " ");
  if (!cleaned) return { colorName: "", colorCode: "" };
  const match = cleaned.match(/^(.*?)\s*\(([A-Z0-9-]{2,8})\)\s*$/i);
  if (match) {
    return {
      colorName: match[1].trim(),
      colorCode: match[2].trim().toUpperCase(),
    };
  }
  return { colorName: cleaned, colorCode: "" };
}

function parseKeyBatteryText(raw: string): { keyNo: string; batteryNo: string } {
  const cleaned = cleanPlaceholder(raw).replace(/\s*\r?\n\s*/g, " ");
  if (!cleaned) return { keyNo: "", batteryNo: "" };

  const keyMatch = cleaned.match(/\bK\s*:\s*([^|]+?)(?=\s*\||$)/i);
  const batMatch = cleaned.match(/\bB\s*:\s*([^|]+?)(?=\s*\||$)/i);

  return {
    keyNo: cleanPlaceholder(keyMatch?.[1]),
    batteryNo: cleanPlaceholder(batMatch?.[1]),
  };
}

function parseVoucherInvoiceText(raw: string): string {
  const parts = raw
    .split(/[\r\n|]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    if (!p.includes("/PV/") && /^[A-Z0-9-]{5,}$/i.test(p)) {
      return p;
    }
  }
  return "";
}

function buildLineGroups(spans: PdfSpan[], pageNo: number): PdfLine[] {
  const sorted = [...spans].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 2) return b.y - a.y;
    return a.x - b.x;
  });

  const groups: { y: number; spans: PdfSpan[] }[] = [];
  for (const span of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(span.y - last.y) <= 3.2) {
      last.spans.push(span);
    } else {
      groups.push({ y: span.y, spans: [span] });
    }
  }

  return groups.map((group) => {
    const rowSpans = [...group.spans].sort((a, b) => a.x - b.x);
    const cells: PdfCell[] = [];

    for (const span of rowSpans) {
      const text = span.str.trim();
      if (!text) continue;

      const prev = cells[cells.length - 1];
      const gap = prev ? span.x - prev.endX : Infinity;

      if (prev && gap <= 2.4) {
        const joiner = gap <= 0.9 ? "" : " ";
        prev.text = `${prev.text}${joiner}${text}`.trim();
        prev.endX = Math.max(prev.endX, span.endX);
        prev.centerX = (prev.x + prev.endX) / 2;
      } else {
        cells.push({
          text,
          x: span.x,
          endX: span.endX,
          centerX: (span.x + span.endX) / 2,
        });
      }
    }

    return {
      pageNo,
      y: group.y,
      text: cells.map((c) => c.text).join(" ").trim(),
      cells,
    };
  });
}

function extractInvoiceMetadata(lines: PdfLine[]): PdfInvoiceMeta {
  const meta: PdfInvoiceMeta = {
    invoiceNo: "",
    invoiceDate: "",
    partyCode: "",
    partyName: "",
  };

  const headLines = lines.slice(0, 60);

  for (let i = 0; i < headLines.length; i++) {
    const line = headLines[i];
    const lineText = line.text;

    if (!meta.invoiceNo) {
      const invInline = lineText.match(
        /(?:Supplier\s+)?Invoice\s*(?:No\.?|Number|#)?\s*[:\-]\s*([A-Z0-9][A-Z0-9\/-]{4,})/i
      );
      if (invInline) {
        meta.invoiceNo = invInline[1].trim();
      }
    }

    if (!meta.partyName) {
      const supMatch = lineText.match(/^(?:Supplier|Vendor|Party)\s*:\s*(.+)$/i);
      if (supMatch) {
        meta.partyName = supMatch[1].trim();
      }
    }

    for (const cell of line.cells) {
      const upper = cell.text.toUpperCase();

      if (upper.includes("SUPPLIER INVOICE") || upper === "INVOICE NO" || upper === "INVOICE NO.") {
        // Check cell directly below at matching X
        for (let j = i + 1; j < Math.min(i + 5, headLines.length); j++) {
          if (headLines[j].pageNo !== line.pageNo) break;
          if (line.y - headLines[j].y > 28) break;
          const below = headLines[j].cells.find((c) => Math.abs(c.x - cell.x) <= 45);
          if (below) {
            const invDatePair = below.text.match(
              /^([A-Z0-9][A-Z0-9\/-]{4,})\s*\(([^)]+)\)$/i
            );
            if (invDatePair) {
              if (!meta.invoiceNo) meta.invoiceNo = invDatePair[1].trim();
              const iso = normalizeToIsoDate(invDatePair[2].trim(), false);
              if (iso && !meta.invoiceDate) meta.invoiceDate = iso;
            } else if (!meta.invoiceNo && /^[A-Z0-9][A-Z0-9\/-]{4,}$/i.test(below.text.trim())) {
              meta.invoiceNo = below.text.trim();
            }
          }
        }
      }

      if (upper.includes("DISPATCH PLANT") || upper.includes("PARTY CODE")) {
        for (let j = i + 1; j < Math.min(i + 5, headLines.length); j++) {
          if (headLines[j].pageNo !== line.pageNo) break;
          if (line.y - headLines[j].y > 28) break;
          const below = headLines[j].cells.find((c) => Math.abs(c.x - cell.x) <= 45);
          if (below) {
            const codeInParens = below.text.match(/\((\d{5,8})\)/);
            if (codeInParens && !meta.partyCode) {
              meta.partyCode = codeInParens[1];
            } else if (/^\d{5,8}$/.test(below.text.trim()) && !meta.partyCode) {
              meta.partyCode = below.text.trim();
            }
            if (!meta.partyName) {
              if (/surajpur/i.test(below.text)) {
                meta.partyName = "M/S India Yamaha Motor P Ltd, Surajpur, UP";
              } else if (/chennai|oragadam|vallam/i.test(below.text)) {
                meta.partyName = "M/S India Yamaha Motor P Ltd, Chennai, TN";
              }
            }
          }
        }
      }

      if (upper.includes("INVOICE DATE")) {
        const inlineDate = cell.text.match(/(\d{1,4}[\/-]\d{1,2}[\/-]\d{2,4})/);
        if (inlineDate) {
          const iso = normalizeToIsoDate(inlineDate[1], false);
          if (iso && !meta.invoiceDate) meta.invoiceDate = iso;
        }
      }
    }

    if (!meta.invoiceDate) {
      const dateMatch = lineText.match(
        /\b(\d{4}-\d{2}-\d{2}|\d{2}[\/-]\d{2}[\/-]\d{4})\b/
      );
      if (dateMatch && !/^Generated:/i.test(lineText)) {
        const iso = normalizeToIsoDate(dateMatch[1], false);
        if (iso) meta.invoiceDate = iso;
      }
    }

    if (!meta.partyCode) {
      const codeMatch = lineText.match(/\((\d{6,8})\)|\bParty\s+Code\s*[:\-]\s*(\d{5,8})/i);
      if (codeMatch) {
        meta.partyCode = (codeMatch[1] || codeMatch[2] || "").trim();
      }
    }
  }

  return meta;
}

function mergeVerticalCells(primary: PdfCell[], secondary: PdfCell[]): PdfCell[] {
  const merged = primary.map((c) => ({ ...c }));
  for (const extra of secondary) {
    let target: PdfCell | undefined;
    let bestDist = Infinity;
    for (const candidate of merged) {
      const overlaps =
        extra.x <= candidate.endX + 10 && extra.endX >= candidate.x - 10;
      const dist = Math.min(
        Math.abs(extra.x - candidate.x),
        Math.abs(extra.centerX - candidate.centerX)
      );
      if ((overlaps || dist <= 22) && dist < bestDist) {
        bestDist = dist;
        target = candidate;
      }
    }
    if (target) {
      target.text = `${target.text} ${extra.text}`.trim();
      target.endX = Math.max(target.endX, extra.endX);
      target.centerX = (target.x + target.endX) / 2;
    } else {
      merged.push({ ...extra });
    }
  }
  merged.sort((a, b) => a.x - b.x);
  return merged;
}

function looksLikeDataContinuation(line: PdfLine): boolean {
  const text = line.text.trim();
  if (!text) return false;
  if (/\b(?:ME1[A-Z0-9]{10,16}|[A-HJ-NPR-Z0-9]{17})\b/i.test(text)) return true;
  if (/(?:rs\.?|₹)\s*[\d,]+/i.test(text)) return true;
  if (/^\d+(?:\.0+)?\s+/.test(text) && text.length > 20) return true;
  return false;
}

function detectHeaderColumns(
  line: PdfLine,
  nextLine?: PdfLine
): { columns: HeaderColumn[]; consumedNext: boolean } | null {
  const parseCells = (cells: PdfCell[]): HeaderColumn[] => {
    const mapped: HeaderColumn[] = [];
    const usedRoles = new Set<TableRole>();
    for (const cell of cells) {
      const role = classifyHeaderCell(cell.text);
      if (!role || usedRoles.has(role)) continue;
      usedRoles.add(role);
      mapped.push({
        role,
        rawLabel: cell.text,
        x: cell.x,
        endX: cell.endX,
        centerX: cell.centerX,
        isRightAligned: RIGHT_ALIGNED_ROLES.has(role),
      });
    }
    mapped.sort((a, b) => a.x - b.x);
    return mapped;
  };

  const singleMapped = parseCells(line.cells);
  if (
    nextLine &&
    nextLine.pageNo === line.pageNo &&
    line.y - nextLine.y > 0 &&
    line.y - nextLine.y <= 18 &&
    singleMapped.length >= 2 &&
    !looksLikeDataContinuation(nextLine)
  ) {
    const mergedCells = mergeVerticalCells(line.cells, nextLine.cells);
    const mergedMapped = parseCells(mergedCells);
    if (mergedMapped.length >= 3 && mergedMapped.some((c) => c.role === "chassisNo" || c.role === "qty")) {
      return { columns: mergedMapped, consumedNext: true };
    }
  }

  return singleMapped.length >= 3
    ? { columns: singleMapped, consumedNext: false }
    : null;
}

function assignCellToColumn(cell: PdfCell, columns: HeaderColumn[]): HeaderColumn {
  const isNumericOrCurrency =
    /^(?:rs\.?|inr|₹)?\s*[\d,]+(?:\.\d+)?$/i.test(cell.text.trim()) ||
    /^\d+$/.test(cell.text.trim());

  // Right-aligned currency/qty values match best against right-aligned header anchors
  const numericColumns = columns.filter((c) => c.isRightAligned);
  if (isNumericOrCurrency && numericColumns.length > 0 && cell.x >= numericColumns[0].x - 36) {
    let bestCol = numericColumns[0];
    let bestDist = Infinity;
    for (const col of numericColumns) {
      const dist = Math.min(
        Math.abs(cell.endX - col.endX),
        Math.abs(cell.centerX - col.centerX)
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestCol = col;
      }
    }
    if (bestDist <= 55) return bestCol;
  }

  // Split adjacent column X boundaries using cell left X (handles wide text values without shifting columns)
  for (let i = 0; i < columns.length - 1; i++) {
    const curr = columns[i];
    const next = columns[i + 1];
    const boundary = next.isRightAligned && !curr.isRightAligned
      ? Math.max(curr.x + 12, Math.min(next.x - 16, (curr.x + next.x) / 2))
      : (curr.x + next.x) / 2;
    if (cell.x < boundary) {
      return curr;
    }
  }
  return columns[columns.length - 1];
}

function mapCellsToRow(
  cells: PdfCell[],
  columns: HeaderColumn[]
): Partial<Record<TableRole, string>> {
  const record: Partial<Record<TableRole, string>> = {};
  for (const cell of cells) {
    const col = assignCellToColumn(cell, columns);
    const prev = record[col.role];
    record[col.role] = prev ? `${prev} ${cell.text}`.trim() : cell.text;
  }
  return record;
}

function extractUnitAndSummaryTables(lines: PdfLine[]): {
  summaryEntries: SummaryPricingEntry[];
  unitRows: Partial<Record<TableRole, string>>[];
} {
  let activeSummaryCols: HeaderColumn[] | null = null;
  let activeUnitCols: HeaderColumn[] | null = null;

  const summaryRows: Partial<Record<TableRole, string>>[] = [];
  const unitRows: Partial<Record<TableRole, string>>[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isFooterOrNoiseLine(line.text)) continue;

    // Check whether this line starts or repeats a table header (supporting wrapped 2-line headers)
    const nextLine = i + 1 < lines.length ? lines[i + 1] : undefined;
    const headerDetection = detectHeaderColumns(line, nextLine);
    if (headerDetection) {
      const maybeHeader = headerDetection.columns;
      const roles = new Set(maybeHeader.map((c) => c.role));
      if (roles.has("chassisNo") && (roles.has("engineNo") || roles.has("modelSpecCombined") || roles.has("modelName") || roles.has("modelCode") || roles.has("serialNo"))) {
        activeUnitCols = maybeHeader;
        activeSummaryCols = null;
        if (headerDetection.consumedNext) i += 1;
        continue;
      }
      if (roles.has("qty") && (roles.has("grossAmount") || roles.has("netAmount"))) {
        activeSummaryCols = maybeHeader;
        activeUnitCols = null;
        if (headerDetection.consumedNext) i += 1;
        continue;
      }
    }

    if (activeSummaryCols) {
      const prevY = i > 0 ? lines[i - 1].y : line.y;
      const mapped = mapCellsToRow(line.cells, activeSummaryCols);
      const hasQtyAndAmount = Boolean(
        mapped.qty &&
          /^\d+$/.test(mapped.qty.trim()) &&
          (mapped.grossAmount || mapped.netAmount)
      );

      if (hasQtyAndAmount) {
        summaryRows.push(mapped);
      } else if (
        summaryRows.length > 0 &&
        line.pageNo === lines[i - 1].pageNo &&
        prevY - line.y <= 16 &&
        !mapped.qty &&
        (mapped.modelSpecCombined || mapped.modelName || mapped.colorName)
      ) {
        const last = summaryRows[summaryRows.length - 1];
        if (mapped.modelSpecCombined) {
          last.modelSpecCombined = `${last.modelSpecCombined || ""}\n${mapped.modelSpecCombined}`.trim();
        }
        if (mapped.modelName) {
          last.modelName = `${last.modelName || ""}\n${mapped.modelName}`.trim();
        }
        if (mapped.colorName) {
          last.colorName = `${last.colorName || ""} ${mapped.colorName}`.trim();
        }
      }
      continue;
    }

    if (activeUnitCols) {
      const prevLine = i > 0 ? lines[i - 1] : null;
      const mapped = mapCellsToRow(line.cells, activeUnitCols);

      const isNewUnitRow = Boolean(
        (mapped.chassisNo && mapped.chassisNo.length >= 6) ||
          (mapped.serialNo && /^\d+(?:\.0+)?$/.test(mapped.serialNo.trim()) && (mapped.engineNo || mapped.modelSpecCombined || mapped.modelCode || mapped.modelName))
      );

      if (isNewUnitRow) {
        unitRows.push(mapped);
      } else if (
        unitRows.length > 0 &&
        prevLine &&
        line.pageNo === prevLine.pageNo &&
        prevLine.y - line.y <= 18
      ) {
        // Merge wrapped second lines across text, key/battery, and currency columns
        const last = unitRows[unitRows.length - 1];
        const mergeable: TableRole[] = [
          "invoiceNo",
          "invoiceDate",
          "partyCode",
          "partyName",
          "modelSpecCombined",
          "modelName",
          "modelCode",
          "specCode",
          "colorCode",
          "colorName",
          "voucherInvoiceCombined",
          "keyNo",
          "batteryNo",
          "keyBattery",
          "grossAmount",
          "gstAmount",
          "cessAmount",
          "netAmount",
        ];
        for (const role of mergeable) {
          if (mapped[role]) {
            const sep = RIGHT_ALIGNED_ROLES.has(role) ? " " : "\n";
            last[role] = last[role] ? `${last[role]}${sep}${mapped[role]}` : mapped[role];
          }
        }
      }
    }
  }

  const summaryEntries: SummaryPricingEntry[] = summaryRows
    .map((sr) => {
      const qty = Math.max(1, parseNumericCell(sr.qty));
      const { modelName, modelCode, specCode } = parseModelSpecText(
        sr.modelSpecCombined || [sr.modelName, sr.modelCode, sr.specCode].filter(Boolean).join("\n")
      );
      const { colorName, colorCode } = parseColorText(sr.colorName || sr.colorCode || "");
      const gross = parseNumericCell(sr.grossAmount);
      const explicitGst = parseNumericCell(sr.gstAmount);
      const splitGst = roundInr(
        parseNumericCell(sr.cgstAmount) + parseNumericCell(sr.sgstAmount)
      );
      const gst = explicitGst > 0 ? explicitGst : splitGst;
      const cess = parseNumericCell(sr.cessAmount);
      const net = parseNumericCell(sr.netAmount) || roundInr(gross + gst + cess);

      return {
        modelName,
        modelCode: (sr.modelCode || modelCode).toUpperCase(),
        specCode: (sr.specCode || specCode).toUpperCase(),
        colorCode: (sr.colorCode || colorCode).toUpperCase(),
        colorName,
        unitGross: roundInr(gross / qty),
        unitGst: roundInr(gst / qty),
        unitCess: roundInr(cess / qty),
        unitNet: roundInr(net / qty),
      };
    })
    .filter((e) => e.modelCode || e.modelName);

  return { summaryEntries, unitRows };
}

/**
 * Regex fallback for Yamaha / OEM factory invoice PDFs whose layout lacks crisp tabular headers.
 */
function extractFallbackVehicleRows(lines: PdfLine[]): Partial<Record<TableRole, string>>[] {
  const rows: Partial<Record<TableRole, string>>[] = [];
  const seenChassis = new Set<string>();
  const vinRegex = /\b(ME1[A-Z0-9]{10,16}|[A-HJ-NPR-Z0-9]{17})\b/;
  const engineRegex = /\b([A-Z]\d[A-Z0-9]{7,13}|E\d[A-Z0-9]{7,13}|G\d[A-Z0-9]{7,13})\b/;

  for (const line of lines) {
    if (isFooterOrNoiseLine(line.text)) continue;
    const upper = line.text.toUpperCase();
    const vinMatch = upper.match(vinRegex);
    if (!vinMatch) continue;

    const chassis = vinMatch[1];
    if (!/\d/.test(chassis) || !/[A-Z]/.test(chassis) || seenChassis.has(chassis)) {
      continue;
    }
    seenChassis.add(chassis);

    const withoutVin = upper.replace(chassis, " ");
    const engMatch = withoutVin.match(engineRegex);
    const modelSpecMatch = line.text.match(/\b([A-Z0-9]{5,7}\s*\/\s*[A-Z0-9]{2,5})\b/i);

    rows.push({
      chassisNo: chassis,
      engineNo: engMatch ? engMatch[1] : "",
      modelSpecCombined: modelSpecMatch ? modelSpecMatch[1] : "",
    });
  }

  return rows;
}

function findSummaryMatch(
  summaryEntries: SummaryPricingEntry[],
  modelCode: string,
  specCode: string,
  colorName: string,
  modelName: string
): SummaryPricingEntry | undefined {
  if (summaryEntries.length === 0) return undefined;

  const mc = modelCode.toUpperCase();
  const sc = specCode.toUpperCase();
  const cn = colorName.toUpperCase();

  return (
    summaryEntries.find(
      (s) =>
        s.modelCode === mc &&
        (!sc || !s.specCode || s.specCode === sc) &&
        (!cn || !s.colorName || s.colorName.toUpperCase().includes(cn) || cn.includes(s.colorName.toUpperCase()))
    ) ||
    summaryEntries.find((s) => mc && s.modelCode === mc && (!sc || s.specCode === sc)) ||
    summaryEntries.find(
      (s) => modelName && s.modelName.toUpperCase() === modelName.toUpperCase()
    )
  );
}

/**
 * Parses a Yamaha dispatch / factory invoice / Purchase Voucher PDF ArrayBuffer into tabular rows.
 */
export async function parsePdfInvoiceBuffer(
  buffer: ArrayBuffer,
  _fileName?: string
): Promise<ParsedSheetResult> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer).slice(),
    useWorkerFetch: false,
    disableFontFace: true,
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const allLines: PdfLine[] = [];
  let totalTextItems = 0;

  try {
    for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo++) {
      const page = await pdfDoc.getPage(pageNo);
      const content = await page.getTextContent();
      const spans: PdfSpan[] = [];

      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        totalTextItems += 1;
        const x = Number(item.transform?.[4] ?? 0);
        const y = Number(item.transform?.[5] ?? 0);
        const w = Math.max(0, Number(item.width ?? 0));
        spans.push({
          str: item.str,
          x,
          y,
          w,
          endX: x + w,
        });
      }

      if (spans.length > 0) {
        allLines.push(...buildLineGroups(spans, pageNo));
      }
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  if (totalTextItems === 0 || allLines.length === 0) {
    throw new Error(
      "This PDF appears to be a scanned image with no selectable text. Please upload a digital PDF invoice or an Excel (.xlsx / .csv) file."
    );
  }

  const meta = extractInvoiceMetadata(allLines);
  const { summaryEntries, unitRows: structuredUnits } = extractUnitAndSummaryTables(allLines);
  const rawUnits =
    structuredUnits.length > 0 ? structuredUnits : extractFallbackVehicleRows(allLines);

  if (rawUnits.length === 0) {
    throw new Error(
      "No vehicle Chassis / VIN rows were detected in this PDF. Please verify it is a digital Yamaha Dispatch Invoice or Purchase Voucher PDF."
    );
  }

  const normalizedRows: Record<string, string>[] = rawUnits.map((raw, idx) => {
    const combinedModelSpec =
      raw.modelSpecCombined || [raw.modelName, raw.modelCode, raw.specCode].filter(Boolean).join("\n");
    const parsedModelSpec = parseModelSpecText(combinedModelSpec);
    const modelCode = (cleanPlaceholder(raw.modelCode) || parsedModelSpec.modelCode).toUpperCase();
    const specCode = (cleanPlaceholder(raw.specCode) || parsedModelSpec.specCode).toUpperCase();
    let modelName = cleanPlaceholder(raw.modelName) || parsedModelSpec.modelName;

    const colorRaw = raw.colorName || raw.colorCode || "";
    const parsedColor = parseColorText(colorRaw);
    let colorName = parsedColor.colorName || cleanPlaceholder(raw.colorName);
    let colorCode = (cleanPlaceholder(raw.colorCode) || parsedColor.colorCode).toUpperCase();

    const summaryMatch = findSummaryMatch(
      summaryEntries,
      modelCode,
      specCode,
      colorName,
      modelName
    );
    if (summaryMatch) {
      if (!modelName && summaryMatch.modelName) modelName = summaryMatch.modelName;
      if (!colorCode && summaryMatch.colorCode) colorCode = summaryMatch.colorCode;
      if (!colorName && summaryMatch.colorName) colorName = summaryMatch.colorName;
    }

    const kb = raw.keyBattery ? parseKeyBatteryText(raw.keyBattery) : { keyNo: "", batteryNo: "" };
    const keyNo = cleanPlaceholder(raw.keyNo) || kb.keyNo;
    const batteryNo = cleanPlaceholder(raw.batteryNo) || kb.batteryNo;

    const rawGross = parseNumericCell(raw.grossAmount);
    const rawExplicitGst = parseNumericCell(raw.gstAmount);
    const rawSplitGst = roundInr(
      parseNumericCell(raw.cgstAmount) + parseNumericCell(raw.sgstAmount)
    );
    const rawGst = rawExplicitGst > 0 ? rawExplicitGst : rawSplitGst;
    const rawCess = parseNumericCell(raw.cessAmount);
    const rawNet = parseNumericCell(raw.netAmount);

    const gross = rawGross > 0 ? rawGross : summaryMatch?.unitGross ?? 0;
    const gst = rawGst > 0 ? rawGst : summaryMatch?.unitGst ?? 0;
    const cess = rawCess > 0 ? rawCess : summaryMatch?.unitCess ?? 0;
    const net =
      rawNet > 0
        ? rawNet
        : summaryMatch?.unitNet ?? (gross > 0 ? roundInr(gross + gst + cess) : 0);

    const rowInvoiceNo = (
      cleanPlaceholder(raw.invoiceNo) ||
      (raw.voucherInvoiceCombined ? parseVoucherInvoiceText(raw.voucherInvoiceCombined) : "") ||
      meta.invoiceNo
    ).replace(/\s*\r?\n\s*/g, " ");

    const rowInvoiceDate =
      normalizeToIsoDate(cleanPlaceholder(raw.invoiceDate), false) || meta.invoiceDate;

    const cleanInline = (val: string) => val.replace(/\s*\r?\n\s*/g, " ").trim();

    return {
      "S.No": cleanInline(cleanPlaceholder(raw.serialNo)) || String(idx + 1),
      "Invoice No.": rowInvoiceNo,
      "Invoice Date": rowInvoiceDate,
      "Party Code": cleanInline(cleanPlaceholder(raw.partyCode) || meta.partyCode),
      "Party Name": cleanInline(cleanPlaceholder(raw.partyName) || meta.partyName),
      "Model Code": cleanInline(modelCode),
      "Model Name": cleanInline(modelName || modelCode || "Yamaha Motorcycle"),
      "Spec Code": cleanInline(specCode),
      "Color Code": cleanInline(colorCode),
      "Color Name": cleanInline(colorName || colorCode || "Standard"),
      "Chassis No.": cleanInline(cleanPlaceholder(raw.chassisNo)).toUpperCase(),
      "Engine No": cleanInline(cleanPlaceholder(raw.engineNo)).toUpperCase(),
      "Key No": cleanInline(keyNo),
      "Battery No": cleanInline(batteryNo),
      "Gross Amount": gross > 0 ? gross.toFixed(2) : "0",
      "GST Amount": gst > 0 ? gst.toFixed(2) : "0",
      "CESS Amount": cess > 0 ? cess.toFixed(2) : "0",
      "Net Amount": net > 0 ? net.toFixed(2) : "0",
    };
  });

  const pageLabel = pdfDoc.numPages === 1 ? "PDF • 1 Page" : `PDF • ${pdfDoc.numPages} Pages`;

  return {
    sheetName: pageLabel,
    headers: STANDARD_HEADERS,
    rows: normalizedRows,
  };
}
