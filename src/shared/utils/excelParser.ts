import * as XLSX from "xlsx";

export interface ParsedSheetResult {
  sheetName: string;
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * Patches streaming ZIP local file headers (bit 3 data-descriptor flag 0x0008)
 * using exact sizes from the Central Directory so SheetJS does not emit
 * "Bad uncompressed size: X != 0" errors on ERP-generated .xlsx files.
 */
function normalizeZipDataDescriptors(buffer: ArrayBuffer): Uint8Array {
  const bytes = new Uint8Array(buffer);
  if (
    bytes.length < 22 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    return bytes;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minEocdOffset = Math.max(0, bytes.length - 65557);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minEocdOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) return bytes;

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (totalEntries === 0xffff || cdOffset === 0xffffffff || cdOffset >= bytes.length) {
    return bytes;
  }

  // Copy only if we actually need to patch any entry
  let patched: Uint8Array | null = null;
  let patchedView: DataView | null = null;
  let offset = cdOffset;

  for (let entry = 0; entry < totalEntries && offset + 46 <= bytes.length; entry++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break;

    const crc32 = view.getUint32(offset + 16, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const uncompressedSize = view.getUint32(offset + 24, true);
    const nameLen = view.getUint16(offset + 28, true);
    const extraLen = view.getUint16(offset + 30, true);
    const commentLen = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);

    if (
      compressedSize !== 0xffffffff &&
      uncompressedSize !== 0xffffffff &&
      localHeaderOffset + 30 <= bytes.length &&
      view.getUint32(localHeaderOffset, true) === 0x04034b50
    ) {
      const localFlags = view.getUint16(localHeaderOffset + 6, true);
      if ((localFlags & 0x0008) !== 0) {
        if (!patched) {
          patched = bytes.slice();
          patchedView = new DataView(patched.buffer, patched.byteOffset, patched.byteLength);
        }
        patchedView!.setUint16(localHeaderOffset + 6, localFlags & ~0x0008, true);
        patchedView!.setUint32(localHeaderOffset + 14, crc32, true);
        patchedView!.setUint32(localHeaderOffset + 18, compressedSize, true);
        patchedView!.setUint32(localHeaderOffset + 22, uncompressedSize, true);
      }
    }

    offset += 46 + nameLen + extraLen + commentLen;
  }

  return patched ?? bytes;
}

/**
 * Parses .xlsx, .xls, or .csv ArrayBuffer cleanly with trimmed headers and string values.
 */
export function parseSpreadsheetBuffer(buffer: ArrayBuffer): ParsedSheetResult {
  const normalized = normalizeZipDataDescriptors(buffer);
  const workbook = XLSX.read(normalized, { type: "array", raw: false });
  if (!workbook.SheetNames.length) {
    throw new Error("The uploaded file contains no worksheets.");
  }

  const preferred =
    workbook.SheetNames.find((s) => s.toLowerCase() === "data") ||
    workbook.SheetNames[0];
  const sheet = workbook.Sheets[preferred];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: false,
  });

  if (matrix.length < 2) {
    throw new Error("The uploaded sheet has no data rows.");
  }

  const rawHeaders = (matrix[0] || []).map((cell) => String(cell ?? "").trim());
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i] || [];
    const hasAnyValue = rawRow.some((cell) => String(cell ?? "").trim() !== "");
    if (!hasAnyValue) continue;

    const record: Record<string, string> = {};
    rawHeaders.forEach((hdr, colIdx) => {
      if (hdr) {
        record[hdr] = String(rawRow[colIdx] ?? "").trim();
      }
    });
    rows.push(record);
  }

  return {
    sheetName: preferred,
    headers: rawHeaders.filter(Boolean),
    rows,
  };
}

