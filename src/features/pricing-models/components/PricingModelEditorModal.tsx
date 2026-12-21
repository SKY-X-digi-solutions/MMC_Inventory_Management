"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
import { formatInr } from "@/shared/utils/currency";
import {
  ModelCategory,
  PricingColorVariant,
  PricingModelInput,
  PricingModelRecord,
} from "../pricingModels.schema";
import { calculatePricingBreakdown } from "../pricingModels.service";

interface PricingModelEditorModalProps {
  isOpen: boolean;
  initialModel?: PricingModelRecord | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: PricingModelInput, existingCreatedAt?: string) => Promise<boolean>;
}

const CATEGORIES: ModelCategory[] = [
  "SCOOTER",
  "FZ SERIES",
  "RETRO -155",
  "SPORTS - 155 CC",
  "RACING - 150CC",
  "SPORTS - SCOOTER",
  "ELECTRIC SCOOTER",
  "RACING - 200 CC",
];

export const PricingModelEditorModal: React.FC<PricingModelEditorModalProps> = ({
  isOpen,
  initialModel,
  isSaving,
  onClose,
  onSave,
}) => {
  const [modelCode, setModelCode] = useState(initialModel?.modelCode || "");
  const [specCode, setSpecCode] = useState(initialModel?.specCode || "STD");
  const [modelName, setModelName] = useState(initialModel?.modelName || "");
  const [variantName, setVariantName] = useState(initialModel?.variantName || "");
  const [category, setCategory] = useState<ModelCategory>(initialModel?.category || "SPORTS");
  const [hsnCode, setHsnCode] = useState(initialModel?.hsnCode || "8711");
  const [description, setDescription] = useState(initialModel?.description || "");
  const [colors, setColors] = useState<PricingColorVariant[]>(
    initialModel?.colors?.length
      ? initialModel.colors
      : [{ colorId: "SMX", colorCode: "SMX", colorName: "METALLIC BLACK", hexCode: "#111827" }]
  );

  const [newColorCode, setNewColorCode] = useState("");
  const [newColorName, setNewColorName] = useState("");
  const [newColorHex, setNewColorHex] = useState("#2563EB");

  const [oemPurchaseCost, setOemPurchaseCost] = useState(initialModel?.oemPurchaseCost ?? 100000);
  const [exShowroomBase, setExShowroomBase] = useState(initialModel?.exShowroomBase ?? 112000);
  const [gstRate, setGstRate] = useState(initialModel?.gstRate ?? 18);
  const [rtoRoadTax, setRtoRoadTax] = useState(initialModel?.rtoRoadTax ?? 15000);
  const [insurance1Plus5, setInsurance1Plus5] = useState(initialModel?.insurance1Plus5 ?? 9000);
  const [mandatoryAccessories, setMandatoryAccessories] = useState(
    initialModel?.mandatoryAccessories ?? 4500
  );
  const [handlingAndMisc, setHandlingAndMisc] = useState(initialModel?.handlingAndMisc ?? 0);
  const [subDealerWholesaleRate, setSubDealerWholesaleRate] = useState(
    initialModel?.subDealerWholesaleRate ?? 128000
  );

  const calc = useMemo(
    () =>
      calculatePricingBreakdown({
        exShowroomBase,
        gstRate,
        rtoRoadTax,
        insurance1Plus5,
        mandatoryAccessories,
        handlingAndMisc,
        subDealerWholesaleRate,
      }),
    [
      exShowroomBase,
      gstRate,
      rtoRoadTax,
      insurance1Plus5,
      mandatoryAccessories,
      handlingAndMisc,
      subDealerWholesaleRate,
    ]
  );

  const handleAddColor = () => {
    const code = newColorCode.trim().toUpperCase();
    const name = newColorName.trim();
    if (!code || !name) return;
    if (colors.some((c) => c.colorCode === code)) return;
    setColors((prev) => [
      ...prev,
      { colorId: code, colorCode: code, colorName: name, hexCode: newColorHex },
    ]);
    setNewColorCode("");
    setNewColorName("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelCode.trim() || !modelName.trim()) return;
    const ok = await onSave(
      {
        modelId: initialModel?.modelId,
        modelCode,
        specCode,
        modelName,
        variantName,
        category,
        hsnCode,
        description,
        colors,
        oemPurchaseCost,
        exShowroomBase,
        gstRate,
        rtoRoadTax,
        insurance1Plus5,
        mandatoryAccessories,
        handlingAndMisc,
        subDealerWholesaleRate,
      },
      initialModel?.createdAt
    );
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      title={initialModel ? `Edit ${initialModel.modelName}` : "Add Yamaha Model & On-Road Pricing"}
      maxWidthClass="max-w-4xl"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">Model Code *</label>
            <input
              type="text"
              required
              value={modelCode}
              onChange={(e) => setModelCode(e.target.value.toUpperCase())}
              placeholder="e.g. BXUD00"
              className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">Spec Code *</label>
            <input
              type="text"
              required
              value={specCode}
              onChange={(e) => setSpecCode(e.target.value.toUpperCase())}
              placeholder="e.g. 010A"
              className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <CustomDropdown
            label="Category"
            value={category}
            onChange={(val) => setCategory(val as ModelCategory)}
            options={CATEGORIES}
          />
          <div>
            <label className="text-sm font-semibold text-slate-700 block mb-1">HSN Code</label>
            <input
              type="text"
              value={hsnCode}
              onChange={(e) => setHsnCode(e.target.value)}
              className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Model Name *</label>
            <input
              type="text"
              required
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              placeholder="e.g. YAMAHA MT-15"
              className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-sm font-semibold text-slate-700 block mb-1">Variant / Edition</label>
            <input
              type="text"
              value={variantName}
              onChange={(e) => setVariantName(e.target.value)}
              placeholder="e.g. V2 Deluxe Dual Channel ABS"
              className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
          <div className="text-sm font-semibold text-slate-800">Color Variants</div>
          <div className="flex flex-wrap gap-2">
            {colors.map((c, idx) => (
              <span
                key={`${c.colorId || c.colorCode}-${c.colorName}-${idx}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs"
              >
                <span
                  className="w-3 h-3 rounded-full border border-slate-300"
                  style={{ backgroundColor: c.hexCode }}
                />
                <span className="tabular-nums font-semibold">{c.colorCode}</span>
                <span className="text-slate-700">{c.colorName}</span>
                {colors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setColors((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-red-600 cursor-pointer ml-1"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={newColorCode}
              onChange={(e) => setNewColorCode(e.target.value.toUpperCase())}
              placeholder="Code (e.g. SMX)"
              className="app-form-control sm:col-span-3 h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <input
              type="text"
              value={newColorName}
              onChange={(e) => setNewColorName(e.target.value)}
              placeholder="Color Name (e.g. Metallic Black)"
              className="app-form-control sm:col-span-5 h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
            <input
              type="color"
              value={newColorHex}
              onChange={(e) => setNewColorHex(e.target.value)}
              className="app-form-control sm:col-span-2 h-10 w-full px-1 bg-white border border-slate-300 rounded-xl cursor-pointer"
            />
            <button
              type="button"
              onClick={handleAddColor}
              className={`app-form-control sm:col-span-2 h-10 text-sm font-medium rounded-xl flex items-center justify-center gap-1 ${BUTTON_VARIANTS.secondary}`}
            >
              <Plus className="w-3.5 h-3.5 text-blue-600" /> Add
            </button>
          </div>
        </div>

        <div className="bg-blue-50/40 border border-blue-200/70 rounded-2xl p-4 space-y-3">
          <div className="text-sm font-semibold text-blue-900">On-Road &amp; YBC Sub-Dealer Pricing (INR)</div>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[
              { label: "OEM Purchase Cost", val: oemPurchaseCost, set: setOemPurchaseCost },
              { label: "Ex-Showroom Base", val: exShowroomBase, set: setExShowroomBase },
              { label: "GST Rate (%)", val: gstRate, set: setGstRate },
              { label: "TN RTO Road Tax", val: rtoRoadTax, set: setRtoRoadTax },
              { label: "Insurance (1+5)", val: insurance1Plus5, set: setInsurance1Plus5 },
              { label: "Mandatory Accessories", val: mandatoryAccessories, set: setMandatoryAccessories },
              { label: "Handling / Misc", val: handlingAndMisc, set: setHandlingAndMisc },
              { label: "YBC Wholesale Rate", val: subDealerWholesaleRate, set: setSubDealerWholesaleRate },
            ].map((f) => (
              <div key={f.label}>
                <label className="text-xs font-semibold text-slate-700 block mb-1">{f.label}</label>
                <input
                  type="number"
                  step="0.01"
                  value={f.val}
                  onChange={(e) => f.set(Number(e.target.value))}
                  className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm tabular-nums font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 pt-2 border-t border-blue-200/70 text-xs">
            <div className="bg-white rounded-xl px-3 py-2 border border-blue-100">
              <div className="text-xs font-semibold text-slate-500">GST ({gstRate}%)</div>
              <div className="text-sm tabular-nums font-bold text-slate-900 mt-0.5">₹{formatInr(calc.gstAmount)}</div>
            </div>
            <div className="bg-white rounded-xl px-3 py-2 border border-blue-100">
              <div className="text-xs font-semibold text-slate-500">Ex-Showroom</div>
              <div className="text-sm tabular-nums font-bold text-blue-700 mt-0.5">₹{formatInr(calc.exShowroomPrice)}</div>
            </div>
            <div className="bg-white rounded-xl px-3 py-2 border border-emerald-200">
              <div className="text-xs font-semibold text-emerald-700">Total On-Road</div>
              <div className="text-sm tabular-nums font-bold text-emerald-700 mt-0.5">₹{formatInr(calc.totalOnRoadPrice)}</div>
            </div>
            <div className="bg-white rounded-xl px-3 py-2 border border-blue-100">
              <div className="text-xs font-semibold text-slate-500">Sub-Dealer Margin</div>
              <div className="text-sm tabular-nums font-bold text-slate-900 mt-0.5">₹{formatInr(calc.subDealerMargin)}</div>
            </div>
          </div>
        </div>

        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional specification notes..."
          className="app-form-control w-full h-10 px-3 bg-white border border-slate-300 rounded-xl text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
        />

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`px-5 py-2 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
          >
            {isSaving ? "Saving to Firestore..." : initialModel ? "Update Model & Pricing" : "Save Model & Pricing"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

