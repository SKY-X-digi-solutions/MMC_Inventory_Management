"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { resolveVehicleWholesaleRate } from "@/features/transfers/transfers.service";
import { SubDealerRecord } from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { ExportDropdown } from "@/shared/ui/ExportDropdown";
import { buildSafeCsvContent } from "@/shared/utils/csvExport";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { normalizeToIsoDate } from "@/shared/utils/date";
import { exportMultiSheetExcel } from "@/shared/utils/excelExport";
import { parseSpreadsheetBuffer } from "@/shared/utils/excelParser";
import { exportTablePdf } from "@/shared/utils/pdfExport";
import { parsePdfInvoiceBuffer } from "@/shared/utils/pdfParser";
import { VehicleRecord } from "@/types/inventory";
import { RecordVehicleReturnInput } from "../accounts.schema";

type ReturnEntryMode = "single" | "bulk";
type ReturnSourceKind = "SUB_DEALER" | "BRANCH";

const RETURNABLE_BRANCHES = DEALERSHIP_BRANCHES.filter((b) => b.branchId !== "BR001");

interface ImportedReturnMeta {
  dcNumber?: string;
  returnDate?: string;
  subDealer?: string;
  engineNumber?: string;
  modelName?: string;
  colorName?: string;
  reason?: string;
  remarks?: string;
}

interface ImportedReturnPreviewRow {
  rowNo: number;
  chassisNumber: string;
  dcNumber: string;
  returnDate: string;
  subDealer: string;
  engineNumber: string;
  modelName: string;
  colorName: string;
  reason: string;
  matched: boolean;
}

interface SingleReturnVehicleRow {
  rowKey: string;
  vehicleId: string;
  chassisNumber: string;
  engineNumber: string;
  modelName: string;
  colorName: string;
}

function createEmptyVehicleRow(): SingleReturnVehicleRow {
  return {
    rowKey: `ret-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    vehicleId: "",
    chassisNumber: "",
    engineNumber: "",
    modelName: "",
    colorName: "",
  };
}

function toPopulatedVehicleRow(
  veh: VehicleRecord,
  existingKey?: string
): SingleReturnVehicleRow {
  return {
    rowKey:
      existingKey ||
      `ret-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    vehicleId: veh.vehicleId,
    chassisNumber: veh.chassisNumber || "",
    engineNumber: veh.engineNumber || "",
    modelName: veh.modelName
      ? `${veh.modelName}${veh.modelCode ? ` (${veh.modelCode})` : ""}`
      : "",
    colorName: veh.colorName || "",
  };
}

interface RecordReturnModalProps {
  isOpen: boolean;
  dealers: SubDealerRecord[];
  vehicles: VehicleRecord[];
  lockedSubDealerId?: string | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (input: RecordVehicleReturnInput) => Promise<boolean>;
}

const RETURN_REASONS = [
  "Unsold Stock Return",
  "Color / Model Swap",
  "Wrong Dispatch",
  "Customer Cancellation",
  "Other",
];

const INPUT_CLASS =
  "box-border w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-[10px] text-[13.5px] font-medium text-slate-800 placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-[border-color,box-shadow,background-color] duration-150 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed";

const LABEL_CLASS = "block text-[13px] font-medium text-slate-700 leading-snug mb-1.5";

function parseReturnSheetRows(
  headers: string[],
  rows: Record<string, string>[]
): {
  vins: string[];
  metaByVin: Map<string, ImportedReturnMeta>;
  previewRows: ImportedReturnPreviewRow[];
} {
  const norm = (h: string) => h.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  const findCol = (matcher: (n: string) => boolean): string | undefined =>
    headers.find((h) => matcher(norm(h)));

  const chassisHeader =
    findCol(
      (n) =>
        n === "chassisno" ||
        n === "chassisnumber" ||
        n === "chassisnovin" ||
        n === "vin" ||
        n === "chassis" ||
        n === "frameno" ||
        n.includes("chassis")
    ) || headers[0];

  const dcHeader = findCol(
    (n) => n === "dcnumber" || n === "dcno" || n === "dc" || n.includes("challan")
  );
  const dateHeader = findCol((n) => n === "returndate" || n === "date" || n.includes("returndate"));
  const dealerHeader = findCol((n) => n === "subdealer" || n === "dealer" || n.includes("dealer"));
  const engineHeader = findCol((n) => n === "engineno" || n === "enginenumber" || n.includes("engine"));
  const modelHeader = findCol((n) => n === "model" || n === "modelname" || n.includes("modelname"));
  const colorHeader = findCol((n) => n === "color" || n === "colorname" || n === "colour" || n.includes("color"));
  const reasonHeader = findCol((n) => n === "reason" || n === "returnreason");
  const remarksHeader = findCol((n) => n === "remark" || n === "remarks" || n === "note" || n === "notes");

  const metaByVin = new Map<string, ImportedReturnMeta>();
  const previewRows: ImportedReturnPreviewRow[] = [];
  if (!chassisHeader) return { vins: [], metaByVin, previewRows };

  const vins: string[] = [];
  rows.forEach((r, idx) => {
    const vin = (r[chassisHeader] || "").toUpperCase().trim();
    if (!vin) return;
    vins.push(vin);
    const rawDate = dateHeader ? (r[dateHeader] || "").trim() : "";
    const isoDate = rawDate ? normalizeToIsoDate(rawDate, false) : "";
    const dcNumber = dcHeader ? (r[dcHeader] || "").toUpperCase().trim() : "";
    const subDealer = dealerHeader ? (r[dealerHeader] || "").trim() : "";
    const engineNumber = engineHeader ? (r[engineHeader] || "").toUpperCase().trim() : "";
    const modelName = modelHeader ? (r[modelHeader] || "").trim() : "";
    const colorName = colorHeader ? (r[colorHeader] || "").trim() : "";
    const reasonVal = reasonHeader ? (r[reasonHeader] || "").trim() : "";
    const remarksVal = remarksHeader ? (r[remarksHeader] || "").trim() : "";

    metaByVin.set(vin, {
      dcNumber: dcNumber || undefined,
      returnDate: isoDate || undefined,
      subDealer: subDealer || undefined,
      engineNumber: engineNumber || undefined,
      modelName: modelName || undefined,
      colorName: colorName || undefined,
      reason: reasonVal || undefined,
      remarks: remarksVal || undefined,
    });

    previewRows.push({
      rowNo: idx + 1,
      chassisNumber: vin,
      dcNumber,
      returnDate: isoDate || rawDate,
      subDealer,
      engineNumber,
      modelName,
      colorName,
      reason: reasonVal || RETURN_REASONS[0],
      matched: false,
    });
  });

  return { vins, metaByVin, previewRows };
}

export const RecordReturnModal: React.FC<RecordReturnModalProps> = ({
  isOpen,
  dealers,
  vehicles,
  lockedSubDealerId,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [entryMode, setEntryMode] = useState<ReturnEntryMode>("single");
  const [sourceKind, setSourceKind] = useState<ReturnSourceKind>("SUB_DEALER");
  const [fromSubDealerId, setFromSubDealerId] = useState(
    lockedSubDealerId || dealers[0]?.subDealerId || ""
  );
  const [fromBranchId, setFromBranchId] = useState(
    RETURNABLE_BRANCHES[0]?.branchId || ""
  );
  const [activeChassisRowKey, setActiveChassisRowKey] = useState<string | null>(null);
  const [returnDate, setReturnDate] = useState(new Date().toISOString().slice(0, 10));
  const [dcNumber, setDcNumber] = useState("");
  const [dcError, setDcError] = useState("");
  const [singleVehicleRows, setSingleVehicleRows] = useState<SingleReturnVehicleRow[]>(() => [
    createEmptyVehicleRow(),
  ]);
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [remarks, setRemarks] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkVinInput, setBulkVinInput] = useState("");
  const [importedFileName, setImportedFileName] = useState("");
  const [importedRows, setImportedRows] = useState<ImportedReturnPreviewRow[]>([]);
  const [importedMetaByVin, setImportedMetaByVin] = useState<Map<string, ImportedReturnMeta>>(
    () => new Map()
  );
  const [unmatchedVins, setUnmatchedVins] = useState<string[]>([]);
  const [workspaceLeftOffset, setWorkspaceLeftOffset] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const mainEl = document.querySelector("main");
    const prevMainOverflow = mainEl?.style.overflowY ?? "";

    const updateOffset = () => {
      if (window.innerWidth < 768 || !mainEl) {
        setWorkspaceLeftOffset(0);
        return;
      }
      setWorkspaceLeftOffset(Math.max(0, Math.round(mainEl.getBoundingClientRect().left)));
    };

    updateOffset();
    document.body.style.overflow = "hidden";
    if (mainEl) mainEl.style.overflowY = "hidden";

    const resizeObserver =
      typeof ResizeObserver !== "undefined" && mainEl
        ? new ResizeObserver(updateOffset)
        : null;
    if (resizeObserver && mainEl) resizeObserver.observe(mainEl);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updateOffset);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updateOffset);
      resizeObserver?.disconnect();
      document.body.style.overflow = prevBodyOverflow;
      if (mainEl) mainEl.style.overflowY = prevMainOverflow;
    };
  }, [isOpen, onClose]);

  const dealerById = useMemo(() => {
    const map = new Map<string, SubDealerRecord>();
    dealers.forEach((d) => map.set(d.subDealerId, d));
    return map;
  }, [dealers]);

  const activeSubDealerId = lockedSubDealerId || fromSubDealerId;
  const activeSourceKind: ReturnSourceKind = lockedSubDealerId ? "SUB_DEALER" : sourceKind;
  const selectedDealer = dealerById.get(activeSubDealerId);
  const selectedBranch = RETURNABLE_BRANCHES.find((b) => b.branchId === fromBranchId);

  // Single Entry restricts to selected sub-dealer (WITH_DEALER) or branch (AVAILABLE);
  // Bulk Import covers all YBC-held stock (or locked dealer)
  const poolVehicles = useMemo(() => {
    if (entryMode === "single") {
      if (activeSourceKind === "BRANCH") {
        return vehicles.filter(
          (v) => v.status === "AVAILABLE" && v.branchId === fromBranchId
        );
      }
      return vehicles.filter(
        (v) => v.status === "WITH_DEALER" && v.currentSubDealerId === activeSubDealerId
      );
    }
    return vehicles.filter(
      (v) =>
        v.status === "WITH_DEALER" &&
        Boolean(v.currentSubDealerId) &&
        (!lockedSubDealerId || v.currentSubDealerId === lockedSubDealerId)
    );
  }, [vehicles, entryMode, activeSourceKind, activeSubDealerId, fromBranchId, lockedSubDealerId]);

  const eligibleVehicles = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return poolVehicles;
    return poolVehicles.filter((v) => {
      const d = v.currentSubDealerId ? dealerById.get(v.currentSubDealerId) : undefined;
      return (
        v.chassisNumber.toLowerCase().includes(q) ||
        v.engineNumber.toLowerCase().includes(q) ||
        v.modelName.toLowerCase().includes(q) ||
        (v.modelCode || "").toLowerCase().includes(q) ||
        (d?.dealerName || "").toLowerCase().includes(q)
      );
    });
  }, [poolVehicles, searchTerm, dealerById]);

  const resetSingleVehicleRows = () => {
    setSingleVehicleRows([createEmptyVehicleRow()]);
  };

  const handleAddSingleVehicleRow = () => {
    setSingleVehicleRows((prev) => [...prev, createEmptyVehicleRow()]);
  };

  const handleRemoveSingleVehicleRow = (rowKey: string) => {
    const target = singleVehicleRows.find((r) => r.rowKey === rowKey);
    setSingleVehicleRows((prev) => {
      const next = prev.filter((r) => r.rowKey !== rowKey);
      return next.length > 0 ? next : [createEmptyVehicleRow()];
    });
    if (target?.vehicleId) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(target.vehicleId);
        return next;
      });
    }
  };

  const updateSingleVehicleField = (
    rowKey: string,
    field: "chassisNumber" | "engineNumber" | "modelName" | "colorName",
    value: string
  ) => {
    setSingleVehicleRows((prev) =>
      prev.map((row) => {
        if (row.rowKey !== rowKey) return row;
        if (field === "chassisNumber" && row.vehicleId) {
          const prevVehId = row.vehicleId;
          setSelectedIds((ids) => {
            const next = new Set(ids);
            next.delete(prevVehId);
            return next;
          });
          return { ...row, vehicleId: "", chassisNumber: value };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const selectVehicleForRow = (rowKey: string, veh: VehicleRecord) => {
    const existingRow = singleVehicleRows.find((r) => r.rowKey === rowKey);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (existingRow?.vehicleId && existingRow.vehicleId !== veh.vehicleId) {
        next.delete(existingRow.vehicleId);
      }
      next.add(veh.vehicleId);
      return next;
    });
    setSingleVehicleRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? toPopulatedVehicleRow(veh, r.rowKey) : r))
    );
    setActiveChassisRowKey(null);
  };

  const switchEntryMode = (nextMode: ReturnEntryMode) => {
    setEntryMode(nextMode);
    setSearchTerm("");
    setActiveChassisRowKey(null);
    setUnmatchedVins([]);
    if (nextMode === "single") {
      const validVehicles =
        activeSourceKind === "BRANCH"
          ? vehicles.filter((v) => v.status === "AVAILABLE" && v.branchId === fromBranchId)
          : vehicles.filter(
              (v) => v.status === "WITH_DEALER" && v.currentSubDealerId === activeSubDealerId
            );
      const validById = new Map(validVehicles.map((v) => [v.vehicleId, v]));
      const keptIds = Array.from(selectedIds).filter((id) => validById.has(id));
      if (keptIds.length === 0) {
        setSelectedIds(new Set());
        resetSingleVehicleRows();
      } else {
        setSelectedIds(new Set(keptIds));
        setSingleVehicleRows(keptIds.map((id) => toPopulatedVehicleRow(validById.get(id)!)));
      }
    }
  };

  const toggleVehicle = (id: string) => {
    const veh = poolVehicles.find((v) => v.vehicleId === id);
    if (entryMode === "single") {
      const allowMultiSlots = singleVehicleRows.length > 1;
      if (!allowMultiSlots) {
        if (selectedIds.has(id)) {
          setSelectedIds(new Set());
          resetSingleVehicleRows();
        } else {
          setSelectedIds(new Set([id]));
          setSingleVehicleRows([
            veh
              ? toPopulatedVehicleRow(veh, singleVehicleRows[0]?.rowKey)
              : createEmptyVehicleRow(),
          ]);
        }
        return;
      }

      if (selectedIds.has(id)) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setSingleVehicleRows((prev) =>
          prev.map((r) =>
            r.vehicleId === id ? { ...createEmptyVehicleRow(), rowKey: r.rowKey } : r
          )
        );
      } else {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          next.add(id);
          return next;
        });
        if (veh) {
          setSingleVehicleRows((prev) => {
            const emptyIdx = prev.findIndex(
              (r) =>
                !r.vehicleId &&
                !r.chassisNumber.trim() &&
                !r.engineNumber.trim() &&
                !r.modelName.trim()
            );
            if (emptyIdx >= 0) {
              return prev.map((r, i) =>
                i === emptyIdx ? toPopulatedVehicleRow(veh, r.rowKey) : r
              );
            }
            return [...prev, toPopulatedVehicleRow(veh)];
          });
        }
      }
      return;
    }

    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyChassisListMatch = (rawList: string[], sourceLabel?: string) => {
    const uniqueVins = Array.from(
      new Set(rawList.map((v) => v.toUpperCase().trim()).filter(Boolean))
    );
    if (uniqueVins.length === 0) {
      toast.error("No Chassis Numbers (VIN) found to match.");
      return;
    }

    const byChassis = new Map<string, VehicleRecord>();
    poolVehicles.forEach((v) => {
      byChassis.set(v.chassisNumber.toUpperCase().trim(), v);
    });

    const matchedIds = new Set<string>();
    const missing: string[] = [];

    uniqueVins.forEach((vin) => {
      const found = byChassis.get(vin);
      if (found) matchedIds.add(found.vehicleId);
      else missing.push(vin);
    });

    setSelectedIds(matchedIds);
    setUnmatchedVins(missing);

    if (matchedIds.size > 0) {
      toast.success(
        `${matchedIds.size} vehicle${matchedIds.size > 1 ? "s" : ""} matched${
          sourceLabel ? ` from ${sourceLabel}` : ""
        }${missing.length > 0 ? ` (${missing.length} not held by YBC dealers)` : ""}`
      );
    } else {
      toast.error("None of those VINs are currently held by any eligible YBC sub-dealer.");
    }
  };

  const handleBulkFileSelected = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const isPdf = file.name.toLowerCase().trim().endsWith(".pdf");
      const sheet = isPdf
        ? await parsePdfInvoiceBuffer(buf, file.name)
        : parseSpreadsheetBuffer(buf);
      const { vins, metaByVin, previewRows } = parseReturnSheetRows(sheet.headers, sheet.rows);

      const matchedSet = new Set(
        poolVehicles.map((v) => v.chassisNumber.toUpperCase().trim())
      );
      setImportedFileName(file.name);
      setImportedMetaByVin(metaByVin);
      setImportedRows(
        previewRows.map((row) => ({ ...row, matched: matchedSet.has(row.chassisNumber) }))
      );
      setBulkVinInput(vins.join("\n"));
      applyChassisListMatch(vins, file.name);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to parse return sheet");
    }
  };

  const handleMatchPastedVins = () => {
    const tokens = bulkVinInput
      .split(/[\s,;|\n\r]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    setImportedFileName("");
    setImportedRows([]);
    setImportedMetaByVin(new Map());
    applyChassisListMatch(tokens);
  };

  const buildSampleRows = () => {
    const today = new Date().toISOString().slice(0, 10);
    if (poolVehicles.length > 0) {
      return poolVehicles.slice(0, 5).map((v, idx) => {
        const dealer = v.currentSubDealerId ? dealerById.get(v.currentSubDealerId) : undefined;
        return [
          idx + 1,
          `DC-00${idx + 1}`,
          today,
          dealer ? `${dealer.dealerName} (${dealer.dealerCode})` : "",
          v.chassisNumber,
          v.engineNumber || "",
          v.modelName || "",
          v.colorName || "",
          RETURN_REASONS[0],
          "",
        ];
      });
    }
    return [
      [
        1,
        "DC-001",
        today,
        "Arakkonam Yamaha Center (ARAKK)",
        "ME1RG66SAMPLE0001",
        "G3N4ESAMPLE00001",
        "YAMAHA MT-15",
        "METALLIC BLACK",
        "Unsold Stock Return",
        "Sample entry",
      ],
      [
        2,
        "DC-001",
        today,
        "Arakkonam Yamaha Center (ARAKK)",
        "ME1SELSAMPLE00002",
        "E33SESAMPLE00002",
        "YAMAHA RAYZR 125 FI",
        "MATTE BLUE",
        "Color / Model Swap",
        "Sample entry",
      ],
    ];
  };

  const handleDownloadSampleExcel = () => {
    const headers = [
      "S.No",
      "DC Number",
      "Return Date",
      "Sub-Dealer",
      "Chassis No.",
      "Engine No",
      "Model",
      "Color",
      "Reason",
      "Remark",
    ];
    const guideHeaders = ["Column Header", "Required", "Notes", "Example"];
    const guideRows = [
      ["S.No", "Optional", "Row number", "1"],
      ["DC Number", "Recommended", "Delivery Challan number for return tracking", "DC-001"],
      ["Return Date", "Recommended", "YYYY-MM-DD or DD/MM/YYYY (defaults to today)", "2026-12-23"],
      ["Sub-Dealer", "Optional", "Auto-detected from Chassis No. in YBC stock", "Arakkonam Yamaha Center (ARAKK)"],
      ["Chassis No.", "REQUIRED", "Exact VIN currently held by the YBC sub-dealer", "ME1RG66SAMPLE0001"],
      ["Engine No", "Recommended", "Engine number for verification", "G3N4ESAMPLE00001"],
      ["Model", "Recommended", "Vehicle model name", "YAMAHA MT-15"],
      ["Color", "Recommended", "Vehicle color", "METALLIC BLACK"],
      ["Reason", "Recommended", "Return reason", "Unsold Stock Return"],
      ["Remark", "Optional", "Additional return remark", "Sample entry"],
    ];

    exportMultiSheetExcel("YBC_Bulk_Return_Sample.xlsx", [
      { name: "Data", headers, rows: buildSampleRows() },
      { name: "Column Guide", headers: guideHeaders, rows: guideRows },
    ]);
  };

  const handleDownloadSampleCsv = () => {
    const headers = [
      "S.No",
      "DC Number",
      "Return Date",
      "Sub-Dealer",
      "Chassis No.",
      "Engine No",
      "Model",
      "Color",
      "Reason",
      "Remark",
    ];
    const csv = buildSafeCsvContent(headers, buildSampleRows());
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "YBC_Bulk_Return_Sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSamplePdf = async () => {
    const sampleRows = buildSampleRows();
    await exportTablePdf({
      fileName: "YBC_Bulk_Return_Sample.pdf",
      title: "Sample YBC Vehicle Return Sheet (Bulk Import Format)",
      subtitle: "Sub-Dealer Return Challan Template",
      orientation: "landscape",
      meta: [
        { label: "Sample DC No", value: "DC-001" },
        { label: "Return Date", value: new Date().toISOString().slice(0, 10) },
        { label: "Sample Units", value: `${sampleRows.length} Units` },
        { label: "Source", value: "YBC / Sub-Dealer Return" },
      ],
      headers: [
        "S.No",
        "DC No",
        "Return Date",
        "Sub-Dealer",
        "Chassis No.",
        "Engine No",
        "Model Name",
        "Color",
        "Reason",
      ],
      rows: sampleRows.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]]),
      columnStyles: {
        0: { cellWidth: 11, halign: "center" },
        1: { cellWidth: 18 },
        2: { cellWidth: 23 },
        4: { cellWidth: 38 },
        5: { cellWidth: 34 },
      },
    });
  };

  const totalCreditPreview = useMemo(() => {
    return roundInr(
      poolVehicles
        .filter((v) => selectedIds.has(v.vehicleId))
        .reduce((sum, v) => sum + resolveVehicleWholesaleRate(v), 0)
    );
  }, [poolVehicles, selectedIds]);

  const allEligibleSelected =
    eligibleVehicles.length > 0 &&
    eligibleVehicles.every((v) => selectedIds.has(v.vehicleId));

  const toggleAllEligible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allEligibleSelected) {
        eligibleVehicles.forEach((v) => next.delete(v.vehicleId));
      } else {
        eligibleVehicles.forEach((v) => next.add(v.vehicleId));
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (entryMode === "single") {
      if (!dcNumber.trim()) {
        setDcError("DC Number is required.");
        toast.error("Please enter DC Number.");
        return;
      }

      const finalVehicleIds = new Set(selectedIds);
      const byChassis = new Map<string, VehicleRecord>();
      poolVehicles.forEach((v) => {
        byChassis.set(v.chassisNumber.toUpperCase().trim(), v);
      });
      singleVehicleRows.forEach((row) => {
        const ch = row.chassisNumber.toUpperCase().trim();
        if (ch && byChassis.has(ch)) {
          finalVehicleIds.add(byChassis.get(ch)!.vehicleId);
        }
      });

      const formattedDetails = singleVehicleRows
        .map((row, idx) => {
          const parts = [
            row.modelName.trim(),
            row.colorName.trim(),
            row.chassisNumber.trim() ? `VIN: ${row.chassisNumber.trim().toUpperCase()}` : "",
            row.engineNumber.trim() ? `Eng: ${row.engineNumber.trim().toUpperCase()}` : "",
          ].filter(Boolean);
          if (parts.length === 0) return "";
          return singleVehicleRows.length > 1 ? `#${idx + 1} ${parts.join(" | ")}` : parts.join(" | ");
        })
        .filter(Boolean)
        .join(" ; ");

      const ok = await onSubmit(
        activeSourceKind === "BRANCH"
          ? {
              sourceType: "BRANCH",
              fromBranchId,
              toBranchId: "BR001",
              returnDate,
              dcNumber: dcNumber.trim().toUpperCase(),
              vehicleDetails: formattedDetails || undefined,
              reason,
              remarks: remarks.trim() || undefined,
              vehicleIds: Array.from(finalVehicleIds),
            }
          : {
              sourceType:
                selectedDealer?.dealerType === "OTHER_DEALER"
                  ? "OTHER_DEALER"
                  : "YBC_SUB_DEALER",
              fromSubDealerId: activeSubDealerId,
              toBranchId: "BR001",
              returnDate,
              dcNumber: dcNumber.trim().toUpperCase(),
              vehicleDetails: formattedDetails || undefined,
              reason,
              remarks: remarks.trim() || undefined,
              vehicleIds: Array.from(finalVehicleIds),
            }
      );
      if (ok) onClose();
      return;
    }

    // Bulk Import mode: auto-group selected vehicles by their holding YBC / Sub-Dealer
    const selectedVehicles = poolVehicles.filter((v) => selectedIds.has(v.vehicleId));
    const groupedByDealer = new Map<string, VehicleRecord[]>();
    selectedVehicles.forEach((v) => {
      if (!v.currentSubDealerId) return;
      const list = groupedByDealer.get(v.currentSubDealerId) || [];
      list.push(v);
      groupedByDealer.set(v.currentSubDealerId, list);
    });

    if (groupedByDealer.size === 0) {
      toast.error("Select or upload at least one sub-dealer held vehicle to return.");
      return;
    }

    const fallbackDate = new Date().toISOString().slice(0, 10);
    let allSucceeded = true;

    for (const [dealerId, dealerVehicles] of groupedByDealer.entries()) {
      const dealer = dealerById.get(dealerId);
      const firstVinMeta = importedMetaByVin.get(
        dealerVehicles[0]?.chassisNumber.toUpperCase().trim() || ""
      );
      const formattedBulkDetails = dealerVehicles
        .map((v) => {
          const meta = importedMetaByVin.get(v.chassisNumber.toUpperCase().trim());
          return [
            meta?.modelName || v.modelName,
            meta?.colorName || v.colorName,
            `VIN: ${v.chassisNumber}`,
            meta?.engineNumber || v.engineNumber ? `Eng: ${meta?.engineNumber || v.engineNumber}` : "",
          ]
            .filter(Boolean)
            .join(" | ");
        })
        .join(" ; ");

      const ok = await onSubmit({
        sourceType: dealer?.dealerType === "OTHER_DEALER" ? "OTHER_DEALER" : "YBC_SUB_DEALER",
        fromSubDealerId: dealerId,
        toBranchId: "BR001",
        returnDate: firstVinMeta?.returnDate || fallbackDate,
        dcNumber: firstVinMeta?.dcNumber,
        vehicleDetails: formattedBulkDetails || undefined,
        reason: firstVinMeta?.reason || RETURN_REASONS[0],
        remarks: firstVinMeta?.remarks,
        vehicleIds: dealerVehicles.map((v) => v.vehicleId),
      });
      if (!ok) {
        allSucceeded = false;
        break;
      }
    }

    if (allSucceeded) onClose();
  };

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-return-modal-title"
      style={
        workspaceLeftOffset > 0
          ? { paddingLeft: `${workspaceLeftOffset + 16}px`, paddingRight: "16px" }
          : undefined
      }
      className="ybc-modal-backdrop fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-900/45 backdrop-blur-[3px] overscroll-contain"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="ybc-dealer-modal ybc-modal-panel mx-auto w-[94vw] sm:w-[92vw] md:w-full md:max-w-[820px] max-h-[90dvh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden font-sans"
      >
        {/* Pinned Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="w-9 h-9 rounded-[10px] bg-[#EFF6FF] text-[#2563EB] inline-flex items-center justify-center shrink-0"
            >
              <RotateCcw className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="record-return-modal-title"
                className="text-[17px] sm:text-[20px] font-semibold text-slate-900 tracking-tight leading-tight truncate"
              >
                Record Vehicle Return
              </h2>
              {entryMode === "single" && activeSourceKind === "BRANCH" && selectedBranch ? (
                <p className="text-[12.5px] font-medium text-slate-500 leading-tight truncate mt-0.5">
                  Branch Return: {selectedBranch.branchName} ({selectedBranch.branchCode}) → Tirupattur HQ
                </p>
              ) : entryMode === "single" && selectedDealer ? (
                <p className="text-[12.5px] font-medium text-slate-500 leading-tight truncate mt-0.5">
                  {selectedDealer.dealerName} ({selectedDealer.dealerCode})
                </p>
              ) : (
                <p className="text-[12.5px] font-medium text-slate-500 leading-tight truncate mt-0.5">
                  Upload .xlsx or .csv return sheet ({poolVehicles.length} held by dealers)
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4 sm:py-5 space-y-4">
          {/* Mode Switcher: Single Entry | Bulk Import */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => switchEntryMode("single")}
              className={`h-9 px-3 rounded-[9px] text-[13px] font-semibold cursor-pointer transition-colors outline-none focus:outline-none ${
                entryMode === "single"
                  ? "bg-white text-blue-700 shadow-xs border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-800 border border-transparent"
              }`}
            >
              Single Entry
            </button>
            <button
              type="button"
              onClick={() => switchEntryMode("bulk")}
              className={`h-9 px-3 rounded-[9px] text-[13px] font-semibold cursor-pointer transition-colors outline-none focus:outline-none ${
                entryMode === "bulk"
                  ? "bg-white text-blue-700 shadow-xs border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-800 border border-transparent"
              }`}
            >
              Bulk Import
            </button>
          </div>

          {/* Return Metadata & Vehicle Details — Single Entry mode */}
          {entryMode === "single" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 items-start">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-[13px] font-medium text-slate-700 leading-snug">
                      {activeSourceKind === "BRANCH" ? "Returning Branch" : "Returning Sub-Dealer"}{" "}
                      <span className="text-rose-500">*</span>
                    </label>
                    {!lockedSubDealerId && (
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => {
                            setSourceKind("SUB_DEALER");
                            setSelectedIds(new Set());
                            resetSingleVehicleRows();
                            setActiveChassisRowKey(null);
                            setSearchTerm("");
                            setUnmatchedVins([]);
                          }}
                          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                            activeSourceKind === "SUB_DEALER"
                              ? "bg-white text-blue-700 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          Sub-Dealer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSourceKind("BRANCH");
                            setSelectedIds(new Set());
                            resetSingleVehicleRows();
                            setActiveChassisRowKey(null);
                            setSearchTerm("");
                            setUnmatchedVins([]);
                          }}
                          className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                            activeSourceKind === "BRANCH"
                              ? "bg-white text-blue-700 shadow-2xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          Branch
                        </button>
                      </div>
                    )}
                  </div>
                  {lockedSubDealerId ? (
                    <div className="box-border w-full h-10 px-3 bg-slate-100 border border-slate-200 rounded-[10px] text-[13.5px] font-medium text-slate-600 flex items-center truncate">
                      {selectedDealer
                        ? `${selectedDealer.dealerName} (${selectedDealer.dealerCode})`
                        : activeSubDealerId}
                    </div>
                  ) : activeSourceKind === "BRANCH" ? (
                    <CustomDropdown
                      value={fromBranchId}
                      onChange={(v) => {
                        setFromBranchId(v);
                        setSelectedIds(new Set());
                        resetSingleVehicleRows();
                        setActiveChassisRowKey(null);
                        setSearchTerm("");
                        setUnmatchedVins([]);
                      }}
                      options={RETURNABLE_BRANCHES.map((b) => ({
                        value: b.branchId,
                        label: `${b.branchName} (${b.branchCode})`,
                      }))}
                      placeholder="Select Branch"
                      placement="down"
                      matchTriggerWidth
                    />
                  ) : (
                    <CustomDropdown
                      value={fromSubDealerId}
                      onChange={(v) => {
                        setFromSubDealerId(v);
                        setSelectedIds(new Set());
                        resetSingleVehicleRows();
                        setActiveChassisRowKey(null);
                        setSearchTerm("");
                        setUnmatchedVins([]);
                      }}
                      options={dealers.map((d) => ({
                        value: d.subDealerId,
                        label: `${d.dealerName} (${d.dealerCode})`,
                      }))}
                      placeholder="Select Dealer"
                      placement="down"
                      matchTriggerWidth
                    />
                  )}
                </div>

                <div className="min-w-0">
                  <label className={LABEL_CLASS}>
                    Return Date <span className="text-rose-500">*</span>
                  </label>
                  <CustomDatePicker value={returnDate} onChange={setReturnDate} />
                </div>

                <div className="min-w-0">
                  <label className={LABEL_CLASS}>
                    DC Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={dcNumber}
                    onChange={(e) => {
                      setDcNumber(e.target.value);
                      if (dcError) setDcError("");
                    }}
                    placeholder="Enter DC Number (e.g. DC-001)"
                    aria-invalid={Boolean(dcError)}
                    className={`${INPUT_CLASS} uppercase tabular-nums ${
                      dcError ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20" : ""
                    }`}
                  />
                  {dcError && (
                    <p className="text-xs font-medium text-rose-600 mt-1">{dcError}</p>
                  )}
                </div>

                <div className="min-w-0">
                  <label className={LABEL_CLASS}>
                    Reason <span className="text-rose-500">*</span>
                  </label>
                  <CustomDropdown
                    value={reason}
                    onChange={setReason}
                    options={RETURN_REASONS.map((r) => ({ value: r, label: r }))}
                    searchable={false}
                    placement="down"
                    matchTriggerWidth
                  />
                </div>

                <div className="sm:col-span-2 min-w-0">
                  <label className={LABEL_CLASS}>Note (Optional)</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional return remark..."
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-700 block">
                      Vehicle Details ({singleVehicleRows.length})
                    </span>
                    <span className="text-[11.5px] text-slate-500">
                      Auto-filled when you select a bike below · Editable
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSingleVehicleRow}
                    className={`${BUTTON_VARIANTS.secondary} h-9 px-3 rounded-[9px] text-xs font-semibold inline-flex items-center gap-1.5 border-dashed border-blue-300 text-blue-700 hover:bg-blue-50 hover:border-blue-400 shrink-0`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Return</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {singleVehicleRows.map((row, idx) => (
                    <div
                      key={row.rowKey}
                      className={
                        singleVehicleRows.length > 1
                          ? "rounded-xl border border-slate-200 bg-white p-3.5 space-y-3"
                          : "space-y-3"
                      }
                    >
                      {singleVehicleRows.length > 1 && (
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                          <span className="text-xs font-semibold text-slate-700">
                            Return Vehicle #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSingleVehicleRow(row.rowKey)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
                        <div className="min-w-0 relative">
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label className="text-[13px] font-medium text-slate-700 leading-snug">
                              Chassis No (VIN)
                            </label>
                            <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                              {poolVehicles.length} available
                            </span>
                          </div>
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={row.chassisNumber}
                              onFocus={() => setActiveChassisRowKey(row.rowKey)}
                              onBlur={() => {
                                window.setTimeout(() => {
                                  setActiveChassisRowKey((curr) =>
                                    curr === row.rowKey ? null : curr
                                  );
                                }, 140);
                              }}
                              onChange={(e) => {
                                setActiveChassisRowKey(row.rowKey);
                                updateSingleVehicleField(
                                  row.rowKey,
                                  "chassisNumber",
                                  e.target.value
                                );
                              }}
                              placeholder="Search & click Chassis No..."
                              className={`${INPUT_CLASS} pl-8 uppercase tabular-nums`}
                              autoComplete="off"
                            />
                          </div>
                          {activeChassisRowKey === row.rowKey && (() => {
                            const q = row.chassisNumber.trim().toLowerCase();
                            const suggestions = q
                              ? poolVehicles.filter(
                                  (v) =>
                                    v.chassisNumber.toLowerCase().includes(q) ||
                                    (v.engineNumber || "").toLowerCase().includes(q) ||
                                    (v.modelName || "").toLowerCase().includes(q) ||
                                    (v.modelCode || "").toLowerCase().includes(q) ||
                                    (v.colorName || "").toLowerCase().includes(q)
                                )
                              : poolVehicles;
                            return (
                              <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl divide-y divide-slate-100">
                                {suggestions.length === 0 ? (
                                  <div className="px-3 py-3 text-xs text-slate-500 text-center">
                                    {activeSourceKind === "BRANCH"
                                      ? "No matching AVAILABLE vehicles at this branch."
                                      : "No matching vehicles held by this sub-dealer."}
                                  </div>
                                ) : (
                                  suggestions.map((v) => {
                                    const alreadyPicked = selectedIds.has(v.vehicleId);
                                    return (
                                      <button
                                        key={v.vehicleId}
                                        type="button"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          selectVehicleForRow(row.rowKey, v);
                                        }}
                                        className={`w-full text-left px-3 py-2 text-xs hover:bg-blue-50/70 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                          alreadyPicked ? "bg-emerald-50/60" : ""
                                        }`}
                                      >
                                        <div className="min-w-0">
                                          <div className="font-mono font-semibold text-slate-900 truncate">
                                            {v.chassisNumber}
                                          </div>
                                          <div className="text-[11px] text-slate-500 truncate">
                                            {v.engineNumber ? `${v.engineNumber} • ` : ""}
                                            {v.modelName}
                                            {v.modelCode ? ` (${v.modelCode})` : ""}
                                            {v.colorName ? ` • ${v.colorName}` : ""}
                                          </div>
                                        </div>
                                        <span
                                          className={`shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${
                                            alreadyPicked
                                              ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                              : activeSourceKind === "BRANCH"
                                              ? "bg-blue-50 text-blue-700 border-blue-200"
                                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                          }`}
                                        >
                                          {alreadyPicked
                                            ? "Selected"
                                            : activeSourceKind === "BRANCH"
                                            ? "AVAILABLE"
                                            : `CR ₹${formatInr(resolveVehicleWholesaleRate(v))}`}
                                        </span>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            );
                          })()}
                        </div>

                        <div className="min-w-0">
                          <label className={LABEL_CLASS}>Engine No</label>
                          <input
                            type="text"
                            value={row.engineNumber}
                            onChange={(e) =>
                              updateSingleVehicleField(
                                row.rowKey,
                                "engineNumber",
                                e.target.value
                              )
                            }
                            placeholder="Enter or select Engine No..."
                            className={`${INPUT_CLASS} uppercase tabular-nums`}
                          />
                        </div>

                        <div className="min-w-0">
                          <label className={LABEL_CLASS}>Model</label>
                          <input
                            type="text"
                            value={row.modelName}
                            onChange={(e) =>
                              updateSingleVehicleField(
                                row.rowKey,
                                "modelName",
                                e.target.value
                              )
                            }
                            placeholder="Enter or select Model..."
                            className={INPUT_CLASS}
                          />
                        </div>

                        <div className="min-w-0">
                          <label className={LABEL_CLASS}>Color</label>
                          <input
                            type="text"
                            value={row.colorName}
                            onChange={(e) =>
                              updateSingleVehicleField(
                                row.rowKey,
                                "colorName",
                                e.target.value
                              )
                            }
                            placeholder="Enter or select Color..."
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bulk Import Panel */}
          {entryMode === "bulk" && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3">
              <div
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  importedRows.length > 0 || importedFileName || unmatchedVins.length > 0 || selectedIds.size > 0
                    ? "pb-3 border-b border-slate-200/80"
                    : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-[10px] bg-blue-50 border border-blue-100 text-blue-600 inline-flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-[18px] h-[18px]" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-slate-900 leading-snug">
                      Bulk Import Return Sheet
                    </div>
                    <div className="text-[12px] font-normal text-slate-500 leading-snug mt-0.5">
                      Upload .xlsx or .csv return sheet
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0 w-full sm:w-auto">
                  <ExportDropdown
                    label="Sample Format"
                    excelLabel="Sample Excel (.xlsx)"
                    csvLabel="Sample CSV (.csv)"
                    title="Download sample return sheet in Excel or CSV"
                    triggerClassName="w-full sm:w-auto !px-3.5 !text-[13px] !font-semibold !rounded-[10px] justify-center"
                    onExportExcel={handleDownloadSampleExcel}
                    onExportCsv={handleDownloadSampleCsv}
                  />
                  <label
                    className={`${BUTTON_VARIANTS.primary} w-full sm:w-auto h-[42px] px-3.5 !text-[13px] font-semibold rounded-[10px] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap leading-none`}
                  >
                    <UploadCloud className="w-4 h-4 shrink-0" />
                    <span className="sm:hidden">Upload File</span>
                    <span className="hidden sm:inline">Upload Excel / CSV</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleBulkFileSelected(file);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {importedRows.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white max-h-44">
                  <table className="w-full min-w-[600px] text-left text-xs whitespace-nowrap border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <tr>
                        <th className="py-2 px-2.5 text-center w-10">S.No</th>
                        <th className="py-2 px-3">DC No</th>
                        <th className="py-2 px-3">Chassis No (VIN)</th>
                        <th className="py-2 px-3">Engine No</th>
                        <th className="py-2 px-3">Model / Color</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {importedRows.map((row) => (
                        <tr key={`${row.rowNo}-${row.chassisNumber}`}>
                          <td className="py-2 px-2.5 text-center text-slate-500 tabular-nums">{row.rowNo}</td>
                          <td className="py-2 px-3 text-slate-700 tabular-nums">{row.dcNumber || "—"}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900 tabular-nums">{row.chassisNumber}</td>
                          <td className="py-2 px-3 text-slate-600 tabular-nums">{row.engineNumber || "—"}</td>
                          <td className="py-2 px-3 text-slate-700">
                            {[row.modelName, row.colorName].filter(Boolean).join(" · ") || "—"}
                          </td>
                          <td className="py-2 px-3">
                            {row.matched ? (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                                Ready
                              </span>
                            ) : (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold">
                                Not in YBC Stock
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {(importedFileName || unmatchedVins.length > 0 || selectedIds.size > 0) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {importedFileName && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-medium">
                      File: {importedFileName}
                    </span>
                  )}
                  {selectedIds.size > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {selectedIds.size} vehicle{selectedIds.size > 1 ? "s" : ""} selected for return
                    </span>
                  )}
                  {unmatchedVins.length > 0 && (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-medium"
                      title={unmatchedVins.join(", ")}
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      {unmatchedVins.length} unmatched ({unmatchedVins.slice(0, 2).join(", ")}
                      {unmatchedVins.length > 2 ? "..." : ""})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Vehicle Picker */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <span className="text-[13.5px] font-semibold text-slate-800 leading-snug whitespace-nowrap">
                  {entryMode === "single"
                    ? "Select Vehicle to Return"
                    : "Select Vehicle(s) to Return"}
                </span>
                <span className="text-[12px] font-medium text-slate-500 tabular-nums whitespace-nowrap">
                  ({selectedIds.size} selected / {eligibleVehicles.length} available)
                </span>
                {entryMode === "bulk" && eligibleVehicles.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAllEligible}
                    className="text-[12.5px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    {allEligibleSelected ? "Clear All" : "Select All"}
                  </button>
                )}
              </div>
              <div className="relative flex-1 min-w-0 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={entryMode === "bulk" ? "Search VIN, dealer, model..." : "Search VIN or model..."}
                  className="box-border w-full h-[40px] pl-9 pr-3.5 rounded-[10px] bg-white border border-slate-300 hover:border-slate-400 text-[13px] font-normal text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                />
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {eligibleVehicles.length === 0 ? (
                <div className="px-4 py-5 text-center text-[13px] font-normal text-slate-500">
                  {entryMode === "single"
                    ? activeSourceKind === "BRANCH"
                      ? "No AVAILABLE vehicles currently at this branch."
                      : "No vehicles currently held by this sub-dealer."
                    : "No vehicles currently held by any YBC sub-dealer."}
                </div>
              ) : (
                eligibleVehicles.map((v) => {
                  const checked = selectedIds.has(v.vehicleId);
                  const dealer = v.currentSubDealerId ? dealerById.get(v.currentSubDealerId) : undefined;
                  return (
                    <label
                      key={v.vehicleId}
                      className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px] cursor-pointer hover:bg-blue-50/40 transition-colors ${
                        checked ? "bg-blue-50/60" : ""
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type={
                            entryMode === "single" && singleVehicleRows.length === 1
                              ? "radio"
                              : "checkbox"
                          }
                          name={
                            entryMode === "single" && singleVehicleRows.length === 1
                              ? "singleReturnVehicle"
                              : undefined
                          }
                          checked={checked}
                          onChange={() => toggleVehicle(v.vehicleId)}
                          className="w-4 h-4 rounded border-slate-300 accent-blue-600 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-slate-900 tabular-nums truncate">
                              {v.chassisNumber}
                            </span>
                            {entryMode === "bulk" && dealer && (
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 truncate">
                                {dealer.dealerName}
                              </span>
                            )}
                          </div>
                          <div className="text-[12px] text-slate-500 truncate">
                            {v.modelName} ({v.modelCode}) &bull; {v.colorName}
                          </div>
                        </div>
                      </div>
                      <div className="text-[12.5px] font-semibold text-emerald-700 whitespace-nowrap tabular-nums shrink-0">
                        {activeSourceKind === "BRANCH"
                          ? "AVAILABLE"
                          : `CR ₹${formatInr(resolveVehicleWholesaleRate(v))}`}
                      </div>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-[13px] leading-snug text-blue-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
            <span>
              {activeSourceKind === "BRANCH" ? (
                <>
                  Returns selected vehicle(s) from{" "}
                  <strong>{selectedBranch?.branchName || "Branch"}</strong> back to{" "}
                  <strong>Tirupattur Inventory (AVAILABLE)</strong>.
                </>
              ) : (
                <>
                  Returns selected vehicle(s) to <strong>Tirupattur Inventory (AVAILABLE)</strong>{" "}
                  and removes them from the dealer&apos;s vehicle list.
                </>
              )}
            </span>
            {activeSourceKind !== "BRANCH" && totalCreditPreview > 0 && (
              <span className="font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                Auto Ledger Credit: ₹{formatInr(totalCreditPreview)}
              </span>
            )}
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="shrink-0 flex items-center justify-end gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/70">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 sm:flex-initial h-[40px] px-3 sm:px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center whitespace-nowrap cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || selectedIds.size === 0}
            className={`flex-1 sm:flex-initial h-[40px] px-3 sm:px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${BUTTON_VARIANTS.primary}`}
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>{isSubmitting ? "Recording..." : `Confirm Return (${selectedIds.size})`}</span>
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
