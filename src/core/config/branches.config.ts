export interface BranchConfigItem {
  branchId: string;
  branchCode: string;
  branchName: string;
  mmcDealerId: string;
  syncToMmc: boolean;
  isHeadquarters: boolean;
  isRemoteDb?: boolean;
  city: string;
  address: string;
  phone: string;
}

export const DEALERSHIP_BRANCHES: BranchConfigItem[] = [
  {
    branchId: "BR001",
    branchCode: "TPT",
    branchName: "Tirupattur",
    mmcDealerId: "mmc-tirupattur",
    syncToMmc: true,
    isHeadquarters: true,
    isRemoteDb: false,
    city: "Tirupattur",
    address: "Gandhi Road, Near Bus Stand, Tirupattur",
    phone: "+91 94432 12345",
  },
  {
    branchId: "BR002",
    branchCode: "VNB",
    branchName: "Vaniyambadi",
    mmcDealerId: "mmc-vaniyambadi",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: false,
    city: "Vaniyambadi",
    address: "NH-48 Bypass Road, Vaniyambadi",
    phone: "+91 94432 54321",
  },
  {
    branchId: "BR003",
    branchCode: "NAT",
    branchName: "Natrampalli",
    mmcDealerId: "mmc-natrampalli",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: false,
    city: "Natrampalli",
    address: "Main Bazaar, Natrampalli",
    phone: "+91 94432 67890",
  },
  {
    branchId: "BR004",
    branchCode: "KND",
    branchName: "Kandhilli",
    mmcDealerId: "mmc-kandhilli",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: false,
    city: "Kandhilli",
    address: "Bypass Junction, Kandhilli",
    phone: "+91 94432 78901",
  },
  {
    branchId: "BR005",
    branchCode: "AMB",
    branchName: "Ambur",
    mmcDealerId: "mmc-ambur",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: false,
    city: "Ambur",
    address: "MC Road, Near Bus Stand, Ambur",
    phone: "+91 94432 89012",
  },
  {
    branchId: "BR006",
    branchCode: "OTH",
    branchName: "Other Branch",
    mmcDealerId: "mmc-other-branch",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: false,
    city: "Tirupattur Region",
    address: "Managed by Tirupattur HQ Team",
    phone: "+91 94432 12345",
  },
  {
    branchId: "BR-TVM",
    branchCode: "TVM",
    branchName: "Tiruvannamalai",
    mmcDealerId: "mmc-tiruvannamalai",
    syncToMmc: true,
    isHeadquarters: false,
    isRemoteDb: true,
    city: "Tiruvannamalai",
    address: "Tiruvannamalai Main Branch (Separate DB Sync Target)",
    phone: "+91 94432 99000",
  },
];

export function getBranchById(branchId?: string): BranchConfigItem {
  return (
    DEALERSHIP_BRANCHES.find((b) => b.branchId === branchId) ||
    DEALERSHIP_BRANCHES[0]
  );
}

/** Branches hosted in the Tirupattur database (excludes separate cloned Tiruvannamalai DB). */
export function getLocalDealershipBranches(): BranchConfigItem[] {
  return DEALERSHIP_BRANCHES.filter((b) => !b.isRemoteDb);
}

/** Main receiving hub used for Inward & Single Purchase Entry (Tirupattur HQ). */
export function getInwardReceivingBranches(): BranchConfigItem[] {
  const hq = DEALERSHIP_BRANCHES.filter((b) => b.isHeadquarters && !b.isRemoteDb);
  return hq.length > 0 ? hq : [DEALERSHIP_BRANCHES[0]];
}

/** External main branches connected via separate cloned DB sync (Tiruvannamalai). */
export function getRemoteDealershipBranches(): BranchConfigItem[] {
  return DEALERSHIP_BRANCHES.filter((b) => b.isRemoteDb);
}
