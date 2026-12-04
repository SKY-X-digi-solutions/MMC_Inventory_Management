/** Shared button variant styling tokens for consistent dashboard primary & secondary actions. */
export const BUTTON_VARIANTS = {
  primary:
    "bg-blue-600 hover:bg-blue-700 text-white border border-transparent shadow-xs shadow-blue-600/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400 shadow-2xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "bg-emerald-600 hover:bg-emerald-700 text-white border border-transparent shadow-xs shadow-emerald-600/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
} as const;
