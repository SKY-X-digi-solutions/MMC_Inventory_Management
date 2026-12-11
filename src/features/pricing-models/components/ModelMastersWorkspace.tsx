"use client";

import React, { useMemo, useState } from "react";
import {
  Bike,
  Edit3,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";
import {
  HEADER_ACTION_BUTTONS,
  HEADER_ACTION_GROUP,
} from "@/shared/ui/buttonStyles";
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
            <span className="sm:hidden">Yamaha Model Masters</span>
            <span className="hidden sm:inline">Yamaha Model &amp; Color Masters</span>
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
            <span className="sm:hidden">Seed Defaults</span>
            <span className="hidden sm:inline">Seed Yamaha Defaults</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingModel(null);
              setIsModalOpen(true);
            }}
            aria-label="Add New Model"
            className={HEADER_ACTION_BUTTONS.primary}
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Add Model</span>
            <span className="hidden sm:inline">Add New Model</span>
          </button>
        </div>
      </div>

      {dbError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
          Firestore error: {dbError}
        </div>
      )}

      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex flex-nowrap w-full sm:w-auto gap-0.5 sm:gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 [&>button]:flex-1 sm:[&>button]:flex-initial [&>button]:justify-center [&>button]:whitespace-nowrap [&>button]:min-w-0">
          {CATEGORIES.map((cat) => (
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
            placeholder="Search model, code, color..."
            className="w-full h-10 pl-9 pr-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white p-10 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
          No models found in Firestore ({databaseId}). Click <strong>Seed Yamaha Defaults</strong> to load the standard catalog.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((m) => {
            const matched = vehicles.filter((v) => matchVehicleToModel(v, m));
            const available = matched.filter((v) => v.status === "AVAILABLE").length;
            const isSelected = selectedModelId === m.modelId;
            const formattedModelName =
              m.modelName === m.modelName.toLowerCase() || /^[a-z]/.test(m.modelName)
                ? m.modelName.toUpperCase()
                : m.modelName;

            return (
              <div
                key={m.modelId}
                onClick={() => setSelectedModelId(isSelected ? null : m.modelId)}
                className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between h-full ${
                  isSelected
                    ? "border-blue-500 ring-2 ring-blue-500/15 shadow-sm"
                    : "border-slate-200 hover:border-blue-300 shadow-xs hover:shadow-md"
                }`}
              >
                <div className="flex flex-col flex-1 gap-3.5">
                  <div className="flex items-start justify-between gap-2.5 min-h-[44px]">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 shrink-0">
                        <Bike className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div
                          title={formattedModelName}
                          className="text-base font-semibold text-slate-900 leading-snug truncate"
                        >
                          {formattedModelName}
                        </div>
                        <div
                          title={m.variantName || "Standard Edition"}
                          className="text-xs text-slate-500 truncate mt-0.5"
                        >
                          {m.variantName || "Standard Edition"}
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
                      className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-500 hover:text-blue-700 cursor-pointer transition-colors shrink-0"
                      title="Edit Model"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700">
                    <span className="font-semibold text-blue-700">{m.modelCode}</span>
                    <span className="text-slate-300">/</span>
                    <span>{m.specCode}</span>
                    <span className="text-slate-300">&bull;</span>
                    <span className="text-slate-500">HSN {m.hsnCode}</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 content-start flex-1">
                    {m.colors.map((c) => {
                      const colorLabel =
                        c.colorName === c.colorName.toUpperCase()
                          ? c.colorName
                              .toLowerCase()
                              .replace(/\b\w/g, (ch) => ch.toUpperCase())
                          : c.colorName;
                      return (
                        <span
                          key={c.colorCode}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-slate-300 shrink-0"
                            style={{ backgroundColor: c.hexCode }}
                          />
                          <span>{colorLabel}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3.5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-slate-500">On-Road Price</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      ₹{formatInr(m.totalOnRoadPrice)}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                      available > 0
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    {available} Available
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeDetail && (
        <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Live Stock Units — {activeDetail.modelName} ({activeDetail.modelCode}/{activeDetail.specCode})
              </h3>
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/70 tabular-nums">
                {activeDetailVehicles.length} Units
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedModelId(null);
                onClearInitialModel?.();
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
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
                <tbody className="divide-y divide-slate-100 tabular-nums text-[11px]">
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

      {isLoading && (
        <div aria-hidden="true" className="absolute inset-0 z-[100] bg-white/35">
          <CircleSegmentLoader fillContainer label="Loading..." />
        </div>
      )}
    </div>
  );
};
