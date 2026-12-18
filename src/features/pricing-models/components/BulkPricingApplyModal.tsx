"use client";

import React, { useMemo, useState } from "react";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
import { PricingModelRecord } from "../pricingModels.schema";
import { buildPricingModelRecord } from "../pricingModels.service";

export type BulkPricingMode = "ON_ROAD" | "YBC";

interface BulkPricingApplyModalProps {
  isOpen: boolean;
  mode: BulkPricingMode;
  selectedModels: PricingModelRecord[];
  isSaving: boolean;
  onClose: () => void;
  onApply: (updated: PricingModelRecord[]) => Promise<void>;
}

const preventWheel = (e: React.WheelEvent<HTMLInputElement>) => {
  e.currentTarget.blur();
};

export const BulkPricingApplyModal: React.FC<BulkPricingApplyModalProps> = ({
  isOpen,
  mode,
  selectedModels,
  isSaving,
  onClose,
  onApply,
}) => {
  const sampleModel = selectedModels[0];
  const [applyMethod, setApplyMethod] = useState<"AUTO" | "MANUAL">("AUTO");

  // Pre-fill from 1st selected model's active values
  const [oemPurchaseCost, setOemPurchaseCost] = useState(
    sampleModel?.oemPurchaseCost ? String(sampleModel.oemPurchaseCost) : ""
  );
  const [exShowroomPrice, setExShowroomPrice] = useState(
    sampleModel?.exShowroomPrice ? String(sampleModel.exShowroomPrice) : ""
  );
  const [gstRate, setGstRate] = useState(
    sampleModel?.gstRate ? String(sampleModel.gstRate) : "18"
  );
  const [rtoRoadTax, setRtoRoadTax] = useState(
    sampleModel?.rtoRoadTax ? String(sampleModel.rtoRoadTax) : ""
  );
  const [insurance1Plus5, setInsurance1Plus5] = useState(
    sampleModel?.insurance1Plus5 ? String(sampleModel.insurance1Plus5) : ""
  );
  const [mandatoryAccessories, setMandatoryAccessories] = useState(
    sampleModel?.mandatoryAccessories ? String(sampleModel.mandatoryAccessories) : ""
  );
  const [optionalExtraFitting, setOptionalExtraFitting] = useState(
    sampleModel?.optionalExtraFitting ? String(sampleModel.optionalExtraFitting) : ""
  );
  const [optionalRsaAndPp, setOptionalRsaAndPp] = useState(
    sampleModel?.optionalRsaAndPp ? String(sampleModel.optionalRsaAndPp) : "1139"
  );
  const [handlingAndMisc, setHandlingAndMisc] = useState(
    sampleModel?.handlingAndMisc ? String(sampleModel.handlingAndMisc) : ""
  );

  // YBC fields
  const [ybcMarginPct, setYbcMarginPct] = useState("3.3");
  const [manualYbcLtrt, setManualYbcLtrt] = useState(
    sampleModel?.ybcLtrt !== undefined ? String(sampleModel.ybcLtrt) : ""
  );
  const [manualYbcRate, setManualYbcRate] = useState(
    sampleModel?.subDealerWholesaleRate ? String(sampleModel.subDealerWholesaleRate) : ""
  );

  const previewCount = selectedModels.length;

  const computeUpdatedModel = (m: PricingModelRecord): PricingModelRecord => {
    const oem =
      oemPurchaseCost.trim() !== "" ? roundInr(Number(oemPurchaseCost) || 0) : m.oemPurchaseCost;
    const exShowroom =
      exShowroomPrice.trim() !== "" ? roundInr(Number(exShowroomPrice) || 0) : m.exShowroomPrice;
    const gst = gstRate.trim() !== "" ? Number(gstRate) || 18 : m.gstRate || 18;
    const exShowroomBase = roundInr(exShowroom / (1 + gst / 100));
    const rto = rtoRoadTax.trim() !== "" ? roundInr(Number(rtoRoadTax) || 0) : m.rtoRoadTax;
    const ins =
      insurance1Plus5.trim() !== "" ? roundInr(Number(insurance1Plus5) || 0) : m.insurance1Plus5;
    const acc =
      mandatoryAccessories.trim() !== ""
        ? roundInr(Number(mandatoryAccessories) || 0)
        : m.mandatoryAccessories;
    const optFit =
      optionalExtraFitting.trim() !== ""
        ? roundInr(Number(optionalExtraFitting) || 0)
        : m.optionalExtraFitting ?? 0;
    const optRsa =
      optionalRsaAndPp.trim() !== ""
        ? roundInr(Number(optionalRsaAndPp) || 0)
        : m.optionalRsaAndPp ?? 0;
    const misc =
      handlingAndMisc.trim() !== "" ? roundInr(Number(handlingAndMisc) || 0) : m.handlingAndMisc;

    const autoYbcLtrt = Math.max(0, rto - 1600);
    const ybcLtrt =
      manualYbcLtrt.trim() !== ""
        ? roundInr(Number(manualYbcLtrt) || 0)
        : autoYbcLtrt;

    const marginRate = Math.max(0, Number(ybcMarginPct) || 0) / 100;
    const autoYbcMargin = roundInr(exShowroom * marginRate);
    const autoYbcRate = roundInr(Math.max(0, exShowroom + ybcLtrt - autoYbcMargin));

    const subDealerWholesaleRate =
      manualYbcRate.trim() !== ""
        ? roundInr(Number(manualYbcRate) || 0)
        : autoYbcRate;

    return buildPricingModelRecord(
      {
        modelId: m.modelId,
        modelCode: m.modelCode,
        specCode: m.specCode,
        modelName: m.modelName,
        variantName: m.variantName,
        category: m.category,
        hsnCode: m.hsnCode,
        cc: m.cc,
        colors: m.colors,
        oemPurchaseCost: oem,
        exShowroomBase,
        gstRate: gst,
        rtoRoadTax: rto,
        insurance1Plus5: ins,
        mandatoryAccessories: acc,
        handlingAndMisc: misc,
        optionalExtraFitting: optFit,
        optionalRsaAndPp: optRsa,
        effectiveFrom: m.effectiveFrom,
        ybcLtrt,
        subDealerWholesaleRate,
      },
      m.createdBy,
      m.createdAt
    );
  };

  const previewResult = useMemo(
    () => (sampleModel ? computeUpdatedModel(sampleModel) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      sampleModel,
      mode,
      applyMethod,
      oemPurchaseCost,
      exShowroomPrice,
      gstRate,
      rtoRoadTax,
      insurance1Plus5,
      mandatoryAccessories,
      optionalExtraFitting,
      optionalRsaAndPp,
      handlingAndMisc,
      ybcMarginPct,
      manualYbcLtrt,
      manualYbcRate,
    ]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = selectedModels.map(computeUpdatedModel);
    await onApply(updated);
    onClose();
  };

  const inputCls = "w-full h-9 px-3 rounded-xl border border-slate-300 text-sm";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === "ON_ROAD"
          ? `Apply On-Road Price (${previewCount} Selected)`
          : `Apply YBC Pricing (${previewCount} Selected)`
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setApplyMethod("AUTO")}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              applyMethod === "AUTO" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
            }`}
          >
            Auto Apply (Formula + Editable)
          </button>
          <button
            type="button"
            onClick={() => setApplyMethod("MANUAL")}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              applyMethod === "MANUAL" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600"
            }`}
          >
            Manual Apply (Direct Override)
          </button>
        </div>

        {mode === "ON_ROAD" ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">OEM Cost (₹)</label>
              <input type="number" onWheel={preventWheel} value={oemPurchaseCost} onChange={(e) => setOemPurchaseCost(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ex-Showroom (₹)</label>
              <input type="number" onWheel={preventWheel} value={exShowroomPrice} onChange={(e) => setExShowroomPrice(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GST (%)</label>
              <input type="number" onWheel={preventWheel} value={gstRate} onChange={(e) => setGstRate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">LT/RT + HSRP (₹)</label>
              <input type="number" onWheel={preventWheel} value={rtoRoadTax} onChange={(e) => setRtoRoadTax(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">5-Yr Insurance (₹)</label>
              <input type="number" onWheel={preventWheel} value={insurance1Plus5} onChange={(e) => setInsurance1Plus5(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mandatory Acc (₹)</label>
              <input type="number" onWheel={preventWheel} value={mandatoryAccessories} onChange={(e) => setMandatoryAccessories(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Opt. Extra Fitting (₹)</label>
              <input type="number" onWheel={preventWheel} value={optionalExtraFitting} onChange={(e) => setOptionalExtraFitting(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Opt. RSA &amp; PP (₹)</label>
              <input type="number" onWheel={preventWheel} value={optionalRsaAndPp} onChange={(e) => setOptionalRsaAndPp(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Handling &amp; Misc (₹)</label>
              <input type="number" onWheel={preventWheel} value={handlingAndMisc} onChange={(e) => setHandlingAndMisc(e.target.value)} placeholder="0" className={inputCls} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ex-Showroom (₹)</label>
              <input type="number" onWheel={preventWheel} value={exShowroomPrice} onChange={(e) => setExShowroomPrice(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Standard LT/RT + HSRP (₹)</label>
              <input type="number" onWheel={preventWheel} value={rtoRoadTax} onChange={(e) => setRtoRoadTax(e.target.value)} placeholder="0" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">YBC Margin (% of Ex-Showroom)</label>
              <input type="number" step="0.1" onWheel={preventWheel} value={ybcMarginPct} onChange={(e) => setYbcMarginPct(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                LTRT for YBC (₹) (Auto: LT/RT - 1600, Editable)
              </label>
              <input
                type="number"
                onWheel={preventWheel}
                value={manualYbcLtrt !== "" ? manualYbcLtrt : String(previewResult?.ybcLtrt ?? 0)}
                onChange={(e) => setManualYbcLtrt(e.target.value)}
                className={inputCls}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                YBC Wholesale Rate (₹) (Auto Calculated, Editable)
              </label>
              <input
                type="number"
                onWheel={preventWheel}
                value={manualYbcRate !== "" ? manualYbcRate : String(previewResult?.subDealerWholesaleRate ?? 0)}
                onChange={(e) => setManualYbcRate(e.target.value)}
                className={`${inputCls} font-semibold text-blue-700`}
              />
            </div>
          </div>
        )}

        {previewResult && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-1.5">
            <div className="text-xs font-bold text-emerald-900">
              Confirmation Preview (1st Model: {previewResult.modelName} — {previewResult.modelCode})
            </div>
            {mode === "ON_ROAD" ? (
              <div className="text-xs text-emerald-800 space-y-0.5">
                <div>Formula: <code>Ex-Showroom + LT/RT + Insurance + Acc = On-Road</code> (+ Opt. Fitting + RSA)</div>
                <div className="font-semibold">
                  ₹{formatInr(previewResult.exShowroomPrice)} + ₹{formatInr(previewResult.rtoRoadTax)} + ₹{formatInr(previewResult.insurance1Plus5)} + ₹{formatInr(previewResult.mandatoryAccessories)} = On-Road ₹{formatInr(previewResult.totalOnRoadPrice)} (TOTAL: ₹{formatInr(previewResult.grandTotalWithOptionals ?? previewResult.totalOnRoadPrice)})
                </div>
              </div>
            ) : (
              <div className="text-xs text-emerald-800 space-y-0.5">
                <div>Formula: <code>(Ex-Showroom + (LT/RT − 1,600)) − YBC Margin = YBC Wholesale</code></div>
                <div className="font-semibold">
                  LTRT for YBC: ₹{formatInr(previewResult.ybcLtrt ?? 0)} | YBC Rate: ₹{formatInr(previewResult.subDealerWholesaleRate)} (Margin: ₹{formatInr(previewResult.subDealerMargin)})
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${BUTTON_VARIANTS.primary}`}
          >
            {isSaving ? "Applying..." : `Confirm & Apply (${previewCount})`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
