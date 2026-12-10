"use client";

import React from "react";
import { Bell, RotateCcw, Plus, LogOut, UserCheck, Search } from "lucide-react";
import { SessionUser } from "@/types";

interface NavbarProps {
  activeTab: "applicant" | "operator" | "audit" | "docs";
  setActiveTab: (tab: "applicant" | "operator" | "audit" | "docs") => void;
  unreadCount: number;
  reviewQueueCount: number;
  onOpenNotifications: () => void;
  onOpenNewApp: () => void;
  onResetDemo: () => void;
  isResetting: boolean;
  currentUser: SessionUser;
  onSignOut: () => void;
  onOpenAccountSettings: () => void;
  onOpenTrackArn: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  unreadCount,
  reviewQueueCount,
  onOpenNotifications,
  onOpenNewApp,
  onResetDemo,
  isResetting,
  currentUser,
  onSignOut,
  onOpenAccountSettings,
  onOpenTrackArn,
}) => {
  const isOperator = currentUser.role === "OPERATOR";

  const navItems: { id: "applicant" | "operator" | "audit" | "docs"; label: string; count?: number }[] = isOperator
    ? [
        { id: "operator", label: "Operator Desk", count: reviewQueueCount },
        { id: "audit", label: "Audit Ledger" },
        { id: "docs", label: "Architecture & Health" },
      ]
    : [
        { id: "applicant", label: "My Applications" },
        { id: "audit", label: "Audit Trail" },
        { id: "docs", label: "System & Health" },
      ];

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-neutral-200">
      {/* Subtle Top Environment Strip */}
      <div className="bg-[#132B47] text-neutral-300 py-1 px-4 text-[11px]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span className="truncate">
              <span className="text-white font-medium">
                {isOperator ? "RPO Officer Desk" : "Citizen Portal"}
              </span>{" "}
              — Geo-verified police jurisdiction &amp; DigiLocker KYC workflow.
            </span>
          </div>
          <span className="text-[10px] font-mono text-neutral-400 hidden sm:inline shrink-0">
            Signed in: {currentUser.fullName} ({isOperator ? "OFFICER" : "CITIZEN"})
          </span>
        </div>
      </div>

      {/* Primary Navigation Row */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 gap-4">
          {/* Brand + Inline Underline Navigation */}
          <div className="flex items-center gap-8 h-full">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-7 h-7 rounded-md bg-[#132B47] text-white flex items-center justify-center font-bold text-xs tracking-tight">
                PA
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-neutral-900 text-sm tracking-tight">
                  PassportAssist
                </span>
              </div>
            </div>

            <nav className="hidden lg:flex items-center gap-6 h-full">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`h-full inline-flex items-center gap-1.5 text-xs border-b-2 transition-colors ${
                      isActive
                        ? "border-[#132B47] text-neutral-900 font-semibold"
                        : "border-transparent text-neutral-500 hover:text-neutral-900 font-medium"
                    }`}
                  >
                    <span>{item.label}</span>
                    {typeof item.count === "number" && item.count > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/70 tabular-nums">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Utility Actions */}
          <div className="flex items-center gap-2">
            {!isOperator && (
              <button
                onClick={onOpenNewApp}
                className="px-3 py-1.5 rounded-md bg-[#132B47] hover:bg-[#1B3B61] text-white text-xs font-medium transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Application</span>
                <span className="sm:hidden">New</span>
              </button>
            )}

            {isOperator && (
              <button
                onClick={onResetDemo}
                disabled={isResetting}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-md border border-neutral-200 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                title="Reset queue state"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin text-blue-600" : ""}`} />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            <button
              onClick={onOpenTrackArn}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-md border border-neutral-200 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors flex items-center gap-1.5"
              title="Track ARN status"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Track ARN</span>
            </button>

            <button
              onClick={onOpenAccountSettings}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-md border border-neutral-200 text-xs font-medium text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors flex items-center gap-1.5"
              title="Account settings & password"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span className="hidden md:inline truncate max-w-[110px]">
                {currentUser.fullName.split(" ")[0]}
              </span>
            </button>

            <button
              onClick={onOpenNotifications}
              className="relative p-1.5 rounded-md border border-neutral-200 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              onClick={onSignOut}
              className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-md border border-neutral-200 text-xs font-medium text-neutral-600 hover:text-rose-700 hover:bg-rose-50/60 transition-colors flex items-center gap-1.5"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="flex lg:hidden overflow-x-auto gap-4 border-t border-neutral-100">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`py-2.5 text-xs whitespace-nowrap border-b-2 transition-colors ${
                  isActive
                    ? "border-[#132B47] text-neutral-900 font-semibold"
                    : "border-transparent text-neutral-500 font-medium"
                }`}
              >
                {item.label}
                {typeof item.count === "number" && item.count > 0 ? ` (${item.count})` : ""}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
