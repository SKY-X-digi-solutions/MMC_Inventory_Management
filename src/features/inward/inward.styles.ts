/**
 * Shared light-theme input styling constants aligned with CustomDropdown and CustomDatePicker.
 */
export const INWARD_INPUT_BASE =
  "w-full h-10 px-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500";

export const INWARD_INPUT_ERROR =
  "w-full h-10 px-3 bg-rose-50/30 border border-rose-400 hover:border-rose-500 rounded-xl text-sm font-medium text-slate-800 placeholder:font-normal placeholder:text-slate-400 shadow-2xs transition-all focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500";

export const INWARD_LABEL_BASE =
  "text-sm font-semibold text-slate-700 block mb-1";

export function inwardInputClass(hasError?: string | boolean): string {
  return hasError ? INWARD_INPUT_ERROR : INWARD_INPUT_BASE;
}
