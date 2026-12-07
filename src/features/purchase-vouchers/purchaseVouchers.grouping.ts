import { roundInr } from "@/shared/utils/currency";
import { SprintVoucherRecord, VoucherGroupItem } from "./purchaseVouchers.schema";

const BATCH_WINDOW_MS = 120_000;

function formatCompactRange(values: string[], fallbackSuffix: string): string {
  const unique = Array.from(new Set(values.map((v) => v.trim()).filter(Boolean)));
  if (unique.length === 0) return "—";
  if (unique.length === 1) return unique[0];

  const sorted = [...unique].sort((a, b) => a.localeCompare(b));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  const slashIdx = first.lastIndexOf("/");
  if (slashIdx > 0 && last.startsWith(first.slice(0, slashIdx + 1))) {
    return `${first}–${last.slice(slashIdx + 1)}`;
  }

  if (sorted.length <= 2) return `${first}, ${last}`;
  return `${first}–${last} (${sorted.length} ${fallbackSuffix})`;
}

function mergeVoucherItems(children: SprintVoucherRecord[]): VoucherGroupItem[] {
  const map = new Map<string, VoucherGroupItem>();

  children.forEach((v) => {
    v.items.forEach((it) => {
      const mCode = (it.modelCode || it.modelName || "STD").toUpperCase().trim();
      const sCode = (it.specCode || "STD").toUpperCase().trim();
      const cCode = (it.colorCode || it.colorName || "STD").toUpperCase().trim();
      const key = `${mCode}__${sCode}__${cCode}`;

      const existing = map.get(key);
      const taggedChassis = it.chassisList.map((c) => ({
        ...c,
        sourceInvoiceNo: c.sourceInvoiceNo || v.supplierInvoiceNo,
        sourceVoucherNumber: c.sourceVoucherNumber || v.voucherNumber,
      }));

      if (!existing) {
        map.set(key, {
          ...it,
          itemId: `ITM-${key}`,
          chassisList: taggedChassis,
        });
        return;
      }

      existing.quantity += it.quantity || 0;
      existing.grossAmount = roundInr(existing.grossAmount + (it.grossAmount || 0));
      existing.gstAmount = roundInr(existing.gstAmount + (it.gstAmount || 0));
      existing.cessAmount = roundInr(existing.cessAmount + (it.cessAmount || 0));
      existing.netAmount = roundInr(existing.netAmount + (it.netAmount || 0));
      existing.chassisList.push(...taggedChassis);
    });
  });

  return Array.from(map.values());
}

function mergeBulkBatchGroup(group: SprintVoucherRecord[]): SprintVoucherRecord {
  if (group.length === 1) return group[0];

  const children = [...group].sort((a, b) =>
    (a.voucherNumber || "").localeCompare(b.voucherNumber || "")
  );
  const first = children[0];
  const latest = children[children.length - 1];

  const uniqueSuppliers = Array.from(
    new Set(children.map((c) => (c.supplierName || "").trim()).filter(Boolean))
  );
  const supplierName =
    uniqueSuppliers.length === 1
      ? uniqueSuppliers[0]
      : `Bulk Batch (${uniqueSuppliers.length} Suppliers)`;

  const subtotal = roundInr(children.reduce((s, c) => s + (c.subtotal || 0), 0));
  const taxAmount = roundInr(children.reduce((s, c) => s + (c.taxAmount || 0), 0));
  const cessAmount = roundInr(children.reduce((s, c) => s + (c.cessAmount || 0), 0));
  const grandTotal = roundInr(children.reduce((s, c) => s + (c.grandTotal || 0), 0));
  const totalQuantity = children.reduce((s, c) => s + (c.totalQuantity || 0), 0);

  return {
    ...first,
    id: `BATCH-${first.id}`,
    purchaseId: `BATCH-${first.purchaseId}`,
    voucherNumber: formatCompactRange(
      children.map((c) => c.voucherNumber),
      "vouchers"
    ),
    supplierInvoiceNo: formatCompactRange(
      children.map((c) => c.supplierInvoiceNo),
      "invoices"
    ),
    supplierName,
    createdAt: latest.createdAt || first.createdAt,
    updatedAt: latest.updatedAt || first.updatedAt,
    totalQuantity,
    subtotal,
    taxAmount,
    cessAmount,
    grandTotal,
    items: mergeVoucherItems(children),
    childVouchers: children,
  };
}

/**
 * Consolidates individual vouchers that came from the same Bulk Import upload
 * (matching `batchId` or created within 2 minutes under same branch/plant/invoiceDate/creator)
 * into a single summary row for the dashboard, while preserving all child vouchers inside `childVouchers`.
 */
export function consolidateBulkBatchVouchers(
  records: SprintVoucherRecord[]
): SprintVoucherRecord[] {
  const singles: SprintVoucherRecord[] = [];
  const bulks: SprintVoucherRecord[] = [];

  records.forEach((r) => {
    if (r.entryMode === "BULK_DISPATCH") {
      bulks.push(r);
    } else {
      singles.push(r);
    }
  });

  const sortedBulks = [...bulks].sort(
    (a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  );

  const groups: SprintVoucherRecord[][] = [];
  sortedBulks.forEach((rec) => {
    const recTime = new Date(rec.createdAt || 0).getTime();
    const match = groups.find((grp) => {
      const anchor = grp[0];
      if (rec.batchId && anchor.batchId) {
        return rec.batchId === anchor.batchId;
      }
      const anchorTime = new Date(anchor.createdAt || 0).getTime();
      return (
        !rec.batchId &&
        !anchor.batchId &&
        rec.branchId === anchor.branchId &&
        rec.plantLocation === anchor.plantLocation &&
        rec.invoiceDate === anchor.invoiceDate &&
        rec.createdBy === anchor.createdBy &&
        Math.abs(recTime - anchorTime) <= BATCH_WINDOW_MS
      );
    });

    if (match) {
      match.push(rec);
    } else {
      groups.push([rec]);
    }
  });

  const consolidated = [...singles, ...groups.map(mergeBulkBatchGroup)];
  return consolidated.sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}
