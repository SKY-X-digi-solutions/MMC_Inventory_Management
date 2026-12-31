"use client";

import React, { useEffect, useMemo, useState } from "react";
import { APP_CONFIG, MAIN_OEM_NAME, SUPPLIER_PLANTS } from "@/core/config";
import { COLLECTIONS } from "@/core/db/collections";
import { FirestoreHelper } from "@/core/db/firestore.helper";
import { CustomDropdown } from "@/components/ui/CustomDropdown";

interface SupplierPlantSelectProps {
  value: string;
  onChange: (plantId: string) => void;
  autoDetected?: boolean;
  required?: boolean;
  error?: string;
}

/**
 * Searchable Dispatch Point / Purchasing Source selector:
 * India Yamaha Motors (Surajpur, Chennai), Tiruvannamalai HQ, all 22 branches/sub-dealers,
 * plus any newly added live sub-dealers from `(default)/subDealers`.
 */
export const SupplierPlantSelect: React.FC<SupplierPlantSelectProps> = ({
  value,
  onChange,
  autoDetected = false,
  required = false,
  error,
}) => {
  const [extraDealers, setExtraDealers] = useState<
    { value: string; label: string; subLabel?: string }[]
  >([]);

  useEffect(() => {
    const knownNames = new Set(
      SUPPLIER_PLANTS.map((p) => p.label.toLowerCase().trim())
    );
    const knownCodes = new Set(
      SUPPLIER_PLANTS.map((p) => (p.defaultPartyCode || "").toLowerCase().trim()).filter(Boolean)
    );

    const unsub = FirestoreHelper.subscribe<{
      subDealerId: string;
      dealerCode?: string;
      dealerName?: string;
    }>(
      COLLECTIONS.SUB_DEALERS,
      undefined,
      (rows) => {
        const additions = rows
          .filter((d) => {
            const nameL = (d.dealerName || "").toLowerCase().trim();
            const codeL = (d.dealerCode || "").toLowerCase().trim();
            if (!nameL) return false;
            return !knownNames.has(nameL) && (!codeL || !knownCodes.has(codeL));
          })
          .sort((a, b) => (a.dealerName || "").localeCompare(b.dealerName || ""))
          .map((d) => ({
            value: d.subDealerId,
            label: d.dealerName || d.subDealerId,
            subLabel: `${d.dealerCode || "Sub-Dealer"} • CGST + SGST`,
          }));
        setExtraDealers(additions);
      },
      () => {
        // Keep static 22-dealer list on transient read error
      }
    );
    return () => unsub();
  }, []);

  const options = useMemo(
    () => [
      ...SUPPLIER_PLANTS.map((p) => ({
        value: p.id,
        label: p.label,
        subLabel:
          p.sourceGroup === "OEM"
            ? p.taxMode === "IGST"
              ? "OEM • IGST 18%"
              : "OEM • CGST + SGST"
            : p.sourceGroup === "BRANCH"
            ? `Branch (${p.defaultPartyCode}) • CGST + SGST`
            : `Sub-Dealer (${p.defaultPartyCode}) • CGST + SGST`,
      })),
      ...extraDealers,
    ],
    [extraDealers]
  );

  if (!APP_CONFIG.features.enableSupplierPlantSelector) {
    return null;
  }

  return (
    <div className="relative">
      <CustomDropdown
        label="Dispatch Point / Purchase Source"
        required={required}
        value={value}
        searchable
        searchPlaceholder="Search OEM, branch, or 22 sub-dealers..."
        error={error}
        onChange={onChange}
        options={options}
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
