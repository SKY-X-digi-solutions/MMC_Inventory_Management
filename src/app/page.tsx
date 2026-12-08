"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  VehicleRecord,
  TransferRecord,
} from "@/types/inventory";
import { InventoryService } from "@/services/inventory.service";
import { ExportService } from "@/services/export.service";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { AuthService } from "@/services/auth.service";
import { HEADER_TAB_BUTTON, HEADER_TAB_GROUP } from "@/shared/ui/buttonStyles";
import dynamic from "next/dynamic";
import { CircleSegmentLoader } from "@/shared/ui/CircleSegmentLoader";

import { Sidebar, ActiveTab } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";

import { OneHourAutoLogout } from "@/core/auth/OneHourAutoLogout";
import { useBranchStock } from "@/features/branch-stock";
import { VehicleDetailDrawer } from "@/components/inventory/VehicleDetailDrawer";

import toast from "react-hot-toast";

const TabPageLoader = () => <CircleSegmentLoader delayMs={0} label="Loading..." />;

const StockYardView = dynamic(
  () => import("@/components/inventory/StockYardView").then((m) => m.StockYardView),
  { loading: TabPageLoader }
);
const InwardWorkspace = dynamic(
  () => import("@/features/inward").then((m) => m.InwardWorkspace),
  { loading: TabPageLoader }
);
const PurchaseVouchersWorkspace = dynamic(
  () => import("@/features/purchase-vouchers").then((m) => m.PurchaseVouchersWorkspace),
  { loading: TabPageLoader }
);
const ModelMastersWorkspace = dynamic(
  () => import("@/features/pricing-models").then((m) => m.ModelMastersWorkspace),
  { loading: TabPageLoader }
);
const PricingOnRoadWorkspace = dynamic(
  () => import("@/features/pricing-models").then((m) => m.PricingOnRoadWorkspace),
  { loading: TabPageLoader }
);
const YbcRegistryWorkspace = dynamic(
  () => import("@/features/ybc-registry").then((m) => m.YbcRegistryWorkspace),
  { loading: TabPageLoader }
);
const TransfersView = dynamic(
  () => import("@/components/inventory/TransfersView").then((m) => m.TransfersView),
  { loading: TabPageLoader }
);
const SalesInvoicingDashboardView = dynamic(
  () => import("@/components/inventory/SalesInvoicingDashboardView").then((m) => m.SalesInvoicingDashboardView),
  { loading: TabPageLoader }
);
const YbcAccountsLedgerDashboardView = dynamic(
  () => import("@/components/inventory/YbcAccountsLedgerDashboardView").then((m) => m.YbcAccountsLedgerDashboardView),
  { loading: TabPageLoader }
);
const MovementAuditDashboardView = dynamic(
  () => import("@/components/inventory/MovementAuditDashboardView").then((m) => m.MovementAuditDashboardView),
  { loading: TabPageLoader }
);

export default function InventoryDashboardPage() {
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [suppressInitialStockLoader, setSuppressInitialStockLoader] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("stock-yard");
  const [selectedBranch, setSelectedBranch] = useState<string>("ALL");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const [kpiStatusFilter, setKpiStatusFilter] = useState<string>("ALL");
  const [ybcSubView, setYbcSubView] = useState<"registry" | "ledger">("registry");
  const [inwardInitialMode, setInwardInitialMode] = useState<"dashboard" | "bulk" | "single">("dashboard");
  const [voucherInitialCreating, setVoucherInitialCreating] = useState(false);

  // Core Data State (Live Firestore branch stock + legacy transfers)
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);
  const {
    vehicles,
    summaryList,
    branchSnapshots,
    databaseId,
    isLoading: isStockLoading,
    dbError: stockDbError,
    lastSyncedAt,
    reload: reloadBranchStock,
  } = useBranchStock(selectedBranch, !isCheckingAuth);

  // Modals & Drawer State
  const [selectedVehicleForDrawer, setSelectedVehicleForDrawer] = useState<VehicleRecord | null>(null);
  const [preSelectedVehicleForAction, setPreSelectedVehicleForAction] = useState<VehicleRecord | null>(null);
  const [selectedModelIdForDetails, setSelectedModelIdForDetails] = useState<string | null>(null);

  // Authenticate session on client
  useEffect(() => {
    if (!AuthService.isAuthenticated()) {
      router.replace("/login");
    } else {
      setIsCheckingAuth(false);
    }
  }, [router]);

  // Refresh legacy transfers + trigger live Firestore branch stock reload
  const refreshData = useCallback(() => {
    const tList = InventoryService.getTransfers(selectedBranch);
    setTransfers(tList);
    void reloadBranchStock();
  }, [selectedBranch, reloadBranchStock]);

  useEffect(() => {
    if (!isCheckingAuth) {
      setTransfers(InventoryService.getTransfers(selectedBranch));
    }
  }, [selectedBranch, isCheckingAuth]);

  useEffect(() => {
    if (isCheckingAuth) return;
    let active = true;
    InventoryService.syncFromFirestore().then((updated) => {
      if (active && updated) {
        refreshData();
      }
    });
    return () => {
      active = false;
    };
  }, [isCheckingAuth, refreshData]);

  // Count in-transit items for badge
  const inTransitCount = transfers.filter((t) => t.status === "IN_TRANSIT").length;

  useEffect(() => {
    if (!isCheckingAuth) {
      try {
        if (window.sessionStorage.getItem("mmc_login_bike_phase") === "continuing") {
          window.sessionStorage.removeItem("mmc_login_bike_phase");
          setSuppressInitialStockLoader(true);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [isCheckingAuth]);

  // Handle Tab Switch directly without opening popup modals
  const handleTabChange = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "inward-upload") {
      setInwardInitialMode("dashboard");
    }
    if (tab === "purchase-voucher") {
      setVoucherInitialCreating(false);
    }
    if (tab !== "stock-yard") {
      setKpiStatusFilter("ALL");
    }
    if (tab !== "model-masters") {
      setSelectedModelIdForDetails(null);
    }
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => !prev);
  }, []);

  const handleCloseMobile = useCallback(() => {
    setIsMobileSidebarOpen(false);
  }, []);

  const handleToggleMobileMenu = useCallback(() => {
    setIsMobileSidebarOpen((prev) => !prev);
  }, []);

  // Derive dynamic breadcrumb folder sub-path from active KPI filter
  const getKpiSubPath = (): string | null => {
    if (activeTab !== "stock-yard") return null;
    switch (kpiStatusFilter) {
      case "TOTAL":
        return "Total Stock";
      case "AVAILABLE":
        return "Available";
      case "RESERVED":
        return "Reserved";
      case "IN_TRANSIT":
        return "In Transit";
      case "SOLD":
        return "Sold / Delivered";
      default:
        return null;
    }
  };

  const handleNavigateHub = () => {
    setActiveTab("stock-yard");
    setKpiStatusFilter("ALL");
  };

  const handleNavigateTabRoot = () => {
    setKpiStatusFilter("ALL");
  };

  // Actions
  const handleExportStock = () => {
    const currentBranchName = DEALERSHIP_BRANCHES.find((b) => b.branchId === selectedBranch)?.branchName || "All Locations";
    ExportService.exportCurrentStock(vehicles, currentBranchName);
    toast.success("Stock yard inventory downloaded as Excel (.xlsx)!");
  };

  const handleExportStockPdf = async () => {
    const currentBranchName = DEALERSHIP_BRANCHES.find((b) => b.branchId === selectedBranch)?.branchName || "All Locations";
    await ExportService.exportCurrentStockPdf(vehicles, currentBranchName);
    toast.success("Stock yard inventory PDF report downloaded!");
  };

  const handleOpenSale = (vehicle?: VehicleRecord) => {
    setPreSelectedVehicleForAction(vehicle || null);
    setActiveTab("sales-invoicing");
  };

  const handleOpenTransfer = (vehicle?: VehicleRecord) => {
    setPreSelectedVehicleForAction(vehicle || null);
    setActiveTab("transfers");
  };

  const handleViewModelMaster = (vehicle: VehicleRecord) => {
    setSelectedVehicleForDrawer(null);
    setSelectedModelIdForDetails(vehicle.modelId || vehicle.modelName);
    setActiveTab("model-masters");
  };

  if (isCheckingAuth) {
    let continuing = false;
    try {
      continuing =
        typeof window !== "undefined" &&
        window.sessionStorage.getItem("mmc_login_bike_phase") === "continuing";
    } catch {
      continuing = false;
    }
    if (continuing) {
      return (
        <div className="min-h-screen w-full bg-gradient-to-br from-[#eef4ff] via-[#e5efff] to-[#dbe9ff]" />
      );
    }
    return <CircleSegmentLoader fullScreen label="Loading..." />;
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50 font-sans antialiased text-slate-900">
      <OneHourAutoLogout onLogout={AuthService.logout} />
      {/* Straight Vertical Sidebar with Company Logo at Top */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        inTransitCount={inTransitCount}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={handleCloseMobile}
        mobileReturnFocusRef={mobileMenuButtonRef}
      />

      {/* Main Viewport Area: Header at Top + Scrollable Content Below */}
      <div
        inert={isMobileSidebarOpen || undefined}
        aria-hidden={isMobileSidebarOpen || undefined}
        className="flex flex-1 flex-col h-dvh overflow-hidden min-w-0"
      >
        <Header
          selectedBranch={selectedBranch}
          onBranchChange={(b) => setSelectedBranch(b)}
          isMobileMenuOpen={isMobileSidebarOpen}
          onToggleMobileMenu={handleToggleMobileMenu}
          mobileMenuButtonRef={mobileMenuButtonRef}
          activeTabTitle={
            activeTab === "stock-yard"
              ? "Stock Yard (Current Stock)"
              : activeTab === "inward-upload"
              ? "Vehicle Inward"
              : activeTab === "purchase-voucher"
              ? "Purchase Vouchers"
              : activeTab === "transfers"
              ? "Stock Transfers"
              : activeTab === "sales-invoicing"
              ? "Sales & Gate Pass"
              : activeTab === "ybc-ledger"
              ? "YBC & Sub-Dealers"
              : activeTab === "pricing-master"
              ? "Pricing & On-Road"
              : activeTab === "model-masters"
              ? "Model Masters"
              : "Movement Audit Log"
          }
          activeSubPath={getKpiSubPath()}
          onNavigateHub={handleNavigateHub}
          onNavigateTabRoot={handleNavigateTabRoot}
        />

        {/* Dynamic Full Dashboard Workspace View */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable] px-3 py-3 sm:px-6 sm:py-3.5 md:px-8 md:py-4 min-w-0">
          <div className="max-w-7xl mx-auto space-y-4 min-w-0">
            {activeTab === "stock-yard" && (
              isStockLoading && vehicles.length === 0 && !suppressInitialStockLoader ? (
                <CircleSegmentLoader label="Loading..." />
              ) : (
                <StockYardView
                  vehicles={vehicles}
                  summaryList={summaryList}
                  selectedBranch={selectedBranch}
                  statusFilter={kpiStatusFilter}
                  onStatusFilterChange={setKpiStatusFilter}
                  onSelectVehicle={(v) => setSelectedVehicleForDrawer(v)}
                  onViewModelMaster={handleViewModelMaster}
                  onOpenInward={() => {
                    setInwardInitialMode("bulk");
                    setActiveTab("inward-upload");
                  }}
                  onOpenVoucher={() => {
                    setVoucherInitialCreating(true);
                    setActiveTab("purchase-voucher");
                  }}
                  onOpenTransfer={handleOpenTransfer}
                  onOpenSale={handleOpenSale}
                  onExportStock={handleExportStock}
                  onExportStockPdf={() => void handleExportStockPdf()}
                />
              )
            )}

            {activeTab === "inward-upload" && (
              <InwardWorkspace
                selectedBranch={selectedBranch}
                onRefresh={refreshData}
                initialMode={inwardInitialMode}
              />
            )}

            {activeTab === "purchase-voucher" && (
              <PurchaseVouchersWorkspace
                selectedBranch={selectedBranch}
                onRefresh={refreshData}
                initialCreating={voucherInitialCreating}
              />
            )}

            {activeTab === "transfers" && (
              isStockLoading && vehicles.length === 0 ? (
                <CircleSegmentLoader label="Loading..." />
              ) : (
                <TransfersView
                  transfers={transfers}
                  vehicles={vehicles}
                  selectedBranch={selectedBranch}
                  onRefresh={refreshData}
                  preSelectedVehicle={preSelectedVehicleForAction}
                  onClearPreSelected={() => setPreSelectedVehicleForAction(null)}
                />
              )
            )}

            {activeTab === "sales-invoicing" && (
              isStockLoading && vehicles.length === 0 ? (
                <CircleSegmentLoader label="Loading..." />
              ) : (
                <SalesInvoicingDashboardView
                  vehicles={vehicles}
                  selectedBranch={selectedBranch}
                  onRefresh={refreshData}
                  preSelectedVehicle={preSelectedVehicleForAction}
                  onClearPreSelected={() => setPreSelectedVehicleForAction(null)}
                />
              )
            )}

            {activeTab === "ybc-ledger" && (
              <div className="space-y-4">
                <div className={HEADER_TAB_GROUP}>
                  <button
                    type="button"
                    onClick={() => setYbcSubView("registry")}
                    aria-label="YBC Master Registry (Live Firestore)"
                    aria-pressed={ybcSubView === "registry"}
                    className={`${HEADER_TAB_BUTTON.base} ${
                      ybcSubView === "registry" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
                    }`}
                  >
                    <span className="sm:hidden">YBC Registry</span>
                    <span className="hidden sm:inline">YBC Master Registry (Live Firestore)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setYbcSubView("ledger")}
                    aria-label="YBC Accounts Ledger"
                    aria-pressed={ybcSubView === "ledger"}
                    className={`${HEADER_TAB_BUTTON.base} ${
                      ybcSubView === "ledger" ? HEADER_TAB_BUTTON.active : HEADER_TAB_BUTTON.inactive
                    }`}
                  >
                    <span className="sm:hidden">YBC Ledger</span>
                    <span className="hidden sm:inline">YBC Accounts Ledger</span>
                  </button>
                </div>

                {ybcSubView === "registry" ? (
                  <YbcRegistryWorkspace selectedBranch={selectedBranch} />
                ) : (
                  <YbcAccountsLedgerDashboardView onRefresh={refreshData} />
                )}
              </div>
            )}

            {activeTab === "pricing-master" && <PricingOnRoadWorkspace />}

            {activeTab === "model-masters" && (
              <ModelMastersWorkspace
                vehicles={vehicles}
                initialModelId={selectedModelIdForDetails}
                onClearInitialModel={() => setSelectedModelIdForDetails(null)}
              />
            )}

            {activeTab === "movement-audit" && (
              <MovementAuditDashboardView />
            )}
          </div>
        </main>
      </div>

      {/* Slide-out Vehicle Identity & Lifecycle Drawer */}
      <VehicleDetailDrawer
        vehicle={selectedVehicleForDrawer}
        onClose={() => setSelectedVehicleForDrawer(null)}
        onOpenSale={handleOpenSale}
        onOpenTransfer={handleOpenTransfer}
        onViewModelMaster={handleViewModelMaster}
        onStatusUpdated={refreshData}
      />
    </div>
  );
}
