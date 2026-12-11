"use client";

import React, { useState } from "react";
import { Plus, Trash2, FileSpreadsheet } from "lucide-react";
import { getInwardReceivingBranches } from "@/core/config";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import {
  SupplierPlantSelect,
  VehicleModelTaxFields,
  useVehicleModelSelection,
} from "@/features/inward";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { CreateSingleVoucherInput } from "../purchaseVouchers.schema";

interface SingleVoucherFormProps {
  defaultBranchId: string;
  isSaving: boolean;
  onSubmit: (input: CreateSingleVoucherInput) => Promise<boolean>;
  onCancel?: () => void;
}

export const SingleVoucherForm: React.FC<SingleVoucherFormProps> = ({
  defaultBranchId,
  isSaving,
  onSubmit,
  onCancel,
}) => {
  const today = new Date().toISOString().split("T")[0];
  const [branchId, setBranchId] = useState(
    defaultBranchId && defaultBranchId !== "ALL"
      ? defaultBranchId
      : getInwardReceivingBranches()[0].branchId
  );
  const [plantId, setPlantId] = useState("");
  const [voucherNumber, setVoucherNumber] = useState(`PV-${Date.now().toString().slice(-6)}`);
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState(`E${Date.now().toString().slice(-9)}`);
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [invoiceDocumentUrl, setInvoiceDocumentUrl] = useState("");

  const {
    models,
    selectedModelId,
    specCode,
    setSpecCode,
    colorId,
    setColorId,
    grossAmount: unitGross,
    setGrossAmount: setUnitGross,
    gstPercent,
    setGstPercent,
    cessAmount,
    setCessAmount,
    customDraft,
    setCustomDraft,
    isSavingCustomModel,
    handleModelChange,
    handleSaveCustomModel,
    handleCancelCustomModel,
    resolveModelForSubmit,
  } = useVehicleModelSelection();
  const [units, setUnits] = useState([{ chassisNumber: "", engineNumber: "", keyNumber: "", batteryNumber: "" }]);

  const unitNet = roundInr(unitGross + (unitGross * gstPercent) / 100 + cessAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = await resolveModelForSubmit();
    if (!resolved) return;

    await onSubmit({
      branchId,
      plantId,
      voucherNumber,
      supplierInvoiceNo,
      invoiceDate,
      invoiceDocumentUrl: invoiceDocumentUrl.trim() || undefined,
      modelCode: resolved.model.modelCode,
      specCode,
      modelName: resolved.model.modelName,
      colorCode: resolved.color?.colorId || "STD",
      colorName: resolved.color?.colorName || "Standard",
      unitGross,
      gstPercent,
      cessAmount,
      units,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="ipad-single-voucher-form bg-white p-4 sm:p-6 rounded-3xl border-2 border-blue-200 shadow-md space-y-5">
      <div className="ipad-single-voucher-header flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-slate-900">New Single Purchase Voucher &amp; Vehicle Entry</h3>
        </div>
        {onCancel && (
          <button type="button" onClick={onCancel} className="text-sm font-medium text-slate-500 hover:text-slate-800">
            Cancel
          </button>
        )}
      </div>

      <div className="ipad-single-voucher-summary-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200">
        <CustomDropdown
          label="Destination Branch"
          value={branchId}
          searchable={false}
          onChange={setBranchId}
          options={getInwardReceivingBranches().map((b) => ({
            value: b.branchId,
            label: `${b.branchName} (${b.branchCode})`,
          }))}
        />
        <SupplierPlantSelect value={plantId} onChange={setPlantId} />
        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1">Voucher Number</label>
          <input
            type="text"
            value={voucherNumber}
            onChange={(e) => setVoucherNumber(e.target.value)}
            className="w-full h-10 text-sm font-medium tabular-nums bg-white border border-slate-300 rounded-xl px-3"
          />
        </div>
        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1">Yamaha Invoice No &amp; Date</label>
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5">
            <input
              type="text"
              value={supplierInvoiceNo}
              onChange={(e) => setSupplierInvoiceNo(e.target.value)}
              className="w-full h-10 text-sm tabular-nums font-medium bg-white border border-slate-300 rounded-xl px-2.5"
            />
            <CustomDatePicker
              id="single-voucher-invoice-date"
              value={invoiceDate}
              onChange={setInvoiceDate}
            />
          </div>
        </div>
      </div>

      <div className="ipad-single-voucher-model-fields">
        <VehicleModelTaxFields
          models={models}
          selectedModelId={selectedModelId}
          onModelChange={handleModelChange}
          specCode={specCode}
          onSpecCodeChange={setSpecCode}
          colorId={colorId}
          onColorChange={setColorId}
          grossAmount={unitGross}
          onGrossChange={setUnitGross}
          gstPercent={gstPercent}
          onGstPercentChange={setGstPercent}
          cessAmount={cessAmount}
          onCessChange={setCessAmount}
          customDraft={customDraft}
          onCustomDraftChange={setCustomDraft}
          onSaveCustomModel={handleSaveCustomModel}
          onCancelCustomModel={handleCancelCustomModel}
          isSavingCustomModel={isSavingCustomModel}
        />
      </div>

      <div className="ipad-single-voucher-vehicle-grid space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">Vehicle Chassis &amp; Engine Grid ({units.length})</span>
          <button
            type="button"
            onClick={() => setUnits([...units, { chassisNumber: "", engineNumber: "", keyNumber: "", batteryNumber: "" }])}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-100 hover:bg-blue-200 text-blue-800 text-sm font-medium rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Unit</span>
          </button>
        </div>

        <div className="ipad-horizontal-table border border-slate-200 rounded-2xl overflow-x-auto">
          <table className="ipad-single-voucher-table w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-100 text-xs font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">S.No</th>
                <th className="py-2.5 px-3">Chassis No (VIN)</th>
                <th className="py-2.5 px-3">Engine No</th>
                <th className="py-2.5 px-3">Key No</th>
                <th className="py-2.5 px-3">Battery No</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {units.map((u, idx) => (
                <tr key={idx}>
                  <td className="py-2 px-3 text-slate-400 text-xs">{idx + 1}</td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      required
                      placeholder="ME1RGA..."
                      value={u.chassisNumber}
                      onChange={(e) => {
                        const copy = [...units];
                        copy[idx].chassisNumber = e.target.value.toUpperCase();
                        setUnits(copy);
                      }}
                      className="w-full text-sm tabular-nums font-medium text-slate-800 placeholder:text-slate-400 bg-white border border-slate-300 hover:border-slate-400 rounded-lg px-2.5 py-1.5 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      required
                      placeholder="G3N4E..."
                      value={u.engineNumber}
                      onChange={(e) => {
                        const copy = [...units];
                        copy[idx].engineNumber = e.target.value.toUpperCase();
                        setUnits(copy);
                      }}
                      className="w-full text-sm tabular-nums font-medium text-slate-800 placeholder:text-slate-400 bg-white border border-slate-300 hover:border-slate-400 rounded-lg px-2.5 py-1.5 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={u.keyNumber}
                      onChange={(e) => {
                        const copy = [...units];
                        copy[idx].keyNumber = e.target.value;
                        setUnits(copy);
                      }}
                      className="w-24 text-sm tabular-nums font-medium text-slate-800 placeholder:text-slate-400 bg-white border border-slate-300 hover:border-slate-400 rounded-lg px-2.5 py-1.5 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="text"
                      value={u.batteryNumber}
                      onChange={(e) => {
                        const copy = [...units];
                        copy[idx].batteryNumber = e.target.value;
                        setUnits(copy);
                      }}
                      className="w-28 text-sm tabular-nums font-medium text-slate-800 placeholder:text-slate-400 bg-white border border-slate-300 hover:border-slate-400 rounded-lg px-2.5 py-1.5 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
                    />
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      type="button"
                      disabled={units.length <= 1}
                      onClick={() => setUnits(units.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <input
          type="text"
          value={invoiceDocumentUrl}
          onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
          placeholder="Supplier Invoice Document URL or Reference (linked for MMC Insurance PDF)"
          className="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2"
        />
      </div>

      <div className="ipad-single-voucher-footer flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
        <div className="text-sm text-slate-600">
          Net per unit: <strong className="text-slate-900">₹{formatInr(unitNet)}</strong> &bull; Total ({units.length}):{" "}
          <strong className="text-blue-700 tabular-nums">₹{formatInr(unitNet * units.length)}</strong>
        </div>
        <button
          type="submit"
          disabled={isSaving}
          className={`px-6 py-2.5 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
        >
          {isSaving ? "Saving..." : "Post Purchase Voucher & Add Stock"}
        </button>
      </div>
    </form>
  );
};
