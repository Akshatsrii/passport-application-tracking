"use client";

import React from "react";
import {
  Bell,
  RotateCcw,
  BookOpen,
  ClipboardList,
  ShieldCheck,
  FileSpreadsheet,
  Info,
  Plus,
} from "lucide-react";

interface NavbarProps {
  activeTab: "applicant" | "operator" | "audit" | "docs";
  setActiveTab: (tab: "applicant" | "operator" | "audit" | "docs") => void;
  unreadCount: number;
  reviewQueueCount: number;
  onOpenNotifications: () => void;
  onOpenNewApp: () => void;
  onResetDemo: () => void;
  isResetting: boolean;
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
}) => {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      {/* Subtle sandbox boundary notice */}
      <div className="bg-slate-900 text-slate-300 py-1.5 px-4 text-[11px]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 truncate">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span>
              <strong className="text-white font-medium">Sandbox Prototype:</strong> Passport assistance &amp; tracking workflow. Not connected to Government of India production portals.
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-400 hidden md:inline shrink-0">
            Mock DigiLocker Adapter v2.1
          </span>
        </div>
      </div>

      {/* Main Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-15 py-2.5 gap-4">
          {/* Left: Brand & Nav */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-900 text-sm tracking-tight">
                    PassportAssist
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200/70">
                    DigiLocker
                  </span>
                </div>
              </div>
            </div>

            <nav className="hidden lg:flex items-center gap-1 bg-slate-100/80 p-1 rounded-lg border border-slate-200/70">
              <button
                onClick={() => setActiveTab("applicant")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "applicant"
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Applicant Portal
              </button>

              <button
                onClick={() => setActiveTab("operator")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "operator"
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Operator Desk
                {reviewQueueCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-blue-600 text-white">
                    {reviewQueueCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("audit")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "audit"
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Audit Trail
              </button>

              <button
                onClick={() => setActiveTab("docs")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all flex items-center gap-1.5 ${
                  activeTab === "docs"
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900 font-medium"
                }`}
              >
                <Info className="w-3.5 h-3.5" />
                Specs
              </button>
            </nav>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenNewApp}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Application</span>
              <span className="sm:hidden">New</span>
            </button>

            <button
              onClick={onResetDemo}
              disabled={isResetting}
              className="p-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors flex items-center gap-1.5 disabled:opacity-50"
              title="Reset demo workspace to initial state"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? "animate-spin text-blue-600" : ""}`} />
              <span className="hidden sm:inline">Reset</span>
            </button>

            <button
              onClick={onOpenNotifications}
              className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
              title="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex lg:hidden overflow-x-auto pb-2.5 gap-1.5">
          {[
            { id: "applicant", label: "Applicant" },
            { id: "operator", label: `Operator (${reviewQueueCount})` },
            { id: "audit", label: "Audit Trail" },
            { id: "docs", label: "Specs" },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as any)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
                activeTab === item.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
};
