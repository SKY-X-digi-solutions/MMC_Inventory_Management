"use client";

import React, { useMemo, useState } from "react";
import { roundInr } from "@/shared/utils/currency";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";
import { PricingModelRecord } from "../pricingModels.schema";
import { buildPricingModelRecord } from "../pricingModels.service";

interface BulkPricingApplyModalProps {
  isOpen: boolean;
  selectedModels: PricingModelRecord[];
  isSaving: boolean;
  onClose: () => void;
  onApply: (updated: PricingModelRecord[]) => Promise<void>;
}

export const BulkPricingApplyModal: React.FC<BulkPricingApplyModalProps> = ({
  isOpen,
  selectedModels,
  isSaving,
  onClose,
  onApply,
}) => {
  const [exShowroomPrice, setExShowroomPrice] = useState("");
  const [rtoRoadTax, setRtoRoadTax] = useState("");
  const [insurance1Plus5, setInsurance1Plus5] = useState("");
  const [optionalExtraFitting, setOptionalExtraFitting] = useState("");
  const [optionalRsaAndPp, setOptionalRsaAndPp] = useState("1139");
  const [ybcMarginPct, setYbcMarginPct] = useState("3.3");

  const previewCount = selectedModels.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = selectedModels.map((m) => {
      const exShowroom =
        exShowroomPrice.trim() !== "" ? roundInr(Number(exShowroomPrice) || 0) : m.exShowroomPrice;
      const gstRate = m.gstRate || 18;
      const exShowroomBase = roundInr(exShowroom / (1 + gstRate / 100));
      const rto = rtoRoadTax.trim() !== "" ? roundInr(Number(rtoRoadTax) || 0) : m.rtoRoadTax;
      const ins =
        insurance1Plus5.trim() !== "" ? roundInr(Number(insurance1Plus5) || 0) : m.insurance1Plus5;
      const optFit =
        optionalExtraFitting.trim() !== ""
          ? roundInr(Number(optionalExtraFitting) || 0)
          : m.optionalExtraFitting ?? 0;
      const optRsa =
        optionalRsaAndPp.trim() !== ""
          ? roundInr(Number(optionalRsaAndPp) || 0)
          : m.optionalRsaAndPp ?? 0;

      // YBC Sub-Dealer Formula: (Ex-Showroom + (LT/RT - 1600)) - Margin
      const ybcLtrt = Math.max(0, rto - 1600);
      const marginRate = Math.max(0, Number(ybcMarginPct) || 0) / 100;
      const ybcMargin = roundInr(exShowroom * marginRate);
      const subDealerWholesaleRate = roundInr(Math.max(0, exShowroom + ybcLtrt - ybcMargin));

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
          oemPurchaseCost: m.oemPurchaseCost,
          exShowroomBase,
          gstRate,
          rtoRoadTax: rto,
          insurance1Plus5: ins,
          mandatoryAccessories: m.mandatoryAccessories,
          handlingAndMisc: m.handlingAndMisc,
          optionalExtraFitting: optFit,
          optionalRsaAndPp: optRsa,
          effectiveFrom: m.effectiveFrom,
          ybcLtrt,
          subDealerWholesaleRate,
        },
        m.createdBy,
        m.createdAt
      );
    });

    await onApply(updated);
    onClose();
  };

  const labelPreview = useMemo(
    () => selectedModels.slice(0, 3).map((m) => m.modelName).join(", "),
    [selectedModels]
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Apply Common Pricing (${previewCount} Selected)`}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
          Applying to: <span className="font-semibold text-slate-800">{labelPreview}</span>
          {previewCount > 3 ? ` +${previewCount - 3} more` : ""}. Leave a field blank to keep each
          model&apos;s existing value.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ex-Showroom (₹)
            </label>
            <input
              type="number"
              value={exShowroomPrice}
              onChange={(e) => setExShowroomPrice(e.target.value)}
              placeholder="Keep existing"
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              LT/RT + HSRP (₹)
            </label>
            <input
              type="number"
              value={rtoRoadTax}
              onChange={(e) => setRtoRoadTax(e.target.value)}
              placeholder="Keep existing"
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              5-Yr Insurance (₹)
            </label>
            <input
              type="number"
              value={insurance1Plus5}
              onChange={(e) => setInsurance1Plus5(e.target.value)}
              placeholder="Keep existing"
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional Extra Fitting (₹)
            </label>
            <input
              type="number"
              value={optionalExtraFitting}
              onChange={(e) => setOptionalExtraFitting(e.target.value)}
              placeholder="Keep existing"
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional RSA &amp; PP (₹)
            </label>
            <input
              type="number"
              value={optionalRsaAndPp}
              onChange={(e) => setOptionalRsaAndPp(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              YBC Margin (% of Ex-Showroom)
            </label>
            <input
              type="number"
              step="0.1"
              value={ybcMarginPct}
              onChange={(e) => setYbcMarginPct(e.target.value)}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${BUTTON_VARIANTS.primary}`}
          >
            {isSaving ? "Applying..." : `Apply & Mark Transferable (${previewCount})`}
          </button>
        </div>
      </form>
    </Modal>
  );
};
