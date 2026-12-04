export const APP_CONFIG = {
  appName: "Maruthi Motors Yamaha — Inventory Hub",
  dealershipName: "Maruthi Motors (Yamaha Main Dealer)",
  sessionIdleTimeoutMs: 60 * 60 * 1000, // 1 hour idle limit
  sessionWarningBeforeMs: 2 * 60 * 1000, // Show countdown at 58 mins
  features: {
    // Toggle off in 1 line if manual supplier plant selection is not needed later
    enableSupplierPlantSelector: true,
    enableYardLocations: false, // Confirmed by client: track stock at Branch level only
  },
} as const;

