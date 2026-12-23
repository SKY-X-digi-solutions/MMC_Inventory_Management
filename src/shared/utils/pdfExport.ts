import { jsPDF } from "jspdf";
import autoTable, { Styles } from "jspdf-autotable";

export type PdfRgb = [number, number, number];

/**
 * Shared MMC website light-blue theme palette used across all downloadable PDFs
 * and print headers (matches globals.css --foreground / --background and dashboard header gradient).
 */
export const MMC_PDF_THEME = {
  headerGradientStart: [239, 246, 255] as PdfRgb, // #eff6ff
  headerGradientMid: [245, 249, 255] as PdfRgb,   // #f5f9ff
  headerGradientEnd: [224, 237, 255] as PdfRgb,   // #e0edff
  headerBorder: [191, 219, 254] as PdfRgb,        // #bfdbfe
  logoCardFill: [255, 255, 255] as PdfRgb,        // #ffffff
  logoCardBorder: [219, 234, 254] as PdfRgb,      // #dbeafe
  headingText: [15, 23, 42] as PdfRgb,            // var(--foreground) #0f172a
  subtitleText: [71, 85, 105] as PdfRgb,          // #475569
  mutedText: [100, 116, 139] as PdfRgb,           // #64748b
  bodyText: [30, 41, 59] as PdfRgb,               // #1e293b
  brandBlue: [30, 64, 175] as PdfRgb,             // #1e40af
  surfaceFill: [248, 250, 252] as PdfRgb,         // var(--background) #f8fafc
  surfaceBorder: [226, 232, 240] as PdfRgb,       // #e2e8f0
  summaryHeadFill: [239, 246, 255] as PdfRgb,     // #eff6ff
  summaryHeadText: [30, 58, 138] as PdfRgb,       // #1e3a8a
} as const;

function parseCssHexOrRgb(raw: string, fallback: PdfRgb): PdfRgb {
  const val = raw.trim();
  if (val.startsWith("#")) {
    const hex = val.slice(1);
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if ([r, g, b].every(Number.isFinite)) return [r, g, b];
    }
  }
  const rgbMatch = val.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return fallback;
}

function readThemeVarRgb(varName: string, fallback: PdfRgb): PdfRgb {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return fallback;
  }
  try {
    const raw = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(varName);
    return raw ? parseCssHexOrRgb(raw, fallback) : fallback;
  } catch {
    return fallback;
  }
}

function interpolateRgb(start: PdfRgb, end: PdfRgb, t: number): PdfRgb {
  const clamped = Math.max(0, Math.min(1, t));
  return [
    Math.round(start[0] + (end[0] - start[0]) * clamped),
    Math.round(start[1] + (end[1] - start[1]) * clamped),
    Math.round(start[2] + (end[2] - start[2]) * clamped),
  ];
}

export interface PdfMetaPair {
  label: string;
  value: string;
}

export interface TablePdfOptions {
  fileName: string;
  title: string;
  subtitle?: string;
  orientation?: "portrait" | "landscape";
  meta?: PdfMetaPair[];
  headers: string[];
  rows: (string | number)[][];
  columnStyles?: Record<number, Partial<Styles>>;
}

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

export function getLastPdfY(doc: jsPDF, fallbackY: number): number {
  const y = (doc as JsPdfWithAutoTable).lastAutoTable?.finalY;
  return typeof y === "number" ? y : fallbackY;
}

export function formatPdfInr(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `Rs.\u00A0${n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

async function loadImageAsDataUrl(src: string): Promise<string | null> {
  if (typeof window === "undefined") return null;
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 180;
        canvas.height = img.naturalHeight || 45;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function drawMmcPdfHeader(
  doc: jsPDF,
  title: string,
  subtitle?: string,
  meta: PdfMetaPair[] = []
): Promise<number> {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 12;
  const headerHeight = 24;

  const headingRgb = readThemeVarRgb("--foreground", MMC_PDF_THEME.headingText);
  const surfaceRgb = readThemeVarRgb("--background", MMC_PDF_THEME.surfaceFill);

  // Subtle light-blue horizontal gradient matching the website dashboard & voucher header
  const gradientSteps = 96;
  const stripWidth = pageWidth / gradientSteps;
  for (let i = 0; i < gradientSteps; i++) {
    const t = i / (gradientSteps - 1);
    const [r, g, b] = interpolateRgb(
      MMC_PDF_THEME.headerGradientStart,
      MMC_PDF_THEME.headerGradientEnd,
      t
    );
    doc.setFillColor(r, g, b);
    doc.rect(i * stripWidth, 0, stripWidth + 0.15, headerHeight, "F");
  }
  doc.setDrawColor(...MMC_PDF_THEME.headerBorder);
  doc.setLineWidth(0.35);
  doc.line(0, headerHeight, pageWidth, headerHeight);

  const logoUrl = await loadImageAsDataUrl("/logo.png");
  let titleX = margin;
  if (logoUrl) {
    try {
      doc.setFillColor(...MMC_PDF_THEME.logoCardFill);
      doc.setDrawColor(...MMC_PDF_THEME.logoCardBorder);
      doc.setLineWidth(0.25);
      doc.roundedRect(margin, 4.5, 36, 14.5, 2, 2, "FD");
      doc.addImage(logoUrl, "PNG", margin + 2, 6, 32, 11.5);
      titleX = margin + 41;
    } catch {
      titleX = margin;
    }
  }

  doc.setTextColor(...headingRgb);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("MARUTHI MOTORS YAMAHA", titleX, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...MMC_PDF_THEME.subtitleText);
  doc.text(title, titleX, 17.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MMC_PDF_THEME.subtitleText);
  const stamp = `Generated: ${new Date().toLocaleString("en-IN")}`;
  doc.text(stamp, pageWidth - margin, 11, { align: "right" });
  if (subtitle) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...headingRgb);
    doc.text(subtitle, pageWidth - margin, 17.5, { align: "right" });
  }

  let cursorY = 30;
  if (meta.length > 0) {
    const colCount = Math.min(meta.length, 4);
    const gap = 4;
    const boxW = (pageWidth - margin * 2 - gap * (colCount - 1)) / colCount;
    const rows = Math.ceil(meta.length / colCount);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < colCount; c++) {
        const item = meta[r * colCount + c];
        if (!item) continue;
        const x = margin + c * (boxW + gap);
        const y = cursorY + r * 14;
        doc.setFillColor(...surfaceRgb);
        doc.setDrawColor(...MMC_PDF_THEME.surfaceBorder);
        doc.setLineWidth(0.2);
        doc.roundedRect(x, y, boxW, 12, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(...MMC_PDF_THEME.mutedText);
        doc.text(item.label.toUpperCase(), x + 3, y + 4.5);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(...headingRgb);
        doc.text(String(item.value || "-").slice(0, 42), x + 3, y + 9.5);
      }
    }
    cursorY += rows * 14 + 3;
  }

  return cursorY;
}

export function stampPdfFooters(doc: jsPDF): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MMC_PDF_THEME.mutedText);
    doc.text(
      "Maruthi Motors (Authorized Yamaha Main Dealer) - System Generated Report",
      12,
      pageHeight - 6
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 12, pageHeight - 6, {
      align: "right",
    });
  }
}

/**
 * Generates and downloads a programmatic vector PDF report using jsPDF + jspdf-autotable.
 */
export async function exportTablePdf(options: TablePdfOptions): Promise<void> {
  const doc = new jsPDF({
    orientation: options.orientation || "landscape",
    unit: "mm",
    format: "a4",
  });

  const startY = await drawMmcPdfHeader(
    doc,
    options.title,
    options.subtitle,
    options.meta || []
  );

  autoTable(doc, {
    startY,
    head: [options.headers],
    body: options.rows,
    margin: { left: 12, right: 12, bottom: 14 },
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      valign: "middle",
      textColor: MMC_PDF_THEME.bodyText,
      lineColor: MMC_PDF_THEME.surfaceBorder,
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: MMC_PDF_THEME.brandBlue,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: MMC_PDF_THEME.surfaceFill,
    },
    columnStyles: options.columnStyles,
    didParseCell: (hookData) => {
      if (hookData.section === "head" && options.columnStyles) {
        const colAlign = options.columnStyles[hookData.column.index]?.halign;
        if (colAlign) {
          hookData.cell.styles.halign = colAlign;
        }
      }
    },
  });

  stampPdfFooters(doc);

  const finalName = options.fileName.toLowerCase().endsWith(".pdf")
    ? options.fileName
    : `${options.fileName}.pdf`;
  doc.save(finalName);
}

