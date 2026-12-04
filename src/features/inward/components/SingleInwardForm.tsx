"use client";

import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import { CustomDropdown } from "@/components/ui/CustomDropdown";
import { APP_CONFIG, DEALERSHIP_BRANCHES } from "@/core/config";
import { InventoryService } from "@/services/inventory.service";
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
  const [existingSets, setExistingSets] = useState<{
    chassis: Set<string>;
    engine: Set<string>;
  }>(() => ({ chassis: new Set(), engine: new Set() }));

  const refreshExistingSets = () => {
    const vehicles = InventoryService.getVehicles();
    setExistingSets({
      chassis: new Set(
        vehicles.map((v) => v.chassisNumber?.toUpperCase().trim()).filter(Boolean)
      ),
      engine: new Set(
        vehicles.map((v) => v.engineNumber?.toUpperCase().trim()).filter(Boolean)
      ),
    });
  };

  useEffect(() => {
    refreshExistingSets();
  }, []);

  const markTouched = (field: SingleInwardFieldKey) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const allErrors = useMemo(
    () =>
      validateSingleInwardFields({
        branchId,
        plantId,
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 bg-slate-50 p-3.5 sm:p-4 rounded-2xl border border-slate-200">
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
          options={DEALERSHIP_BRANCHES.map((b) => ({
            value: b.branchId,
            label: `${b.branchName} (${b.branchCode})`,
          }))}
        />
        <SupplierPlantSelect
          value={plantId}
          required={APP_CONFIG.features.enableSupplierPlantSelector}
          error={visibleErrors.plantId}
          onChange={(val) => {
            markTouched("plantId");
            onPlantChange(val);
          }}
        />
        <div>
          <label className={INWARD_LABEL_BASE}>
            Yamaha Invoice No <span className="text-blue-600">*</span>
          </label>
          <input
            type="text"
            required
            maxLength={30}
            placeholder="e.g. E373147269"
            value={supplierInvoiceNo}
            onChange={(e) => setSupplierInvoiceNo(sanitizeDocCode(e.target.value))}
            onBlur={() => markTouched("supplierInvoiceNo")}
            className={`${inwardInputClass(visibleErrors.supplierInvoiceNo)} font-mono font-bold`}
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
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-slate-700">
              Chassis No. (VIN) <span className="text-blue-600">*</span>
            </label>
            <span className="text-[10px] font-mono text-slate-400">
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
            className={`${inwardInputClass(visibleErrors.chassisNumber)} font-mono font-bold text-blue-900`}
          />
          {renderFieldError("chassisNumber")}
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-slate-700">
              Engine No. <span className="text-blue-600">*</span>
            </label>
            <span className="text-[10px] font-mono text-slate-400">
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
            className={`${inwardInputClass(visibleErrors.engineNumber)} font-mono font-bold`}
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
            className={`${inwardInputClass(visibleErrors.keyNumber)} font-mono`}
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
            className={`${inwardInputClass(visibleErrors.batteryNumber)} font-mono`}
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

      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="text-sm text-slate-700">
          Net Purchase Cost:{" "}
          <strong className="text-blue-700 tabular-nums text-base font-semibold">
            ₹{formatInr(netAmount)}
          </strong>
        </div>
        <button
          type="submit"
          disabled={isProcessing || isSavingCustomModel}
          className="w-full sm:w-auto justify-center px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-medium rounded-xl cursor-pointer transition-colors shadow-2xs"
        >
          {isProcessing ? "Saving..." : "Save Single Vehicle & Generate Voucher"}
        </button>
      </div>
    </form>
  );
};
