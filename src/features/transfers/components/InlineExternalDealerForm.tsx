"use client";

import React from "react";
import { Plus } from "lucide-react";
import {
  SubDealerRecord,
  SubDealerType,
  safeSubDealerId,
} from "@/features/ybc-registry";
import { BUTTON_VARIANTS } from "@/shared/ui/buttonStyles";
import { Modal } from "@/shared/ui/Modal";

export const OTHER_DEALER_OPTION = "__OTHER_DEALER__";

export interface InlineDealerDraft {
  dealerName: string;
  dealerCode: string;
  dealerCodeTouched: boolean;
  dealerType: SubDealerType;
  city: string;
  rtoZone: string;
  contactPerson: string;
  mobile: string;
}

export type InlineDealerFieldKey =
  | "dealerName"
  | "dealerCode"
  | "city"
  | "mobile";

export type InlineDealerFieldErrors = Partial<Record<InlineDealerFieldKey, string>>;

export function suggestDealerCode(
  name: string,
  dealerType: SubDealerType,
  existing: SubDealerRecord[]
): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length === 0) return "";

  const baseCore =
    words.length === 1
      ? words[0].slice(0, 8)
      : words
          .slice(0, 4)
          .map((w) => w[0])
          .join("");
  const prefix = dealerType === "OTHER_DEALER" ? "EXT-" : "";
  const candidateBase = `${prefix}${baseCore}`.slice(0, 14);

  const takenCodes = new Set(existing.map((d) => d.dealerCode.toUpperCase().trim()));
  const takenIds = new Set(existing.map((d) => d.subDealerId));

  let candidate = candidateBase;
  let seq = 2;
  while (
    candidate &&
    (takenCodes.has(candidate) || takenIds.has(safeSubDealerId(`SD-${candidate}`)))
  ) {
    candidate = `${candidateBase}-${seq}`;
    seq += 1;
  }
  return candidate;
}

export function createEmptyDealerDraft(
  defaultType: SubDealerType,
  prefillName: string = "",
  existing: SubDealerRecord[] = []
): InlineDealerDraft {
  const cleanName = prefillName.trim();
  return {
    dealerName: cleanName,
    dealerCode: cleanName ? suggestDealerCode(cleanName, defaultType, existing) : "",
    dealerCodeTouched: false,
    dealerType: defaultType,
    city: "",
    rtoZone: "",
    contactPerson: "",
    mobile: "",
  };
}

export function validateInlineDealerDraft(
  draft: InlineDealerDraft,
  existing: SubDealerRecord[]
): InlineDealerFieldErrors {
  const errors: InlineDealerFieldErrors = {};
  const name = draft.dealerName.trim();
  const code = draft.dealerCode.toUpperCase().trim();
  const city = draft.city.trim();
  const mobile = draft.mobile.trim();

  if (name.length < 2) {
    errors.dealerName = "Enter dealer or agency name (min 2 characters).";
  }

  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code)) {
    errors.dealerCode = "Use 2-20 characters (letters, digits, - or _).";
  } else {
    const duplicate = existing.some(
      (d) =>
        d.dealerCode.toUpperCase().trim() === code ||
        d.subDealerId === safeSubDealerId(`SD-${code}`)
    );
    if (duplicate) {
      errors.dealerCode = `Dealer code "${code}" already exists.`;
    }
  }

  if (city.length < 2) {
    errors.city = "Enter city or town name.";
  }

  if (!mobile) {
    errors.mobile = "Mobile number is required.";
  } else {
    const digits = mobile.replace(/\D/g, "");
    if (!/^[+\d\s-]+$/.test(mobile) || digits.length < 10 || digits.length > 13) {
      errors.mobile = "Enter a valid 10-digit phone number.";
    }
  }

  return errors;
}

interface InlineExternalDealerFormProps {
  isOpen: boolean;
  draft: InlineDealerDraft;
  errors: InlineDealerFieldErrors;
  existingDealers: SubDealerRecord[];
  isSaving: boolean;
  onChange: (next: InlineDealerDraft) => void;
  onClearError: (field: InlineDealerFieldKey) => void;
  onSave: () => void;
  onCancel: () => void;
}

const INPUT_BASE =
  "w-full h-11 px-3 bg-white border rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all";

const fieldClass = (hasError: boolean) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-rose-400 focus:ring-rose-500/20 focus:border-rose-500"
      : "border-slate-300 hover:border-slate-400 focus:ring-blue-500/20 focus:border-blue-500"
  }`;

export const InlineExternalDealerForm: React.FC<InlineExternalDealerFormProps> = ({
  isOpen,
  draft,
  errors,
  existingDealers,
  isSaving,
  onChange,
  onClearError,
  onSave,
  onCancel,
}) => {
  const handleNameChange = (dealerName: string) => {
    onClearError("dealerName");
    if (!draft.dealerCodeTouched) {
      onClearError("dealerCode");
    }
    onChange({
      ...draft,
      dealerName,
      dealerCode: draft.dealerCodeTouched
        ? draft.dealerCode
        : suggestDealerCode(dealerName, draft.dealerType, existingDealers),
    });
  };

  const handleCodeChange = (raw: string) => {
    onClearError("dealerCode");
    onChange({
      ...draft,
      dealerCode: raw.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
      dealerCodeTouched: true,
    });
  };

  const handleTypeChange = (dealerType: SubDealerType) => {
    onClearError("dealerCode");
    onChange({
      ...draft,
      dealerType,
      dealerCode: draft.dealerCodeTouched
        ? draft.dealerCode
        : suggestDealerCode(draft.dealerName, dealerType, existingDealers),
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      onSave();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      title={
        draft.dealerType === "OTHER_DEALER"
          ? "Add New External Dealer"
          : "Add New YBC Sub-Dealer"
      }
      maxWidthClass="max-w-2xl"
      onClose={onCancel}
    >
      <div onKeyDown={handleKeyDown} className="space-y-3 sm:space-y-4">
        <div className="flex flex-col gap-2 pb-3 border-b border-slate-100 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-semibold text-slate-600">Dealer Category</span>
          <div className="grid grid-cols-2 gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-[11px] font-bold sm:inline-grid sm:w-auto">
            <button
              type="button"
              onClick={() => handleTypeChange("OTHER_DEALER")}
              className={`px-3 py-1 rounded-md cursor-pointer transition-all ${
                draft.dealerType === "OTHER_DEALER"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white/70"
              }`}
            >
              External Dealer
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("YBC_SUB_DEALER")}
              className={`px-3 py-1 rounded-md cursor-pointer transition-all ${
                draft.dealerType === "YBC_SUB_DEALER"
                  ? "bg-blue-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white/70"
              }`}
            >
              YBC Sub-Dealer
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Dealer / Agency Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              autoFocus
              value={draft.dealerName}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Sri Vinayaga Motors - Vellore"
              className={fieldClass(Boolean(errors.dealerName))}
            />
            {errors.dealerName && (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{errors.dealerName}</p>
            )}
          </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Dealer Code <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={draft.dealerCode}
            onChange={(e) => handleCodeChange(e.target.value)}
            placeholder="e.g. EXT-SVM"
            className={`${fieldClass(Boolean(errors.dealerCode))} font-mono font-bold uppercase`}
          />
          {errors.dealerCode && (
            <p className="mt-1 text-[11px] font-medium text-rose-600">{errors.dealerCode}</p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            City / Town <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={draft.city}
            onChange={(e) => {
              onClearError("city");
              onChange({ ...draft, city: e.target.value });
            }}
            placeholder="e.g. Vellore"
            className={fieldClass(Boolean(errors.city))}
          />
          {errors.city && (
            <p className="mt-1 text-[11px] font-medium text-rose-600">{errors.city}</p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            RTO Zone
          </label>
          <input
            type="text"
            value={draft.rtoZone}
            onChange={(e) => onChange({ ...draft, rtoZone: e.target.value })}
            placeholder="e.g. Vellore RTO (optional)"
            className={fieldClass(false)}
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Contact Person
          </label>
          <input
            type="text"
            value={draft.contactPerson}
            onChange={(e) => onChange({ ...draft, contactPerson: e.target.value })}
            placeholder="e.g. R. Karthik"
            className={fieldClass(false)}
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Mobile Number <span className="text-rose-500">*</span>
          </label>
          <input
            type="tel"
            required
            value={draft.mobile}
            onChange={(e) => {
              onClearError("mobile");
              onChange({ ...draft, mobile: e.target.value });
            }}
            placeholder="+91 98765 43210"
            className={`${fieldClass(Boolean(errors.mobile))} font-mono`}
          />
          {errors.mobile && (
            <p className="mt-1 text-[11px] font-medium text-rose-600">{errors.mobile}</p>
          )}
        </div>
      </div>

        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:flex sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className={`h-11 px-3.5 text-xs font-semibold rounded-xl cursor-pointer ${BUTTON_VARIANTS.secondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className={`inline-flex h-11 items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 sm:px-4 ${BUTTON_VARIANTS.primary}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isSaving ? "Saving Dealer..." : "Save & Select Dealer"}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
