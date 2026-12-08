import { jsPDF } from "jspdf";
import autoTable, { Styles } from "jspdf-autotable";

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

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 24, "F");

  const logoUrl = await loadImageAsDataUrl("/logo.png");
  let titleX = margin;
  if (logoUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 4.5, 36, 14.5, 2, 2, "F");
      doc.addImage(logoUrl, "PNG", margin + 2, 6, 32, 11.5);
      titleX = margin + 41;
    } catch {
      titleX = margin;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("MARUTHI MOTORS YAMAHA", titleX, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(title, titleX, 17.5);

  doc.setFontSize(8);
  const stamp = `Generated: ${new Date().toLocaleString("en-IN")}`;
  doc.text(stamp, pageWidth - margin, 11, { align: "right" });
  if (subtitle) {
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
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, y, boxW, 12, 1.5, 1.5, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(item.label.toUpperCase(), x + 3, y + 4.5);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(15, 23, 42);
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
    doc.setTextColor(100, 116, 139);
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
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [30, 64, 175],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 7.5,
      valign: "middle",
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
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

