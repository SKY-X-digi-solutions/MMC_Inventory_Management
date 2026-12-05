"use client";

import React, { useMemo, useState } from "react";
import {
  Database,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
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
    <div className="space-y-4">
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Pricing &amp; On-Road Master
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Ex-Showroom, GST, TN RTO Road Tax, 1+5 Insurance, Accessories, On-Road &amp; YBC Sub-Dealer Wholesale Rates
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void seedCatalog()}
            disabled={isSaving}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Seed Yamaha Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportPricingCatalogExcel(filtered);
              toast.success("Downloaded Pricing & On-Road Excel (.xlsx)");
            }}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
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
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-600" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Model Pricing</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">Active Priced Models</div>
          <div className="text-2xl font-black text-slate-900 mt-1">{models.length}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">Average On-Road (TN)</div>
          <div className="text-2xl font-black text-blue-700 font-mono mt-1">
            ₹{formatInr(avgOnRoad)}
          </div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <div className="text-[10px] font-bold uppercase text-slate-500">YBC Wholesale Linked</div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {models.filter((m) => m.subDealerWholesaleRate > 0).length} / {models.length}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  category === cat
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search model, code, spec..."
              className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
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
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Loading live Firestore pricing catalog...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No pricing models found in Firestore ({databaseId}). Click{" "}
                    <strong>Seed Yamaha Defaults</strong> or <strong>Add Model Pricing</strong>.
                  </td>
                </tr>
              ) : (
                filtered.map((m) => (
                  <tr key={m.modelId} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{m.modelName}</div>
                      <div className="text-[11px] text-slate-500">{m.variantName}</div>
                      <div className="text-[10px] font-mono text-blue-700 font-bold mt-0.5">
                        {m.modelCode} / {m.specCode} &bull; {m.category}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-700">
                      ₹{formatInr(m.oemPurchaseCost)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      <div className="font-bold text-slate-900">₹{formatInr(m.exShowroomPrice)}</div>
                      <div className="text-[10px] text-slate-400">incl. {m.gstRate}% GST</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[11px] text-slate-600">
                      <div>RTO ₹{formatInr(m.rtoRoadTax)}</div>
                      <div>
                        Ins ₹{formatInr(m.insurance1Plus5)} | Acc ₹{formatInr(m.mandatoryAccessories)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-emerald-700">
                      ₹{formatInr(m.totalOnRoadPrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono">
                      <div className="font-bold text-blue-800">₹{formatInr(m.subDealerWholesaleRate)}</div>
                      <div className="text-[10px] text-slate-500">
                        Margin ₹{formatInr(m.subDealerMargin)}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 cursor-pointer"
                          title="Edit Model & Pricing"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void archiveModel(m)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 cursor-pointer"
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
  );
};

