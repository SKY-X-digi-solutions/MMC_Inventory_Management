export const COLLECTIONS = {
  BRANCHES: "branches",
  SUB_DEALERS: "subDealers",
  PRICING_MODELS: "pricingModels",
  PURCHASE_VOUCHERS: "purchaseVouchers",
  VEHICLES: "vehicles",
  VEHICLE_IDENTIFIERS: "vehicleIdentifiers",
  TRANSFERS: "transfers",
  VEHICLE_RETURNS: "vehicleReturns",
  YBC_LEDGER: "ybcLedger",
  SUPPLIER_LEDGER: "supplierLedger",
  STOCK_MOVEMENTS: "stockMovements",
  USERS: "users",
  AUDIT_LOGS: "auditLogs",
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

