"use client";

import React, { useMemo, useState } from "react";
import {
  Bike,
  Database,
  Edit3,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { formatInr } from "@/shared/utils/currency";
import { VehicleRecord } from "@/types/inventory";
import { ModelCategory, PricingModelRecord } from "../pricingModels.schema";
import { usePricingModels } from "../usePricingModels";
import { PricingModelEditorModal } from "./PricingModelEditorModal";

interface ModelMastersWorkspaceProps {
  vehicles: VehicleRecord[];
  initialModelId?: string | null;
  onClearInitialModel?: () => void;
}

const CATEGORIES: ("ALL" | ModelCategory)[] = [
  "ALL",
  "SCOOTER",
  "FZ SERIES",
  "SPORTS",
  "RACING",
];

function matchVehicleToModel(v: VehicleRecord, m: PricingModelRecord): boolean {
  const vCode = (v.modelCode || "").toUpperCase().trim();
  const mCode = m.modelCode.toUpperCase().trim();
  const vName = (v.modelName || "").toUpperCase();
  const mSpec = m.specCode.toUpperCase().trim();
  if (vCode && vCode === mCode) {
    if (!mSpec || mSpec === "STD") return true;
    return vName.includes(mSpec) || (v.modelId || "").toUpperCase().includes(mSpec);
  }
  return v.modelId === m.modelId;
}

export const ModelMastersWorkspace: React.FC<ModelMastersWorkspaceProps> = ({
  vehicles,
  initialModelId,
  onClearInitialModel,
}) => {
  const {
    models,
    databaseId,
    isLoading,
    isSaving,
    dbError,
    saveModel,
    seedCatalog,
  } = usePricingModels(true);

  const [searchTerm, setSearchTerm] = useState("");
  const [category, setCategory] = useState<"ALL" | ModelCategory>("ALL");
  const [selectedModelId, setSelectedModelId] = useState<string | null>(
    initialModelId || null
  );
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
        m.colors.some((c) => c.colorName.toLowerCase().includes(q))
      );
    });
  }, [models, category, searchTerm]);

  const activeDetail = useMemo(
    () =>
      models.find(
        (m) =>
          m.modelId === selectedModelId ||
          (selectedModelId &&
            m.modelCode.toUpperCase() === selectedModelId.toUpperCase())
      ) || null,
    [models, selectedModelId]
  );

  const activeDetailVehicles = useMemo(() => {
    if (!activeDetail) return [];
    return vehicles.filter((v) => matchVehicleToModel(v, activeDetail));
  }, [activeDetail, vehicles]);

  return (
    <div className="space-y-4">
      <div className="bg-white px-5 py-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              Yamaha Model &amp; Color Masters
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <Database className="w-3 h-3 text-emerald-600" />
              Live Firestore ({databaseId})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Master catalog of Yamaha Model Codes, Spec Codes, Colors, and live Stock Yard availability counts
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
              setEditingModel(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Model</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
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
            placeholder="Search model, code, color..."
            className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">
          Loading live Yamaha Model Masters from Firestore...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-xs text-slate-500">
          No models found in Firestore ({databaseId}). Click <strong>Seed Yamaha Defaults</strong> to load the standard catalog.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((m) => {
            const matched = vehicles.filter((v) => matchVehicleToModel(v, m));
            const available = matched.filter((v) => v.status === "AVAILABLE").length;
            const isSelected = selectedModelId === m.modelId;

            return (
              <div
                key={m.modelId}
                onClick={() => setSelectedModelId(isSelected ? null : m.modelId)}
                className={`bg-white p-4 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                  isSelected
                    ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 shadow-2xs"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-xl bg-blue-50 text-blue-700 shrink-0">
                      <Bike className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-sm font-black text-slate-900">{m.modelName}</div>
                      <div className="text-[11px] text-slate-500">{m.variantName}</div>
                      <div className="text-[10px] font-mono font-bold text-blue-700 mt-0.5">
                        {m.modelCode} / {m.specCode} &bull; HSN {m.hsnCode}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingModel(m);
                      setIsModalOpen(true);
                    }}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer"
                    title="Edit Model"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {m.colors.map((c) => (
                    <span
                      key={c.colorCode}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-[10px] font-semibold text-slate-700"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-slate-300"
                        style={{ backgroundColor: c.hexCode }}
                      />
                      <span>{c.colorName}</span>
                    </span>
                  ))}
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">On-Road</div>
                    <div className="font-mono font-black text-slate-900">
                      ₹{formatInr(m.totalOnRoadPrice)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        available > 0
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {available} Available in Stock
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeDetail && (
        <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                Live Stock Units — {activeDetail.modelName} ({activeDetail.modelCode}/{activeDetail.specCode})
              </h3>
              <p className="text-[11px] text-slate-500">
                Showing {activeDetailVehicles.length} live unit(s) matched from Firestore `vehicles`
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedModelId(null);
                onClearInitialModel?.();
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>

          {activeDetailVehicles.length === 0 ? (
            <div className="text-xs text-slate-500 py-4 text-center">
              No units of this variant currently in live branch stock.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="py-2 px-3">Chassis No</th>
                    <th className="py-2 px-3">Engine No</th>
                    <th className="py-2 px-3">Color</th>
                    <th className="py-2 px-3">Branch</th>
                    <th className="py-2 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {activeDetailVehicles.map((v) => (
                    <tr key={v.vehicleId}>
                      <td className="py-2 px-3 font-bold text-blue-900">{v.chassisNumber}</td>
                      <td className="py-2 px-3">{v.engineNumber}</td>
                      <td className="py-2 px-3 font-sans">{v.colorName}</td>
                      <td className="py-2 px-3 font-sans">{v.branchName || v.branchId}</td>
                      <td className="py-2 px-3 font-sans font-bold text-emerald-700">{v.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <PricingModelEditorModal
          key={editingModel?.modelId || "new-catalog-model"}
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
