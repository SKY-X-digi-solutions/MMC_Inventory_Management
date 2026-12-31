"use client";

import React, { useState, useEffect } from "react";
import { 
  LogOut, 
  User as UserIcon, 
  ShieldCheck, 
  Mail, 
  MapPin, 
  X,
  KeyRound,
  Menu,
} from "lucide-react";
import { AuthService, AuthUser } from "@/services/auth.service";
import { InstallAppButton } from "@/components/pwa/InstallAppButton";

interface HeaderProps {
  selectedBranch?: string;
  onBranchChange?: (branchId: string) => void;
  activeTabTitle?: string;
  activeSubPath?: string | null;
  onNavigateHub?: () => void;
  onNavigateTabRoot?: () => void;
  isMobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
  mobileMenuButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export const Header: React.FC<HeaderProps> = ({
  activeTabTitle = "Stock Yard & Live Inventory",
  activeSubPath = null,
  onNavigateHub,
  onNavigateTabRoot,
  isMobileMenuOpen = false,
  onToggleMobileMenu,
  mobileMenuButtonRef,
}) => {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    setCurrentUser(AuthService.getCurrentUser());
  }, []);

  useEffect(() => {
    if (!isLogoutOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isLoggingOut) setIsLogoutOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLogoutOpen, isLoggingOut]);

  const handleLogout = () => {
    setIsProfileOpen(false);
    setIsLogoutOpen(true);
  };

  const confirmLogout = () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    AuthService.logout();
  };

  return (
    <>
      {/* Top Navbar Header aligned straight to the right of the Sidebar */}
      <header className="w-full h-14 sm:h-16 border-b border-slate-200 bg-white px-3 sm:px-6 flex items-center justify-between gap-2 sticky top-0 z-40 shadow-xs shrink-0 font-sans">
        {/* Left: Mobile Drawer Toggle + Section Context Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {onToggleMobileMenu && (
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={onToggleMobileMenu}
              aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileMenuOpen}
              aria-controls="mobile-sidebar-drawer"
              className="md:hidden flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-1 shrink-0"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          <div className="flex items-center gap-2 text-sm font-medium text-slate-500 min-w-0">
            <button
              type="button"
              onClick={onNavigateHub}
              className="hidden sm:inline text-slate-500 font-medium hover:text-blue-600 transition-colors cursor-pointer shrink-0"
              title="Navigate to Inventory Hub overview"
            >
              Inventory Hub
            </button>
            <span className="hidden sm:inline text-slate-300 select-none shrink-0">/</span>
            {activeSubPath ? (
              <>
                <button
                  type="button"
                  onClick={onNavigateTabRoot}
                  className="text-slate-500 font-medium hover:text-blue-600 transition-colors cursor-pointer truncate"
                  title={`Back to ${activeTabTitle}`}
                >
                  {activeTabTitle}
                </button>
                <span className="text-slate-300 select-none shrink-0">/</span>
                <span className="text-slate-900 font-semibold truncate">
                  {activeSubPath}
                </span>
              </>
            ) : (
              <span className="text-slate-900 font-semibold truncate">{activeTabTitle}</span>
            )}
          </div>
        </div>

        {/* Right: Install App, Profile & Logout */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <InstallAppButton variant="header" />
          {/* Profile Button - Icon Only with Hover Tooltip */}
          <div className="relative group">
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100 hover:ring-2 hover:ring-blue-400/40 transition-all cursor-pointer shadow-2xs"
              aria-label="Profile"
              title="View Profile"
            >
              <UserIcon className="h-4 w-4 text-blue-600" />
            </button>
            <div className="absolute right-0 top-full mt-2 hidden group-hover:flex items-center px-2 py-1 bg-slate-900 text-white text-xs font-medium rounded-md shadow-lg whitespace-nowrap z-50 pointer-events-none">
              Profile
            </div>
          </div>

          {/* Logout Button - Icon Only with Hover Tooltip */}
          <div className="relative group">
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600 border border-transparent hover:border-rose-200 transition-all cursor-pointer shadow-2xs"
              aria-label="Logout"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
            <div className="absolute right-0 top-full mt-2 hidden group-hover:flex items-center px-2 py-1 bg-slate-900 text-white text-xs font-medium rounded-md shadow-lg whitespace-nowrap z-50 pointer-events-none">
              Logout
            </div>
          </div>
        </div>
      </header>

      {/* Dealership Profile Modal */}
      {isProfileOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div 
            className="w-full max-w-[340px] sm:max-w-md rounded-2xl sm:rounded-3xl bg-white p-3.5 sm:p-6 shadow-2xl border border-slate-200 space-y-3 sm:space-y-5 max-h-[85dvh] overflow-y-auto my-auto animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 sm:gap-2.5">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-blue-600 text-white flex items-center justify-center font-semibold text-sm shadow-md shadow-blue-600/30 shrink-0">
                  <UserIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 leading-tight">
                    {currentUser?.name || "Dealership Admin"}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-blue-600 font-medium">
                    {currentUser?.role || "Inventory Administrator"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Information List */}
            <div className="space-y-2 sm:space-y-2.5 text-xs sm:text-sm">
              <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
                <span className="font-medium text-slate-500 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Email Address
                </span>
                <span className="font-semibold text-slate-800 break-all sm:text-right">{currentUser?.email || "—"}</span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
                <span className="font-medium text-slate-500 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  Assigned Showroom
                </span>
                <span className="font-semibold text-slate-800 sm:text-right">{currentUser?.showroom || "Tirupattur HQ"}</span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
                <span className="font-medium text-slate-500 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Access Level
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-emerald-100 text-emerald-800 whitespace-nowrap">
                  Full Dealership Access
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-3">
                <span className="font-medium text-slate-500 flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
                  <KeyRound className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  Dealership
                </span>
                <span className="font-semibold text-slate-800 sm:text-right">Maruthi Motors Yamaha</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-1 sm:pt-2 grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2 sm:gap-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 text-rose-600 hover:bg-rose-50 rounded-xl font-semibold text-xs sm:text-sm border border-rose-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>

              <button
                type="button"
                onClick={() => setIsProfileOpen(false)}
                className="flex items-center justify-center px-4 sm:px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom In-App Logout Confirmation Modal */}
      {isLogoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4 animate-in fade-in duration-150"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isLoggingOut) setIsLogoutOpen(false);
          }}
        >
          <div className="w-full max-w-[380px] rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                <LogOut className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="logout-confirm-title"
                  className="text-base sm:text-lg font-semibold text-slate-900 leading-snug"
                >
                  Log out of Inventory Hub?
                </h3>
                <p className="text-xs sm:text-[13px] text-slate-500 mt-1 leading-relaxed">
                  {currentUser?.name
                    ? `You are signed in as ${currentUser.name}. You will need to sign in again to access the inventory system.`
                    : "You will need to sign in again to access the inventory system."}
                </p>
              </div>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setIsLogoutOpen(false)}
                aria-label="Close dialog"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => setIsLogoutOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={confirmLogout}
                className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-sm font-semibold shadow-xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{isLoggingOut ? "Logging out..." : "Log Out"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
