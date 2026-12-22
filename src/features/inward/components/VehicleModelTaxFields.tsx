"use client";

import React, { useState } from "react";
import { Plus, X, Bike, ChevronDown } from "lucide-react";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { VehicleModel } from "@/types/inventory";
import { DEFAULT_VEHICLE_MODELS } from "@/services/modelCatalog.service";
import { inwardInputClass } from "../inward.styles";
import type { SingleInwardFieldErrors, SingleInwardFieldKey } from "../inward.validation";
import { CustomModelDraft, OTHER_MODEL_OPTION } from "../useVehicleModelSelection";

interface VehicleModelTaxFieldsProps {
  models?: VehicleModel[];
  selectedModelId: string;
  onModelChange: (
    modelId: string,
    defaultColorId: string,
    defaultGross: number,
    typedQuery?: string
  ) => void;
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
  customDraft?: CustomModelDraft;
  onCustomDraftChange?: (draft: CustomModelDraft) => void;
  onSaveCustomModel?: () => void;
  onCancelCustomModel?: () => void;
  isSavingCustomModel?: boolean;
  errors?: SingleInwardFieldErrors;
  onBlurField?: (field: SingleInwardFieldKey) => void;
  isMobileOpen?: boolean;
  onToggleMobile?: () => void;
}

const VEHICLE_CATEGORIES = [
  "SCOOTER",
  "FZ SERIES",
  "SPORTS - 155 CC",
  "RACING - 150CC",
  "SPORTS - SCOOTER",
  "MOTORCYCLE",
  "ELECTRIC",
];

export const VehicleModelTaxFields: React.FC<VehicleModelTaxFieldsProps> = ({
  models = DEFAULT_VEHICLE_MODELS,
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
  customDraft,
  onCustomDraftChange,
  onSaveCustomModel,
  onCancelCustomModel,
  isSavingCustomModel = false,
  errors,
  onBlurField,
  isMobileOpen = true,
  onToggleMobile,
}) => {
  const [internalMobileOpen, setInternalMobileOpen] = useState(isMobileOpen);
  const isControlled = typeof onToggleMobile === "function";
  const effectiveMobileOpen = isControlled ? isMobileOpen : internalMobileOpen;
  const handleToggleMobile = isControlled
    ? onToggleMobile
    : () => setInternalMobileOpen((prev) => !prev);

  const isOther = selectedModelId === OTHER_MODEL_OPTION;
  const activeModel =
    (!isOther && models.find((m) => m.modelId === selectedModelId)) ||
    models[0] ||
    DEFAULT_VEHICLE_MODELS[0];

  const modelOptions = [
    ...models.map((m) => ({
      value: m.modelId,
      label: m.modelName,
      subLabel: m.modelCode,
    })),
    {
      value: OTHER_MODEL_OPTION,
      label: "+ Other (Add New Model)",
      subLabel: "Custom",
    },
  ];

  const colorOptions = isOther
    ? [{ value: "STD", label: customDraft?.colorName.trim() || "Standard" }]
    : activeModel.colors.map((c) => ({ value: c.colorId, label: c.colorName }));

  return (
    <div className="space-y-3 bg-slate-50/50 p-3.5 sm:p-4 rounded-xl border border-slate-200/80">
      <button
        type="button"
        onClick={handleToggleMobile}
        aria-expanded={effectiveMobileOpen}
        className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 cursor-pointer sm:pointer-events-none sm:cursor-default"
      >
        <span>Model, Color &amp; Tax Breakdown</span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 sm:hidden transition-transform duration-200 shrink-0 ${
            effectiveMobileOpen ? "rotate-180 text-blue-600" : ""
          }`}
        />
      </button>
      <div className={`space-y-3 ${effectiveMobileOpen ? "block" : "hidden sm:block"}`}>
      <div className="ipad-vehicle-model-tax-grid grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 items-start">
        <div className="sm:col-span-2">
          <CustomDropdown
            label="Yamaha Model"
            value={selectedModelId}
            searchPlaceholder="Filter model name or code..."
            fitMenuContentOnDesktop
            pinnedValues={[OTHER_MODEL_OPTION]}
            error={errors?.selectedModelId}
            onChange={(val, typedQuery) => {
              if (val === OTHER_MODEL_OPTION) {
                onModelChange(OTHER_MODEL_OPTION, "STD", grossAmount, typedQuery);
                return;
              }
              const found = models.find((m) => m.modelId === val);
              onModelChange(val, found?.colors[0]?.colorId || "", found?.purchaseRate || 0);
            }}
            options={modelOptions}
          />
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1">Spec Code</label>
          <input
            type="text"
            maxLength={12}
            placeholder="STD"
            value={specCode}
            onChange={(e) =>
              onSpecCodeChange(
                e.target.value.toUpperCase().replace(/[^A-Z0-9/_-]/g, "")
              )
            }
            onBlur={() => onBlurField?.("specCode")}
            className={`${inwardInputClass(errors?.specCode)} tabular-nums`}
          />
          {errors?.specCode && (
            <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
              {errors.specCode}
            </p>
          )}
        </div>

        <CustomDropdown
          label="Color"
          value={isOther ? "STD" : colorId}
          searchPlaceholder="Filter color..."
          error={errors?.colorId}
          onChange={onColorChange}
          options={colorOptions}
        />

        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1">Gross Price (₹)</label>
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={grossAmount}
            onChange={(e) => onGrossChange(Math.max(0, Number(e.target.value) || 0))}
            onBlur={() => onBlurField?.("grossAmount")}
            className={`${inwardInputClass(errors?.grossAmount)} tabular-nums`}
          />
          {errors?.grossAmount && (
            <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
              {errors.grossAmount}
            </p>
          )}
        </div>

        <div>
          <label className="text-sm font-semibold text-slate-700 block mb-1">GST % / CESS</label>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              step="0.5"
              title="GST Percentage (0-100)"
              value={gstPercent}
              onChange={(e) =>
                onGstPercentChange(
                  Math.min(100, Math.max(0, Number(e.target.value) || 0))
                )
              }
              onBlur={() => onBlurField?.("gstPercent")}
              className={`${inwardInputClass(errors?.gstPercent)} px-2 tabular-nums`}
            />
            <input
              type="number"
              min={0}
              step="0.01"
              title="CESS Amount (₹)"
              value={cessAmount}
              onChange={(e) => onCessChange(Math.max(0, Number(e.target.value) || 0))}
              onBlur={() => onBlurField?.("cessAmount")}
              className={`${inwardInputClass(errors?.cessAmount)} px-2 tabular-nums`}
            />
          </div>
          {(errors?.gstPercent || errors?.cessAmount) && (
            <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
              {errors?.gstPercent || errors?.cessAmount}
            </p>
          )}
        </div>
      </div>

      {isOther && customDraft && onCustomDraftChange && (
        <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Bike className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Add New Yamaha Model (will appear in dropdown for future entries)</span>
            </div>
            {onCancelCustomModel && (
              <button
                type="button"
                onClick={onCancelCustomModel}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                title="Cancel custom model"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                New Model Name <span className="text-blue-600">*</span>
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Yamaha FZ-X Hybrid"
                value={customDraft.modelName}
                onChange={(e) =>
                  onCustomDraftChange({ ...customDraft, modelName: e.target.value })
                }
                onBlur={() => onBlurField?.("customModelName")}
                className={inwardInputClass(errors?.customModelName)}
              />
              {errors?.customModelName && (
                <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
                  {errors.customModelName}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                Model Code
              </label>
              <input
                type="text"
                placeholder="e.g. B891 (auto if empty)"
                maxLength={20}
                value={customDraft.modelCode}
                onChange={(e) =>
                  onCustomDraftChange({
                    ...customDraft,
                    modelCode: e.target.value
                      .toUpperCase()
                      .replace(/[^A-Z0-9/_-]/g, ""),
                  })
                }
                onBlur={() => onBlurField?.("customModelCode")}
                className={`${inwardInputClass(errors?.customModelCode)} tabular-nums`}
              />
              {errors?.customModelCode && (
                <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
                  {errors.customModelCode}
                </p>
              )}
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-700 block mb-1">
                Color Name
              </label>
              <input
                type="text"
                placeholder="e.g. Matte Titan"
                value={customDraft.colorName}
                onChange={(e) =>
                  onCustomDraftChange({ ...customDraft, colorName: e.target.value })
                }
                onBlur={() => onBlurField?.("customColorName")}
                className={inwardInputClass(errors?.customColorName)}
              />
              {errors?.customColorName && (
                <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
                  {errors.customColorName}
                </p>
              )}
            </div>

            <div>
              <CustomDropdown
                label="Category"
                value={customDraft.vehicleType}
                searchPlaceholder="Filter category..."
                onChange={(val) =>
                  onCustomDraftChange({ ...customDraft, vehicleType: val })
                }
                options={VEHICLE_CATEGORIES}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {onCancelCustomModel && (
              <button
                type="button"
                onClick={onCancelCustomModel}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl cursor-pointer transition-colors"
              >
                Cancel
              </button>
            )}
            {onSaveCustomModel && (
              <button
                type="button"
                onClick={onSaveCustomModel}
                disabled={isSavingCustomModel}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-400 text-white text-xs sm:text-sm font-medium rounded-xl shadow-xs cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isSavingCustomModel ? "Saving..." : "Add & Select Model"}</span>
              </button>
            )}
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
