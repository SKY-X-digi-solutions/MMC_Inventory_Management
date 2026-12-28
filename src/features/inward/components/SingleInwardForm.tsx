"use client";

import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ChevronDown } from "lucide-react";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { APP_CONFIG, getInwardReceivingBranches } from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { InwardRepo } from "../inward.repo";
import { formatInr, roundInr } from "@/shared/utils/currency";
import { SingleInwardInput } from "../inward.schema";
import { INWARD_LABEL_BASE, inwardInputClass } from "../inward.styles";
import {
  SingleInwardFieldErrors,
  SingleInwardFieldKey,
  validateSingleInwardFields,
} from "../inward.validation";
import { useVehicleModelSelection } from "../useVehicleModelSelection";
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

const sanitizeAlphaNum = (val: string) =>
  val.toUpperCase().replace(/[^A-Z0-9]/g, "");

const sanitizeDocCode = (val: string) =>
  val.toUpperCase().replace(/[^A-Z0-9/_-]/g, "");

export const SingleInwardForm: React.FC<SingleInwardFormProps> = ({
  branchId,
  onBranchChange,
  plantId,
  onPlantChange,
  isProcessing,
  onSubmit,
}) => {
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState(
    `E${Date.now().toString().slice(-9)}`
  );
  const [purchaseSource, setPurchaseSource] = useState<"OEM" | "YBC_BUYBACK">("OEM");
  const [sourceSubDealerId, setSourceSubDealerId] = useState("");
  const [subDealerOptions, setSubDealerOptions] = useState<
    { value: string; label: string; subLabel?: string }[]
  >([]);
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const {
    models,
    selectedModelId,
    specCode,
    setSpecCode,
    colorId,
    setColorId,
    grossAmount,
    setGrossAmount,
    gstPercent,
    setGstPercent,
    cessAmount,
    setCessAmount,
    customDraft,
    setCustomDraft,
    isSavingCustomModel,
    handleModelChange,
    handleSaveCustomModel,
    handleCancelCustomModel,
    resolveModelForSubmit,
  } = useVehicleModelSelection();

  const [chassisNumber, setChassisNumber] = useState("");
  const [engineNumber, setEngineNumber] = useState("");
  const [keyNumber, setKeyNumber] = useState("");
  const [batteryNumber, setBatteryNumber] = useState("");
  const [invoiceDocumentUrl, setInvoiceDocumentUrl] = useState("");

  const [touched, setTouched] = useState<Partial<Record<SingleInwardFieldKey, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [openSections, setOpenSections] = useState({
    branch: true,
    model: false,
    vehicle: false,
  });

  const toggleSection = (key: "branch" | "model" | "vehicle") =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const [existingSets, setExistingSets] = useState<{
    chassis: Set<string>;
    engine: Set<string>;
  }>(() => ({ chassis: new Set(), engine: new Set() }));

  const refreshExistingSets = () => {
    void InwardRepo.getExistingIdentifiers().then(({ chassisSet, engineSet }) => {
      setExistingSets({ chassis: chassisSet, engine: engineSet });
    });
  };

  useEffect(() => {
    refreshExistingSets();
    const unsub = FirestoreHelper.subscribe<{
      subDealerId: string;
      dealerCode: string;
      dealerName: string;
    }>(
      COLLECTIONS.SUB_DEALERS,
      undefined,
      (rows) => {
        setSubDealerOptions(
          [...rows]
            .sort((a, b) => (a.dealerName || "").localeCompare(b.dealerName || ""))
            .map((d) => ({
              value: d.subDealerId,
              label: d.dealerName,
              subLabel: d.dealerCode,
            }))
        );
      },
      () => {
        // Ignore transient read error for optional buy-back selector
      }
    );
    return () => unsub();
  }, []);

  const markTouched = (field: SingleInwardFieldKey) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const allErrors = useMemo(
    () =>
      validateSingleInwardFields({
        branchId,
        plantId,
        purchaseSource,
        sourceSubDealerId,
        supplierInvoiceNo,
        invoiceDate,
        selectedModelId,
        specCode,
        colorId,
        grossAmount,
        gstPercent,
        cessAmount,
        customDraft,
        chassisNumber,
        engineNumber,
        keyNumber,
        batteryNumber,
        invoiceDocumentUrl,
        existingChassisSet: existingSets.chassis,
        existingEngineSet: existingSets.engine,
      }),
    [
      branchId,
      plantId,
      purchaseSource,
      sourceSubDealerId,
      supplierInvoiceNo,
      invoiceDate,
      selectedModelId,
      specCode,
      colorId,
      grossAmount,
      gstPercent,
      cessAmount,
      customDraft,
      chassisNumber,
      engineNumber,
      keyNumber,
      batteryNumber,
      invoiceDocumentUrl,
      existingSets,
    ]
  );

  const visibleErrors = useMemo<SingleInwardFieldErrors>(() => {
    if (submitted) return allErrors;
    const filtered: SingleInwardFieldErrors = {};
    (Object.keys(allErrors) as SingleInwardFieldKey[]).forEach((key) => {
      const msg = allErrors[key];
      if (!msg) return;
      if (
        touched[key] ||
        msg.includes("already exists") ||
        msg.includes("cannot be same")
      ) {
        filtered[key] = msg;
      }
    });
    return filtered;
  }, [allErrors, submitted, touched]);

  const renderFieldError = (field: SingleInwardFieldKey) =>
    visibleErrors[field] ? (
      <p className="mt-1 text-[10.5px] font-semibold text-rose-600 leading-tight">
        {visibleErrors[field]}
      </p>
    ) : null;

  const netAmount = roundInr(
    grossAmount + (grossAmount * gstPercent) / 100 + cessAmount
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (Object.keys(allErrors).length > 0) {
      setSubmitted(true);
      setOpenSections((prev) => ({
        branch:
          prev.branch ||
          Boolean(
            allErrors.branchId ||
              allErrors.plantId ||
              allErrors.sourceSubDealerId ||
              allErrors.supplierInvoiceNo ||
              allErrors.invoiceDate
          ),
        model: prev.model || Boolean(allErrors.selectedModelId || allErrors.colorId),
        vehicle: prev.vehicle || Boolean(allErrors.chassisNumber || allErrors.engineNumber || allErrors.keyNumber || allErrors.batteryNumber || allErrors.invoiceDocumentUrl),
      }));
      const firstError = Object.values(allErrors)[0];
      if (firstError) toast.error(firstError);
      return;
    }

    const cleanInvoice = supplierInvoiceNo.trim();
    const cleanChassis = sanitizeAlphaNum(chassisNumber);
    const cleanEngine = sanitizeAlphaNum(engineNumber);

    const resolved = await resolveModelForSubmit();
    if (!resolved) return;

    const ok = await onSubmit({
      branchId,
      plantId,
      purchaseSource,
      sourceSubDealerId: purchaseSource === "YBC_BUYBACK" ? sourceSubDealerId : undefined,
      supplierInvoiceNo: cleanInvoice,
      invoiceDate,
      invoiceDocumentUrl: invoiceDocumentUrl.trim() || undefined,
      modelCode: resolved.model.modelCode,
      specCode: specCode.trim() || "STD",
      modelName: resolved.model.modelName,
      colorCode: resolved.color?.colorId || "STD",
      colorName: resolved.color?.colorName || "Standard",
      chassisNumber: cleanChassis,
      engineNumber: cleanEngine,
      keyNumber: keyNumber.trim(),
      batteryNumber: batteryNumber.trim(),
      grossAmount,
      gstPercent,
      cessAmount,
    });
    if (ok) {
      setChassisNumber("");
      setEngineNumber("");
      setKeyNumber("");
      setBatteryNumber("");
      setSubmitted(false);
      setTouched({});
      refreshExistingSets();
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-3 bg-slate-50/50 p-3.5 sm:p-4 rounded-xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => toggleSection("branch")}
          aria-expanded={openSections.branch}
          className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 cursor-pointer sm:pointer-events-none sm:cursor-default"
        >
          <span>Receiving Branch &amp; Invoice Details</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 sm:hidden transition-transform duration-200 shrink-0 ${
              openSections.branch ? "rotate-180 text-blue-600" : ""
            }`}
          />
        </button>
        <div className={openSections.branch ? "block space-y-3" : "hidden sm:block space-y-3"}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600">Purchase Source:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-white rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setPurchaseSource("OEM")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                purchaseSource === "OEM"
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              India Yamaha Motors (OEM Ledger)
            </button>
            <button
              type="button"
              onClick={() => setPurchaseSource("YBC_BUYBACK")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                purchaseSource === "YBC_BUYBACK"
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              YBC Sub-Dealer Buy-Back
            </button>
          </div>
          <span className="text-[11px] text-slate-500">
            {purchaseSource === "OEM"
              ? "Auto-posts per-chassis purchase entry to OEM Purchase Ledger."
              : "Auto-posts [PURCHASED VEHICLE] credit to that sub-dealer's YBC Ledger."}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
        <CustomDropdown
          label="Destination Branch"
          required
          value={branchId}
          searchable={false}
          error={visibleErrors.branchId}
          onChange={(val) => {
            markTouched("branchId");
            onBranchChange(val);
          }}
          options={getInwardReceivingBranches().map((b) => ({
            value: b.branchId,
            label: `${b.branchName} (${b.branchCode})`,
          }))}
        />
        {purchaseSource === "YBC_BUYBACK" ? (
          <CustomDropdown
            label="Source YBC Sub-Dealer"
            required
            value={sourceSubDealerId}
            error={visibleErrors.sourceSubDealerId}
            placeholder="Select sub-dealer..."
            searchPlaceholder="Search sub-dealer..."
            onChange={(val) => {
              markTouched("sourceSubDealerId");
              setSourceSubDealerId(val);
            }}
            options={subDealerOptions}
          />
        ) : (
          <SupplierPlantSelect
            value={plantId}
            required={APP_CONFIG.features.enableSupplierPlantSelector}
            error={visibleErrors.plantId}
            onChange={(val) => {
              markTouched("plantId");
              onPlantChange(val);
            }}
          />
        )}
        <div>
          <label className={INWARD_LABEL_BASE}>
            {purchaseSource === "YBC_BUYBACK" ? "Bill / Reference No" : "Yamaha Invoice No"}{" "}
            <span className="text-blue-600">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={30}
            placeholder="e.g. E373147269"
            value={supplierInvoiceNo}
            onChange={(e) => setSupplierInvoiceNo(sanitizeDocCode(e.target.value))}
            onBlur={() => markTouched("supplierInvoiceNo")}
            className={`${inwardInputClass(visibleErrors.supplierInvoiceNo)} tabular-nums`}
          />
          {renderFieldError("supplierInvoiceNo")}
        </div>
        <div>
          <CustomDatePicker
            id="single-invoice-date"
            label="Invoice Date"
            required
            value={invoiceDate}
            onChange={(val) => {
              markTouched("invoiceDate");
              setInvoiceDate(val);
            }}
          />
          {renderFieldError("invoiceDate")}
        </div>
        </div>
        </div>
      </div>

      <VehicleModelTaxFields
        models={models}
        selectedModelId={selectedModelId}
        onModelChange={(modelId, defColor, defGross, typedQuery) => {
          markTouched("selectedModelId");
          handleModelChange(modelId, defColor, defGross, typedQuery);
        }}
        specCode={specCode}
        onSpecCodeChange={setSpecCode}
        colorId={colorId}
        onColorChange={(val) => {
          markTouched("colorId");
          setColorId(val);
        }}
        grossAmount={grossAmount}
        onGrossChange={setGrossAmount}
        gstPercent={gstPercent}
        onGstPercentChange={setGstPercent}
        cessAmount={cessAmount}
        onCessChange={setCessAmount}
        customDraft={customDraft}
        onCustomDraftChange={setCustomDraft}
        onSaveCustomModel={handleSaveCustomModel}
        onCancelCustomModel={handleCancelCustomModel}
        isSavingCustomModel={isSavingCustomModel}
        errors={visibleErrors}
        onBlurField={markTouched}
        isMobileOpen={openSections.model}
        onToggleMobile={() => toggleSection("model")}
      />

      <div className="space-y-4 bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/80">
        <button
          type="button"
          onClick={() => toggleSection("vehicle")}
          aria-expanded={openSections.vehicle}
          className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 cursor-pointer sm:pointer-events-none sm:cursor-default"
        >
          <span>Vehicle Identification &amp; Document Reference</span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 sm:hidden transition-transform duration-200 shrink-0 ${
              openSections.vehicle ? "rotate-180 text-blue-600" : ""
            }`}
          />
        </button>
        <div className={`space-y-4 ${openSections.vehicle ? "block" : "hidden sm:block"}`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-semibold text-slate-700">
              Chassis No. (VIN) <span className="text-blue-600">*</span>
            </label>
            <span className="text-xs tabular-nums text-slate-400">
              {chassisNumber.length}/17
            </span>
          </div>
          <input
            type="text"
            required
            minLength={6}
            maxLength={17}
            placeholder="ME1RGA88BT0014964"
            value={chassisNumber}
            onChange={(e) => setChassisNumber(sanitizeAlphaNum(e.target.value))}
            onBlur={() => markTouched("chassisNumber")}
            className={`${inwardInputClass(visibleErrors.chassisNumber)} tabular-nums`}
          />
          {renderFieldError("chassisNumber")}
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-sm font-semibold text-slate-700">
              Engine No. <span className="text-blue-600">*</span>
            </label>
            <span className="text-xs tabular-nums text-slate-400">
              {engineNumber.length}/20
            </span>
          </div>
          <input
            type="text"
            required
            minLength={5}
            maxLength={20}
            placeholder="G3N4E1377390"
            value={engineNumber}
            onChange={(e) => setEngineNumber(sanitizeAlphaNum(e.target.value))}
            onBlur={() => markTouched("engineNumber")}
            className={`${inwardInputClass(visibleErrors.engineNumber)} tabular-nums`}
          />
          {renderFieldError("engineNumber")}
        </div>
        <div>
          <label className={INWARD_LABEL_BASE}>Key No.</label>
          <input
            type="text"
            maxLength={20}
            placeholder="e.g. KY-901"
            value={keyNumber}
            onChange={(e) => setKeyNumber(sanitizeDocCode(e.target.value))}
            onBlur={() => markTouched("keyNumber")}
            className={`${inwardInputClass(visibleErrors.keyNumber)} tabular-nums`}
          />
          {renderFieldError("keyNumber")}
        </div>
        <div>
          <label className={INWARD_LABEL_BASE}>Battery No.</label>
          <input
            type="text"
            maxLength={25}
            placeholder="e.g. BAT-EX-101"
            value={batteryNumber}
            onChange={(e) => setBatteryNumber(sanitizeDocCode(e.target.value))}
            onBlur={() => markTouched("batteryNumber")}
            className={`${inwardInputClass(visibleErrors.batteryNumber)} tabular-nums`}
          />
          {renderFieldError("batteryNumber")}
        </div>
      </div>

      <div>
        <label className={INWARD_LABEL_BASE}>
          Supplier Invoice File / Reference URL
        </label>
        <input
          type="text"
          value={invoiceDocumentUrl}
          onChange={(e) => setInvoiceDocumentUrl(e.target.value)}
          onBlur={() => markTouched("invoiceDocumentUrl")}
          placeholder="Supplier Invoice File / Reference URL (used by MMC Insurance PDF workflow)"
          className={inwardInputClass(visibleErrors.invoiceDocumentUrl)}
        />
        {renderFieldError("invoiceDocumentUrl")}
      </div>
      </div>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 bg-slate-50/70 rounded-xl border border-slate-200">
        <div>
          <span className="text-xs font-medium text-slate-500 block">Net Purchase Cost</span>
          <strong className="text-blue-700 text-lg font-bold">
            ₹{formatInr(netAmount)}
          </strong>
        </div>
        <button
          type="submit"
          disabled={isProcessing || isSavingCustomModel}
          className={`w-full sm:w-auto justify-center px-6 py-2.5 text-sm font-medium rounded-xl ${BUTTON_VARIANTS.primary}`}
        >
          {isProcessing ? "Saving..." : "Save Single Vehicle & Generate Voucher"}
        </button>
      </div>
    </form>
  );
};
