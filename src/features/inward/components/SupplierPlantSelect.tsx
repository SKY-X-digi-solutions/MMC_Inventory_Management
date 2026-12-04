"use client";

import React from "react";
import { APP_CONFIG, MAIN_OEM_NAME, SUPPLIER_PLANTS } from "@/core/config";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

interface SupplierPlantSelectProps {
  value: string;
  onChange: (plantId: string) => void;
  autoDetected?: boolean;
  required?: boolean;
  error?: string;
}

/**
 * Modular Dispatch Point selector (placeholder: "India Yamaha Motors"; locations in dropdown).
 * Driven by APP_CONFIG.features.enableSupplierPlantSelector so it can be removed cleanly in 1 line.
 */
export const SupplierPlantSelect: React.FC<SupplierPlantSelectProps> = ({
  value,
  onChange,
  autoDetected = false,
  required = false,
  error,
}) => {
  if (!APP_CONFIG.features.enableSupplierPlantSelector) {
    return null;
  }

  return (
    <div className="relative">
      <CustomDropdown
        label="Dispatch Point"
        required={required}
        value={value}
        searchable={false}
        error={error}
        onChange={onChange}
        options={SUPPLIER_PLANTS.map((p) => ({
          value: p.id,
          label: p.label,
          subLabel: p.taxMode === "IGST" ? "IGST 18%" : "CGST + SGST",
        }))}
        placeholder={MAIN_OEM_NAME}
      />
      {autoDetected && (
        <span className="inline-block mt-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
          Auto-detected from invoice sheet
        </span>
      )}
    </div>
  );
};

