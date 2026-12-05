/** Shared button variant styling tokens for consistent dashboard primary & secondary actions. */
export const BUTTON_VARIANTS = {
  primary:
    "bg-blue-600 hover:bg-blue-700 text-white border border-transparent shadow-xs shadow-blue-600/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400 shadow-2xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "bg-emerald-600 hover:bg-emerald-700 text-white border border-transparent shadow-xs shadow-emerald-600/25 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
} as const;

/** Shared header control strip & action button tokens with curved outline bar and subtle bottom accent. */
export const HEADER_ACTION_GROUP =
  "curved-bar w-full sm:w-auto max-w-full shrink-0 [&>button]:whitespace-nowrap";

export const HEADER_ACTION_BUTTONS = {
  primary:
    "curved-bar-item curved-bar-active flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-[13px] font-semibold text-blue-700 hover:text-blue-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "curved-bar-item flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-[13px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "curved-bar-item curved-bar-active curved-bar-active-emerald flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-[13px] font-semibold text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed",
} as const;

/** Shared segmented tab strip tokens matching the curved header bar shape with active bottom accent. */
export const HEADER_TAB_GROUP = HEADER_ACTION_GROUP;

export const HEADER_TAB_BUTTON = {
  base: "curved-bar-item flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 sm:py-2.5 text-[11px] sm:text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600",
  active: "curved-bar-active text-blue-700",
  inactive: "text-slate-600 hover:text-slate-900 hover:bg-white/60",
} as const;
