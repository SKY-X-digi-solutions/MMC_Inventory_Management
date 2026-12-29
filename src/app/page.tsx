"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { VehicleRecord } from "@/types/inventory";
import { TransfersRepo } from "@/features/transfers";
import { InventoryService } from "@/services/inventory.service";
import { ExportService } from "@/services/export.service";
import { DEALERSHIP_BRANCHES } from "@/core/config";
import { AuthService } from "@/services/auth.service";
import { ScopedContentLoader } from "@/shared/ui/ScopedContentLoader";
import { RefreshLoadingOverlay } from "@/shared/ui/RefreshLoadingOverlay";
import {
  STOCK_YARD_DETAILS_MOBILE_SOURCES,
  STOCK_YARD_FULL_MOBILE_SOURCES,
} from "@/shared/ui/refreshLoadingSources";

import { Sidebar, ActiveTab } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";

import { OneHourAutoLogout } from "@/core/auth/OneHourAutoLogout";
import { useBranchStock } from "@/features/branch-stock";
import { VehicleDetailDrawer } from "@/components/inventory/VehicleDetailDrawer";
import { StockYardView } from "@/components/inventory/StockYardView";
import { InwardWorkspace } from "@/features/inward";
import { PurchaseVouchersWorkspace } from "@/features/purchase-vouchers";
import { ModelMastersWorkspace } from "@/features/pricing-models";
import { YbcRegistryWorkspace } from "@/features/ybc-registry";
import { TransfersWorkspace } from "@/features/transfers";
import { ReturnsDashboardWorkspace, YbcLedgerWorkspace } from "@/features/accounts";
import { ReportsWorkspace } from "@/features/reports";
import { MovementAuditDashboardView } from "@/components/inventory/MovementAuditDashboardView";

import toast from "react-hot-toast";


export default function InventoryDashboardPage() {
  const router = useRouter();
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [hasCachedAuth, setHasCachedAuth] = useState(false);
  const [hasCompletedInitialLoad, setHasCompletedInitialLoad] = useState(false);
  const [suppressInitialStockLoader, setSuppressInitialStockLoader] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("stock-yard");
  const [selectedBranch, setSelectedBranch] = useState<string>("ALL");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const stockYardRef = useRef<HTMLDivElement>(null);
  const [kpiStatusFilter, setKpiStatusFilter] = useState<string>("ALL");
  const [ybcSubView, setYbcSubView] = useState<"registry" | "ledger">("registry");
  const [inwardInitialMode, setInwardInitialMode] = useState<"dashboard" | "bulk" | "single">("dashboard");
  const [voucherInitialCreating, setVoucherInitialCreating] = useState(false);

  // Core Data State (Live Firestore branch stock + live in-transit transfer badge)
  const [inTransitCount, setInTransitCount] = useState(0);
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

  // Verify live Firebase Auth session & `(default)/users/{uid}` profile on client
  useEffect(() => {
    let active = true;
    const cachedUser = AuthService.getCurrentUser();
    setHasCachedAuth(Boolean(cachedUser));
    if (!cachedUser) {
      router.replace("/login");
    }
    void AuthService.verifySession().then((user) => {
      if (!active) return;
      if (!user) {
        setHasCachedAuth(false);
        router.replace("/login");
      } else {
        setHasCachedAuth(true);
        setIsCheckingAuth(false);
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  // Keep the single full-screen RefreshLoadingOverlay continuous across auth check
  // and initial stock load on page refresh so the gears never jump or restart.
  useEffect(() => {
    if (!isCheckingAuth && !isStockLoading) {
      setHasCompletedInitialLoad(true);
    }
  }, [isCheckingAuth, isStockLoading]);

  const loadInTransitCount = useCallback(async () => {
    try {
      const list = await TransfersRepo.listTransfers(selectedBranch);
      setInTransitCount(list.filter((t) => t.status === "IN_TRANSIT").length);
    } catch {
      // Keep previous badge count on transient read failure
    }
  }, [selectedBranch]);

  // Trigger live Firestore branch stock reload + refresh transfer badge count
  const refreshData = useCallback(() => {
    void loadInTransitCount();
    void reloadBranchStock();
  }, [loadInTransitCount, reloadBranchStock]);

  useEffect(() => {
    if (!isCheckingAuth) {
      void loadInTransitCount();
    }
  }, [isCheckingAuth, loadInTransitCount]);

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

  // Live in-transit count comes from TransfersRepo.listTransfers above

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

  const handleOpenTransfer = (vehicle?: VehicleRecord) => {
    setPreSelectedVehicleForAction(vehicle || null);
    setActiveTab("transfers");
  };

  const handleViewModelMaster = (vehicle: VehicleRecord) => {
    setSelectedVehicleForDrawer(null);
    setSelectedModelIdForDetails(vehicle.modelId || vehicle.modelName);
    setActiveTab("model-masters");
  };

  const showInitialRefreshOverlay =
    isCheckingAuth ||
    (!hasCompletedInitialLoad && isStockLoading && !suppressInitialStockLoader);

  if (showInitialRefreshOverlay) {
    // Avoid flashing the dashboard loader before redirecting unauthenticated visitors to /login.
    if (isCheckingAuth && !hasCachedAuth) {
      return <div className="min-h-screen w-full bg-slate-50" />;
    }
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
    return (
      <RefreshLoadingOverlay
        mobileBackgroundImage="/stock-yard-refresh-background-mobile-v2.webp"
        mobileBackgroundSources={STOCK_YARD_FULL_MOBILE_SOURCES}
      />
    );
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
              : activeTab === "vehicle-returns"
              ? "Vehicle Returns"
              : activeTab === "ybc-ledger"
              ? "YBC & Sub-Dealers"
              : activeTab === "model-masters"
              ? "Model Masters"
              : activeTab === "reports"
              ? "Inventory Reports"
              : "Movement Audit Log"
          }
          activeSubPath={getKpiSubPath()}
          onNavigateHub={handleNavigateHub}
          onNavigateTabRoot={handleNavigateTabRoot}
        />

        {/* Dynamic Full Dashboard Workspace View */}
        <main className="relative flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable] px-3 py-3 sm:px-6 sm:py-3.5 md:px-4 md:py-4 lg:px-8 min-w-0">
          <div className="max-w-7xl mx-auto space-y-4 min-w-0">
            {activeTab === "stock-yard" && (
              <div ref={stockYardRef} className="relative" aria-busy={isStockLoading}>
                <div
                  className={
                    isStockLoading
                      ? "stock-yard-loading-content pointer-events-none select-none"
                      : ""
                  }
                >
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
                    onExportStock={handleExportStock}
                    onExportStockPdf={() => void handleExportStockPdf()}
                  />
                </div>
                <ScopedContentLoader
                  containerRef={stockYardRef}
                  isLoading={hasCompletedInitialLoad && isStockLoading}
                  label="Loading..."
                />
              </div>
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
              <TransfersWorkspace
                selectedBranch={selectedBranch}
                vehicles={vehicles}
                onRefresh={refreshData}
                preSelectedVehicle={preSelectedVehicleForAction}
                onClearPreSelected={() => setPreSelectedVehicleForAction(null)}
              />
            )}

            {activeTab === "vehicle-returns" && (
              <ReturnsDashboardWorkspace vehicles={vehicles} onRefresh={refreshData} />
            )}

            {activeTab === "ybc-ledger" && (
              <div className="space-y-3">
                {/* Full-width 50/50 YBC navigation tabs with slanted divider & sliding underline */}
                <div
                  role="tablist"
                  aria-label="YBC views"
                  className="relative w-full h-[42px] rounded-xl bg-slate-100 border border-slate-200 overflow-hidden grid grid-cols-2 select-none"
                >
                  {/* Active slanted white surface */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 w-[calc(50%+10px)] bg-white transition-[left,clip-path] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      ybcSubView === "registry" ? "left-0" : "left-[calc(50%-10px)]"
                    }`}
                    style={{
                      clipPath:
                        ybcSubView === "registry"
                          ? "polygon(0 0, calc(100% - 17px) 0, calc(100% - 3px) 100%, 0 100%)"
                          : "polygon(17px 0, 100% 0, 100% 100%, 3px 100%)",
                    }}
                  />

                  {/* Subtle slanted center divider stroke */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 18 42"
                    preserveAspectRatio="none"
                    className={`pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[18px] h-full z-10 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      ybcSubView === "ledger" ? "-scale-x-100" : ""
                    }`}
                  >
                    <path
                      d="M2 0 L16 42"
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="1.25"
                    />
                  </svg>

                  {/* Smooth sliding blue underline */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-0 left-0 z-20 h-[2.5px] w-1/2 bg-[#2563EB] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      ybcSubView === "ledger" ? "translate-x-full" : "translate-x-0"
                    }`}
                  />

                  <button
                    type="button"
                    role="tab"
                    aria-selected={ybcSubView === "registry"}
                    onClick={() => setYbcSubView("registry")}
                    className={`relative z-20 h-full w-full px-2 flex items-center justify-center text-[11.5px] min-[420px]:text-[13px] sm:text-[14px] font-semibold whitespace-nowrap cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                      ybcSubView === "registry"
                        ? "text-[#2563EB]"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    YBC Master Registry
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={ybcSubView === "ledger"}
                    onClick={() => setYbcSubView("ledger")}
                    className={`relative z-20 h-full w-full px-2 flex items-center justify-center text-[11.5px] min-[420px]:text-[13px] sm:text-[14px] font-semibold whitespace-nowrap cursor-pointer transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                      ybcSubView === "ledger"
                        ? "text-[#2563EB]"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    YBC Accounts Ledger
                  </button>
                </div>

                <div className={ybcSubView === "registry" ? "ybc-panel-enter" : "hidden"}>
                  <YbcRegistryWorkspace
                    selectedBranch={selectedBranch}
                    isActive={ybcSubView === "registry"}
                  />
                </div>
                <div className={ybcSubView === "ledger" ? "ybc-panel-enter" : "hidden"}>
                  <YbcLedgerWorkspace
                    vehicles={vehicles}
                    onRefresh={refreshData}
                    isActive={ybcSubView === "ledger"}
                  />
                </div>
              </div>
            )}

            {activeTab === "model-masters" && (
              <ModelMastersWorkspace
                vehicles={vehicles}
                initialModelId={selectedModelIdForDetails}
                onClearInitialModel={() => setSelectedModelIdForDetails(null)}
              />
            )}

            {activeTab === "reports" && (
              <ReportsWorkspace vehicles={vehicles} selectedBranch={selectedBranch} />
            )}

            {activeTab === "movement-audit" && (
              <MovementAuditDashboardView vehicles={vehicles} />
            )}
          </div>
        </main>
      </div>

      {/* Slide-out Vehicle Identity & Lifecycle Drawer */}
      <VehicleDetailDrawer
        vehicle={selectedVehicleForDrawer}
        onClose={() => setSelectedVehicleForDrawer(null)}
        onOpenTransfer={handleOpenTransfer}
        onViewModelMaster={handleViewModelMaster}
        onStatusUpdated={refreshData}
      />
    </div>
  );
}
