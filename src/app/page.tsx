"use client";

import React, { useState, useEffect } from "react";
import { PassportApplication, NotificationItem } from "@/types";
import { Navbar } from "@/components/layout/Navbar";
import { ApplicantPortal } from "@/components/applicant/ApplicantPortal";
import { OperatorDashboard } from "@/components/operator/OperatorDashboard";
import { AuditTrailViewer } from "@/components/audit/AuditTrailViewer";
import { NotificationDrawer } from "@/components/notifications/NotificationDrawer";
import { SpecsViewer } from "@/components/docs/SpecsViewer";
import { NewApplicationModal } from "@/components/applicant/NewApplicationModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { Files, Clock, ShieldCheck, CheckCircle2 } from "lucide-react";

interface DashboardStats {
  totalApplications: number;
  awaitingReview: number;
  approvedOrFulfilling: number;
  flaggedCases: number;
  auditLogsCount: number;
  auditChainIntact: boolean;
}

export default function Home() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<"applicant" | "operator" | "audit" | "docs">("applicant");
  const [applications, setApplications] = useState<PassportApplication[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isNewAppOpen, setIsNewAppOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = async () => {
    try {
      const [appRes, notifRes, statsRes] = await Promise.all([
        fetch("/api/applications"),
        fetch("/api/notifications"),
        fetch("/api/stats"),
      ]);
      const appData = await appRes.json();
      const notifData = await notifRes.json();
      const statsData = await statsRes.json();

      if (appData.success) {
        setApplications(appData.data);
        if (!selectedAppId && appData.data.length > 0) {
          const priya = appData.data.find((a: PassportApplication) => a.id === "APP-2026-44120");
          setSelectedAppId(priya ? priya.id : appData.data[0].id);
        }
      }
      if (notifData.success) {
        setNotifications(notifData.data);
      }
      if (statsData.success) {
        setStats(statsData.data);
      }
    } catch (err) {
      console.error("Failed to load initial data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      await fetch("/api/seed/reset", { method: "POST" });
      setSelectedAppId("APP-2026-44120");
      await loadData();
      setIsResetConfirmOpen(false);
      showToast({
        type: "info",
        title: "Demo Workspace Reset",
        description: "Restored original seed applications, consents, and audit ledger.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Reset Failed",
        description: "Could not reset demo data.",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      setNotifications(
        notifications.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    } catch (err) {
      console.error("Failed to mark notification read:", err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error("Failed to mark all notifications read:", err);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;
  const reviewQueueCount = applications.filter(
    (a) => a.status === "SUBMITTED" || a.status === "UNDER_OPERATOR_REVIEW"
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] text-slate-900">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={unreadCount}
        reviewQueueCount={reviewQueueCount}
        onOpenNotifications={() => setIsNotifOpen(true)}
        onOpenNewApp={() => setIsNewAppOpen(true)}
        onResetDemo={() => setIsResetConfirmOpen(true)}
        isResetting={isResetting}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {loading ? (
          <div className="py-24 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">
              Loading Passport Assistance Workspace...
            </p>
          </div>
        ) : (
          <>
            {/* Crisp Overview KPI Strip */}
            {stats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-medium">Applications</span>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {stats.totalApplications}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                    <Files className="w-4 h-4" />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-medium">Operator Queue</span>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {stats.awaitingReview}
                      {stats.flaggedCases > 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          {stats.flaggedCases} flagged
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-medium">Approved / Dispatched</span>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">
                      {stats.approvedOrFulfilling}
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between">
                  <div>
                    <span className="text-[11px] text-slate-500 font-medium">Audit Chain</span>
                    <div className="text-xs font-semibold text-slate-900 mt-1 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          stats.auditChainIntact ? "bg-emerald-500" : "bg-rose-500"
                        }`}
                      />
                      <span>
                        {stats.auditChainIntact ? "Verified" : "Warning"} ({stats.auditLogsCount} blocks)
                      </span>
                    </div>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "applicant" && (
              <ApplicantPortal
                applications={applications}
                selectedAppId={selectedAppId}
                onSelectApplication={setSelectedAppId}
                onOpenNewApp={() => setIsNewAppOpen(true)}
                onRefresh={loadData}
              />
            )}

            {activeTab === "operator" && (
              <OperatorDashboard applications={applications} onRefresh={loadData} />
            )}

            {activeTab === "audit" && <AuditTrailViewer />}

            {activeTab === "docs" && <SpecsViewer />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200/80 py-5 text-xs text-slate-500 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-700">
            PassportAssist • Consent-Led DigiLocker &amp; State Machine Prototype
          </span>
          <span className="text-slate-400">
            Simulated Workflow • Zero Real Credentials
          </span>
        </div>
      </footer>

      <NotificationDrawer
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        notifications={notifications}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />

      <NewApplicationModal
        isOpen={isNewAppOpen}
        onClose={() => setIsNewAppOpen(false)}
        onCreated={(newApp) => {
          setSelectedAppId(newApp.id);
          setActiveTab("applicant");
          loadData();
        }}
      />

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Demo Workspace?"
        description="This clears newly created applications and restores Rahul Sharma and Priya Patel seed applications with a verified SHA-256 audit chain."
        confirmLabel="Reset Workspace"
        isLoading={isResetting}
        onConfirm={handleResetDemo}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
