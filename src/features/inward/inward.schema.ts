export interface RawHeaderAliases {
  serialNo: string[];
  invoiceNo: string[];
  invoiceDate: string[];
  partyCode: string[];
  partyName: string[];
  modelCode: string[];
  modelName: string[];
  specCode: string[];
  colorCode: string[];
  colorName: string[];
  chassisNo: string[];
  engineNo: string[];
  grossAmount: string[];
  gstAmount: string[];
  cessAmount: string[];
  netAmount: string[];
  keyNo: string[];
  batteryNo: string[];
}

export const YAMAHA_INVOICE_HEADER_ALIASES: RawHeaderAliases = {
  serialNo: ["sno", "srno", "serialno", "slno"],
  invoiceNo: ["invoiceno", "invoicenumber", "invno", "billno"],
  invoiceDate: ["invoicedate", "invdate", "billdate"],
  partyCode: ["partycode", "vendorcode", "suppliercode"],
  partyName: ["partyname", "suppliername", "vendorname", "partydescription"],
  modelCode: ["modelcode", "itemcode"],
  modelName: ["modelname", "vehiclename", "model"],
  specCode: ["speccode", "variantcode", "spec", "variant"],
  colorCode: ["colorcode", "colourcode"],
  colorName: ["colorname", "colourname", "color", "colour", "shade"],
  chassisNo: ["chassisno", "chassisnumber", "vin", "frameno", "chassis"],
  engineNo: ["engineno", "enginenumber", "motorno", "engine"],
  grossAmount: ["grossamount", "basicprice", "taxablevalue", "purchaserate", "baseprice"],
  gstAmount: ["gstamount", "taxamount", "igstamount", "gst"],
  cessAmount: ["cessamount", "cess"],
  netAmount: ["netamount", "totalamount", "invoicevalue", "grandtotal", "netprice", "amount"],
  keyNo: ["keyno", "keynumber"],
  batteryNo: ["batteryno", "batterynumber"],
};

export interface ParsedInwardRow {
  rowNumber: number;
  invoiceNo: string;
  invoiceDate: string;
  partyCode: string;
  partyName: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorCode: string;
  colorName: string;
  chassisNumber: string;
  engineNumber: string;
  grossAmount: number;
  gstAmount: number;
  cessAmount: number;
  netAmount: number;
  keyNumber?: string;
  batteryNumber?: string;
  isValid: boolean;
  isDuplicate: boolean;
  reason?: string;
}

export interface InwardGroupSummary {
  groupKey: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorCode: string;
  colorName: string;
  qty: number;
  grossTotal: number;
  gstTotal: number;
  cessTotal: number;
  netTotal: number;
}

export interface InwardStagingSession {
  importId: string;
  fileName: string;
  sheetName: string;
  detectedInvoiceNo: string;
  detectedInvoiceDate: string;
  detectedPartyCode: string;
  detectedPartyName: string;
  detectedPlantId: string;
  distinctInvoices: string[];
  totalRows: number;
  validRows: number;
  duplicateRows: number;
  invalidRows: number;
  validGrossTotal: number;
  validGstTotal: number;
  validCessTotal: number;
  validNetTotal: number;
  groups: InwardGroupSummary[];
  rows: ParsedInwardRow[];
}

export interface SingleInwardInput {
  branchId: string;
  plantId: string;
  purchaseSource?: "OEM" | "YBC_BUYBACK";
  sourceSubDealerId?: string;
  supplierInvoiceNo: string;
  invoiceDate: string;
  invoiceDocumentUrl?: string;
  modelCode: string;
  specCode: string;
  modelName: string;
  colorCode: string;
  colorName: string;
  chassisNumber: string;
  engineNumber: string;
  keyNumber?: string;
  batteryNumber?: string;
  grossAmount: number;
  gstPercent: number;
  cessAmount: number;
}

