/** Shared button variant styling tokens for consistent dashboard primary & secondary actions. */
export const BUTTON_VARIANTS = {
  primary:
    "box-border bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white border border-blue-600 shadow-xs transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "box-border bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200 hover:border-slate-300 shadow-2xs transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "box-border bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white border border-emerald-600 shadow-xs transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed",
} as const;

/** Shared header control strip & action button tokens matching the Inventory Reports button style. */
export const HEADER_ACTION_GROUP =
  "curved-bar no-scrollbar w-full sm:w-auto max-w-full shrink-0 [&>button]:whitespace-nowrap";

export const HEADER_ACTION_BUTTONS = {
  primary:
    "box-border curved-bar-item curved-bar-active inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed",
  secondary:
    "box-border curved-bar-item inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed",
  success:
    "box-border curved-bar-item curved-bar-active curved-bar-active-emerald inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow] duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed",
} as const;

/** Shared segmented tab strip tokens matching the Inventory Reports navigation button style. */
export const HEADER_TAB_GROUP = HEADER_ACTION_GROUP;

export const HEADER_TAB_BUTTON = {
  base: "box-border curved-bar-item inline-flex items-center justify-center gap-1.5 sm:gap-2 font-semibold whitespace-nowrap cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1",
  active: "curved-bar-active",
  inactive: "",
} as const;

/** Shared compact navigation & filter button tokens (36px height on desktop/iPad, 3-column grid on mobile). */
export const FILTER_TAB_GROUP =
  "grid grid-cols-3 gap-1.5 w-full sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:w-auto sm:max-w-full sm:shrink-0";

export const FILTER_TAB_BUTTON = {
  base: "box-border inline-flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 sm:gap-1.5 w-full sm:w-auto h-full sm:h-9 min-h-[38px] sm:min-h-[36px] px-1.5 py-1.5 sm:px-3 sm:py-0 rounded-[9px] text-[11px] leading-[1.2] sm:text-[13px] sm:leading-none font-semibold text-center whitespace-normal sm:whitespace-nowrap min-w-0 sm:shrink-0 border cursor-pointer transition-[background-color,border-color,color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1",
  active: "bg-blue-600 text-white border-blue-600 shadow-xs hover:bg-blue-700 hover:border-blue-700",
  inactive: "bg-white text-slate-600 border-slate-200 shadow-2xs hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300",
} as const;

/** Shared responsive search bar tokens: fills all remaining space on desktop/iPad, full-width on mobile. */
export const SEARCH_BAR_WRAPPER = "relative w-full min-w-0 sm:flex-1";

export const SEARCH_BAR_INPUT =
  "box-border w-full h-10 pl-9 pr-3 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-normal text-slate-800 placeholder:text-slate-400 shadow-2xs transition-[background-color,border-color,color,box-shadow] duration-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";

export const SEARCH_BAR_INPUT_CLEARABLE =
  "box-border w-full h-10 pl-9 pr-8 bg-white border border-slate-300 hover:border-slate-400 rounded-xl text-sm font-normal text-slate-800 placeholder:text-slate-400 shadow-2xs transition-[background-color,border-color,color,box-shadow] duration-200 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
