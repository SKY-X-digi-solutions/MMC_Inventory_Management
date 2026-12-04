export interface BranchConfigItem {
  branchId: string;
  branchCode: string;
  branchName: string;
  mmcDealerId: string;
  syncToMmc: boolean;
  isHeadquarters: boolean;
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
    city: "Tirupattur",
    address: "Gandhi Road, Near Bus Stand, Tirupattur",
    phone: "+91 94432 12345",
  },
];

export function getBranchById(branchId?: string): BranchConfigItem {
  return (
    DEALERSHIP_BRANCHES.find((b) => b.branchId === branchId) ||
    DEALERSHIP_BRANCHES[0]
  );
}

