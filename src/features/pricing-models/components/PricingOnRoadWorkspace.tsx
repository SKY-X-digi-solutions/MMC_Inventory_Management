"use client";

import React, { useMemo, useState } from "react";
import {
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import {
  HEADER_ACTION_BUTTONS,
  HEADER_ACTION_GROUP,
} from "@/shared/ui/buttonStyles";
import { formatInr } from "@/shared/utils/currency";
import { ModelCategory, PricingModelRecord } from "../pricingModels.schema";
import {
  exportPricingCatalogExcel,
  exportPricingCatalogPdf,
} from "../pricingModels.service";
import { usePricingModels } from "../usePricingModels";
import { PricingModelEditorModal } from "./PricingModelEditorModal";

const CATEGORY_TABS: ("ALL" | ModelCategory)[] = [
  "ALL",
  "SCOOTER",
  "FZ SERIES",
  "SPORTS",
  "RACING",
];

export const PricingOnRoadWorkspace: React.FC = () => {
  const {
    models,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    saveModel,
    archiveModel,
    seedCatalog,
  } = usePricingModels(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<"ALL" | ModelCategory>("ALL");
  const [editingModel, setEditingModel] = useState<PricingModelRecord | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return models.filter((m) => {
      if (category !== "ALL" && m.category !== category) return false;
      if (!q) return true;
      return (
        m.modelName.toLowerCase().includes(q) ||
        m.modelCode.toLowerCase().includes(q) ||
        m.specCode.toLowerCase().includes(q) ||
        m.variantName.toLowerCase().includes(q)
      );
    });
  }, [models, category, searchTerm]);

  const avgOnRoad = useMemo(() => {
    if (!models.length) return 0;
    return Math.round(models.reduce((s, m) => s + m.totalOnRoadPrice, 0) / models.length);
  }, [models]);

  const openCreate = () => {
    setEditingModel(null);
    setIsModalOpen(true);
  };

  const openEdit = (m: PricingModelRecord) => {
    setEditingModel(m);
    setIsModalOpen(true);
  };

  return (
    <div className="relative space-y-4" aria-busy={isLoading}>
      <div
        className={
          isLoading
            ? "workspace-loading-content space-y-4 pointer-events-none select-none"
            : "space-y-4"
        }
      >
      <div className="dashboard-page-header bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0 w-full xl:w-auto">
          <h1 className="text-[15px] sm:text-xl lg:text-2xl font-bold leading-snug text-slate-900 tracking-tight truncate">
            Pricing &amp; On-Road Master
          </h1>
        </div>

        <div data-dashboard-actions className={HEADER_ACTION_GROUP}>
          <button
            type="button"
            onClick={() => void seedCatalog()}
            disabled={isSaving}
            aria-label="Seed Yamaha Defaults"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Seed</span>
            <span className="hidden sm:inline">Seed Yamaha Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportPricingCatalogExcel(filtered);
              toast.success("Downloaded Pricing & On-Road Excel (.xlsx)");
            }}
            disabled={filtered.length === 0}
            aria-label="Export Excel"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              void exportPricingCatalogPdf(filtered).then(() =>
                toast.success("Downloaded Pricing & On-Road PDF")
              )
            }
            disabled={filtered.length === 0}
            aria-label="Export PDF"
            className={HEADER_ACTION_BUTTONS.secondary}
          >
            <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            aria-label="Add Model Pricing"
            className={HEADER_ACTION_BUTTONS.primary}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Add Pricing</span>
            <span className="hidden sm:inline">Add Model Pricing</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Active Priced Models</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tabular-nums">{models.length}</div>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">Average On-Road (TN)</div>
          <div className="text-xl sm:text-2xl font-bold text-blue-700 tabular-nums mt-1">
            ₹{formatInr(avgOnRoad)}
          </div>
        </div>
        <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200 shadow-2xs">
          <div className="text-xs font-semibold text-slate-500">YBC Wholesale Linked</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums mt-1">
            {models.filter((m) => m.subDealerWholesaleRate > 0).length} / {models.length}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex flex-nowrap w-full sm:w-auto gap-0.5 sm:gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 [&>button]:flex-1 sm:[&>button]:flex-initial [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:min-w-0">
            {CATEGORY_TABS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[10px] min-[375px]:text-[11px] sm:text-xs font-semibold cursor-pointer transition-colors ${
                  category === cat
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search model, code, spec..."
              className="w-full h-10 pl-9 pr-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Model / Code / Spec</th>
                <th className="py-3 px-3 text-right">OEM Cost</th>
                <th className="py-3 px-3 text-right">Ex-Showroom</th>
                <th className="py-3 px-3 text-right">RTO + Ins + Acc</th>
                <th className="py-3 px-3 text-right">Total On-Road</th>
                <th className="py-3 px-3 text-right">YBC Wholesale</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No pricing models found in Firestore ({databaseId}). Click{" "}
                    <strong>Seed Yamaha Defaults</strong> or <strong>Add Model Pricing</strong>.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.modelId} className="hover:bg-blue-50/35 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{m.modelName}</div>
                      <div className="text-xs text-slate-500">{m.variantName}</div>
                      <div className="text-xs text-blue-700 font-medium mt-0.5">
                        {m.modelCode} / {m.specCode} &bull; {m.category}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-slate-700">
                      ₹{formatInr(m.oemPurchaseCost)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="font-semibold text-slate-900">₹{formatInr(m.exShowroomPrice)}</div>
                      <div className="text-xs text-slate-400">incl. {m.gstRate}% GST</div>
                    </td>
                    <td className="py-3.5 px-3 text-right text-xs text-slate-600">
                      <div>RTO ₹{formatInr(m.rtoRoadTax)}</div>
                      <div>
                        Ins ₹{formatInr(m.insurance1Plus5)} | Acc ₹{formatInr(m.mandatoryAccessories)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right font-bold text-emerald-700">
                      ₹{formatInr(m.totalOnRoadPrice)}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <div className="font-semibold text-blue-700">₹{formatInr(m.subDealerWholesaleRate)}</div>
                      <div className="text-xs text-slate-500">
                        Margin ₹{formatInr(m.subDealerMargin)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer transition-colors"
                          title="Edit Model & Pricing"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveModel(m)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
                          title="Archive Model"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <PricingModelEditorModal
          key={editingModel?.modelId || "new-model"}
          isOpen={isModalOpen}
          initialModel={editingModel}
          isSaving={isSaving}
          onClose={() => setIsModalOpen(false)}
          onSave={saveModel}
        />
      )}
      </div>

      {isLoading && (
        <div aria-hidden="true" className="absolute inset-0 z-[100] bg-white/35">
          <CircleSegmentLoader fillContainer label="Loading..." />
        </div>
      )}
    </div>
  );
};

