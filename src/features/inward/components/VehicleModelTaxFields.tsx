"use client";

import React from "react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { DEFAULT_VEHICLE_MODELS } from "@/services/modelCatalog.service";

interface VehicleModelTaxFieldsProps {
  selectedModelId: string;
  onModelChange: (modelId: string, defaultColorId: string, defaultGross: number) => void;
  specCode: string;
  onSpecCodeChange: (val: string) => void;
  colorId: string;
  onColorChange: (val: string) => void;
  grossAmount: number;
  onGrossChange: (val: number) => void;
  gstPercent: number;
  onGstPercentChange: (val: number) => void;
  cessAmount: number;
  onCessChange: (val: number) => void;
}

export const VehicleModelTaxFields: React.FC<VehicleModelTaxFieldsProps> = ({
  selectedModelId,
  onModelChange,
  specCode,
  onSpecCodeChange,
  colorId,
  onColorChange,
  grossAmount,
  onGrossChange,
  gstPercent,
  onGstPercentChange,
  cessAmount,
  onCessChange,
}) => {
  const activeModel =
    DEFAULT_VEHICLE_MODELS.find((m) => m.modelId === selectedModelId) ||
    DEFAULT_VEHICLE_MODELS[0];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 bg-blue-50/50 p-4 rounded-2xl border border-blue-200/70">
      <div className="sm:col-span-2">
        <CustomDropdown
          label="Yamaha Model"
          value={selectedModelId}
          onChange={(val) => {
            const found = DEFAULT_VEHICLE_MODELS.find((m) => m.modelId === val);
            onModelChange(val, found?.colors[0]?.colorId || "", found?.purchaseRate || 0);
          }}
          options={DEFAULT_VEHICLE_MODELS.map((m) => ({
            value: m.modelId,
            label: m.modelName,
            subLabel: m.modelCode,
          }))}
        />
      </div>

      <div>
        <label className="text-sm font-semibold text-blue-900 block mb-1">Spec Code</label>
        <input
          type="text"
          value={specCode}
          onChange={(e) => onSpecCodeChange(e.target.value.toUpperCase())}
          className="w-full h-10 text-sm tabular-nums font-medium bg-white border border-slate-300 rounded-xl px-3"
        />
      </div>

      <CustomDropdown
        label="Color"
        value={colorId}
        onChange={onColorChange}
        options={activeModel.colors.map((c) => ({ value: c.colorId, label: c.colorName }))}
      />

      <div>
        <label className="text-sm font-semibold text-blue-900 block mb-1">Gross Price (₹)</label>
        <input
          type="number"
          step="0.01"
          value={grossAmount}
          onChange={(e) => onGrossChange(Number(e.target.value))}
          className="w-full h-10 text-sm tabular-nums bg-white border border-slate-300 rounded-xl px-3"
        />
      </div>

      <div>
        <label className="text-sm font-semibold text-blue-900 block mb-1">GST % / CESS</label>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="number"
            value={gstPercent}
            onChange={(e) => onGstPercentChange(Number(e.target.value))}
            className="w-full h-10 text-sm tabular-nums bg-white border border-slate-300 rounded-xl px-2"
          />
          <input
            type="number"
            value={cessAmount}
            onChange={(e) => onCessChange(Number(e.target.value))}
            className="w-full h-10 text-sm tabular-nums bg-white border border-slate-300 rounded-xl px-2"
          />
        </div>
      </div>
    </div>
  );
};

