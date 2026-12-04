export type DealershipRole = "admin" | "accounts" | "staff";

export interface RoleDefinition {
  id: DealershipRole;
  label: string;
  canAccessAllBranches: boolean;
  canDelete: boolean;
}

export const ROLES_CONFIG: Record<DealershipRole, RoleDefinition> = {
  admin: {
    id: "admin",
    label: "Inventory Administrator",
    canAccessAllBranches: true,
    canDelete: false,
  },
  accounts: {
    id: "accounts",
    label: "Accounts Officer",
    canAccessAllBranches: true,
    canDelete: false,
  },
  staff: {
    id: "staff",
    label: "Branch Supervisor",
    canAccessAllBranches: false,
    canDelete: false,
  },
};

export function resolveRoleFromLabel(roleLabel?: string): DealershipRole {
  const lower = (roleLabel || "").toLowerCase();
  if (lower.includes("admin")) return "admin";
  if (lower.includes("account")) return "accounts";
  return "staff";
}

