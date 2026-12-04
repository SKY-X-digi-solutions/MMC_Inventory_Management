"use client";

import React, { useState } from "react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { DEFAULT_VEHICLE_MODELS } from "@/services/modelCatalog.service";
import { SingleInwardInput } from "../inward.schema";
import { SupplierPlantSelect } from "./SupplierPlantSelect";
import { VehicleModelTaxFields } from "./VehicleModelTaxFields";

interface SingleInwardFormProps {
  branchId: string;
  onBranchChange: (val: string) => void;
  plantId: string;
  onPlantChange: (val: string) => void;
  isProcessing: boolean;
  onSubmit: (input: SingleInwardInput) => Promise<boolean>;
}

export const SingleInwardForm: React.FC<SingleInwardFormProps> = ({
  branchId,
  onBranchChange,
  plantId,
  onPlantChange,
  isProcessing,
  onSubmit,
}) => {
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState(`E${Date.now().toString().slice(-9)}`);
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [selectedModelId, setSelectedModelId] = useState(DEFAULT_VEHICLE_MODELS[0].modelId);
  const model = DEFAULT_VEHICLE_MODELS.find((m) => m.modelId === selectedModelId) || DEFAULT_VEHICLE_MODELS[0];
  const [specCode, setSpecCode] = useState("STD");
  const [colorId, setColorId] = useState(model.colors[0]?.colorId || "");
  const color = model.colors.find((c) => c.colorId === colorId) || model.colors[0];

  const [chassisNumber, setChassisNumber] = useState("");
  const [engineNumber, setEngineNumber] = useState("");
  const [keyNumber, setKeyNumber] = useState("");
  const [batteryNumber, setBatteryNumber] = useState("");
  const [grossAmount, setGrossAmount] = useState(model.purchaseRate || 65590);
  const [gstPercent, setGstPercent] = useState(18);
  const [cessAmount, setCessAmount] = useState(0);
  const [invoiceDocumentUrl, setInvoiceDocumentUrl] = useState("");

  const netAmount = roundInr(grossAmount + (grossAmount * gstPercent) / 100 + cessAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSubmit({
      branchId,
      plantId,
      supplierInvoiceNo,
      invoiceDate,
      invoiceDocumentUrl: invoiceDocumentUrl.trim() || undefined,
      modelCode: model.modelCode,
      specCode,
      modelName: model.modelName,
      colorCode: color?.colorId || "STD",
      colorName: color?.colorName || "Standard",
      chassisNumber,
      engineNumber,
      keyNumber,
      batteryNumber,
      grossAmount,
      gstPercent,
      cessAmount,
    });
    if (ok) {
      setChassisNumber("");
      setEngineNumber("");
      setKeyNumber("");
      setBatteryNumber("");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <CustomDropdown
          label="Destination Branch"
          value={branchId}
          onChange={onBranchChange}
          options={DEALERSHIP_BRANCHES.map((b) => ({ value: b.branchId, label: `${b.branchName} (${b.branchCode})` }))}
        />
        <SupplierPlantSelect value={plantId} onChange={onPlantChange} />
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Yamaha Invoice No</label>
          <input
            type="text"
            required
            value={supplierInvoiceNo}
            onChange={(e) => setSupplierInvoiceNo(e.target.value)}
            className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Invoice Date</label>
          <input
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-semibold"
          />
        </div>
      </div>

      <VehicleModelTaxFields
        selectedModelId={selectedModelId}
        onModelChange={(id, defColor, defGross) => {
          setSelectedModelId(id);
          setColorId(defColor);
          setGrossAmount(defGross);
        }}
        specCode={specCode}
        onSpecCodeChange={setSpecCode}
        colorId={colorId}
        onColorChange={setColorId}
        grossAmount={grossAmount}
        onGrossChange={setGrossAmount}
        gstPercent={gstPercent}
        onGstPercentChange={setGstPercent}
        cessAmount={cessAmount}
        onCessChange={setCessAmount}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Chassis No. (VIN) *</label>
          <input
            type="text"
            required
            placeholder="ME1RGA88BT0014964"
            value={chassisNumber}
            onChange={(e) => setChassisNumber(e.target.value.toUpperCase())}
            className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-blue-900"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Engine No. *</label>
          <input
            type="text"
            required
            placeholder="G3N4E1377390"
            value={engineNumber}
            onChange={(e) => setEngineNumber(e.target.value.toUpperCase())}
            className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold"
          />
        </div>
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Key No.</label>
          <input type="text" value={keyNumber} onChange={(e) => setKeyNumber(e.target.value)} className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono" />
        </div>
        <div>
          <label className="text-[11px] font-bold text-slate-700 block mb-1">Battery No.</label>
          <input type="text" value={batteryNumber} onChange={(e) => setBatteryNumber(e.target.value)} className="w-full h-9.5 px-3 bg-white border border-slate-300 rounded-xl text-xs font-mono" />
        </div>
      </div>

      <input
        type="text"
        value={invoiceDocumentUrl}
        onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
        placeholder="Supplier Invoice File / Reference URL (used by MMC Insurance PDF workflow)"
        className="w-full h-9.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
      />

      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="text-xs text-slate-700">
          Net Purchase Cost: <strong className="text-blue-700 font-mono text-sm">₹{formatInr(netAmount)}</strong>
        </div>
        <button
          type="submit"
          disabled={isProcessing}
          className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl cursor-pointer"
        >
          {isProcessing ? "Saving..." : "Save Single Vehicle & Generate Voucher"}
        </button>
      </div>
    </form>
  );
};
