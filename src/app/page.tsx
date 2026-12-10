"use client";

import React, { useState, useEffect, useCallback } from "react";
import { PassportApplication, NotificationItem, SessionUser } from "@/types";
import { Navbar } from "@/components/layout/Navbar";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { ApplicantPortal } from "@/components/applicant/ApplicantPortal";
import { OperatorDashboard } from "@/components/operator/OperatorDashboard";
import { AuditTrailViewer } from "@/components/audit/AuditTrailViewer";
import { NotificationDrawer } from "@/components/notifications/NotificationDrawer";
import { SpecsViewer } from "@/components/docs/SpecsViewer";
import { NewApplicationModal } from "@/components/applicant/NewApplicationModal";
import { AccountSettingsModal } from "@/components/auth/AccountSettingsModal";
import { TrackArnModal } from "@/components/applicant/TrackArnModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";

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
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<"applicant" | "operator" | "audit" | "docs">("applicant");
  const [applications, setApplications] = useState<PassportApplication[]>([]);
  const [selectedAppId, setSelectedAppId] = useState<string>("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isNewAppOpen, setIsNewAppOpen] = useState<boolean>(false);
  const [isAccountOpen, setIsAccountOpen] = useState<boolean>(false);
  const [isTrackOpen, setIsTrackOpen] = useState<boolean>(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = useCallback(async () => {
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
        if (appData.data.length > 0) {
          setSelectedAppId((prev) =>
            prev && appData.data.some((a: PassportApplication) => a.id === prev)
              ? prev
              : appData.data[0].id
          );
        } else {
          setSelectedAppId("");
        }
      }
      if (notifData.success) {
        setNotifications(notifData.data);
      }
      if (statsData.success) {
        setStats(statsData.data);
      }
    } catch (err) {
      console.error("Failed to load workspace data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (!active) return;
        if (json.success && json.user) {
          setCurrentUser(json.user);
          setActiveTab(json.user.role === "OPERATOR" ? "operator" : "applicant");

          const params = new URLSearchParams(window.location.search);
          const phonepeTxn = params.get("phonepeTxn");
          const digilockerStatus = params.get("digilockerStatus");
          const returnAppId = params.get("appId");

          if (phonepeTxn) {
            try {
              const stRes = await fetch(
                `/api/payments/phonepe/status?merchantTransactionId=${encodeURIComponent(
                  phonepeTxn
                )}&applicationId=${encodeURIComponent(returnAppId || "")}`
              );
              const stJson = await stRes.json();
              if (stJson.success && stJson.data?.paid) {
                showToast({
                  type: "success",
                  title: "PhonePe Payment Verified",
                  description: `Transaction ${stJson.data.providerTransactionId || phonepeTxn} confirmed.`,
                });
              }
            } catch {
              // Status polling fallback
            }
          } else if (digilockerStatus === "verified" && returnAppId) {
            showToast({
              type: "success",
              title: "DigiLocker Records Verified",
              description: `MeriPehchaan OAuth documents linked to ${returnAppId}.`,
            });
          } else if (digilockerStatus === "denied") {
            showToast({
              type: "error",
              title: "DigiLocker Consent Declined",
              description: "No records were retrieved from DigiLocker.",
            });
          }

          if (returnAppId) setSelectedAppId(returnAppId);
          if (phonepeTxn || digilockerStatus) {
            window.history.replaceState({}, "", "/");
          }

          await loadData();
        } else {
          setLoading(false);
        }
      } catch {
        setLoading(false);
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadData, showToast]);

  const handleAuthenticated = async (user: SessionUser) => {
    setCurrentUser(user);
    setActiveTab(user.role === "OPERATOR" ? "operator" : "applicant");
    setLoading(true);
    await loadData();
  };

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setCurrentUser(null);
    setApplications([]);
    setSelectedAppId("");
    setNotifications([]);
    setStats(null);
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      await fetch("/api/seed/reset", { method: "POST" });
      setSelectedAppId("");
      await loadData();
      setIsResetConfirmOpen(false);
      showToast({
        type: "info",
        title: "Workspace Reset",
        description: "Restored verification queue and verified SHA-256 audit ledger.",
      });
    } catch {
      showToast({
        type: "error",
        title: "Reset Failed",
        description: "Could not reset workspace data.",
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

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F9FAFB]">
        <div className="w-6 h-6 border-2 border-[#132B47] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!currentUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const unreadCount = notifications.filter((n) => !n.read).length;
  const reviewQueueCount = applications.filter(
    (a) => a.status === "SUBMITTED" || a.status === "UNDER_OPERATOR_REVIEW"
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F9FAFB] text-neutral-900">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={unreadCount}
        reviewQueueCount={reviewQueueCount}
        onOpenNotifications={() => setIsNotifOpen(true)}
        onOpenNewApp={() => setIsNewAppOpen(true)}
        onResetDemo={() => setIsResetConfirmOpen(true)}
        isResetting={isResetting}
        currentUser={currentUser}
        onSignOut={handleSignOut}
        onOpenAccountSettings={() => setIsAccountOpen(true)}
        onOpenTrackArn={() => setIsTrackOpen(true)}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {loading ? (
          <div className="py-24 text-center space-y-3">
            <div className="w-6 h-6 border-2 border-[#132B47] border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs text-neutral-500">Loading workspace...</p>
          </div>
        ) : (
          <>
            {/* Compact Single-Row Segmented Summary Strip */}
            {stats && (
              <div className="bg-white border border-neutral-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-neutral-200 text-xs">
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-neutral-500">
                    {currentUser.role === "OPERATOR" ? "Queue Applications" : "My Applications"}
                  </span>
                  <span className="font-semibold text-neutral-900 tabular-nums text-sm">
                    {stats.totalApplications}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-neutral-500">In Review</span>
                  <div className="flex items-center gap-2">
                    {stats.flaggedCases > 0 && (
                      <span className="text-[10px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200/80 tabular-nums">
                        {stats.flaggedCases} flagged
                      </span>
                    )}
                    <span className="font-semibold text-neutral-900 tabular-nums text-sm">
                      {stats.awaitingReview}
                    </span>
                  </div>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-neutral-500">Approved &amp; Dispatched</span>
                  <span className="font-semibold text-neutral-900 tabular-nums text-sm">
                    {stats.approvedOrFulfilling}
                  </span>
                </div>

                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-neutral-500">Audit Ledger</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-neutral-900 tabular-nums">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        stats.auditChainIntact ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                    />
                    {stats.auditChainIntact ? "Verified" : "Issue"} ({stats.auditLogsCount})
                  </span>
                </div>
              </div>
            )}

            {activeTab === "applicant" && currentUser.role !== "OPERATOR" && (
              <ApplicantPortal
                applications={applications}
                selectedAppId={selectedAppId}
                onSelectApplication={setSelectedAppId}
                onOpenNewApp={() => setIsNewAppOpen(true)}
                onRefresh={loadData}
                currentUser={currentUser}
              />
            )}

            {activeTab === "operator" && currentUser.role === "OPERATOR" && (
              <OperatorDashboard applications={applications} onRefresh={loadData} />
            )}

            {activeTab === "audit" && <AuditTrailViewer />}

            {activeTab === "docs" && <SpecsViewer />}
          </>
        )}
      </main>

      <footer className="border-t border-neutral-200 py-4 text-xs text-neutral-500 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-neutral-700">
            PassportAssist — Geo-Verified Police Jurisdiction &amp; DigiLocker Workflow
          </span>
          <span className="text-neutral-400">
            Simulated Sandbox • No Real Government Credentials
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
        currentUser={currentUser}
        onCreated={(newApp) => {
          setSelectedAppId(newApp.id);
          setActiveTab("applicant");
          loadData();
        }}
      />

      <AccountSettingsModal
        isOpen={isAccountOpen}
        user={currentUser}
        onClose={() => setIsAccountOpen(false)}
        onUpdated={(updated) => setCurrentUser(updated)}
      />

      <TrackArnModal
        isOpen={isTrackOpen}
        onClose={() => setIsTrackOpen(false)}
        requireDob={currentUser.role !== "OPERATOR"}
      />

      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        title="Reset Review Queue?"
        description="Clears newly created records and restores clean seed queue entries with a verified audit chain."
        confirmLabel="Reset Queue"
        isLoading={isResetting}
        onConfirm={handleResetDemo}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
