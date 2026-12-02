import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/stats" },
  async () => {
    const apps = db.getApplications();
    const logs = db.getAuditLogs();
    const integrity = db.verifyAuditChain(logs);
    const notifications = db.getNotifications();

    const stats = {
      totalApplications: apps.length,
      pendingDocuments: apps.filter(
        (a) =>
          a.status === "DRAFT" ||
          a.status === "DOCUMENTS_PENDING" ||
          a.status === "CONSENT_GRANTED"
      ).length,
      awaitingReview: apps.filter(
        (a) =>
          a.status === "SUBMITTED" ||
          a.status === "UNDER_OPERATOR_REVIEW" ||
          a.status === "ADDITIONAL_INFO_REQUESTED"
      ).length,
      approvedOrFulfilling: apps.filter((a) =>
        [
          "APPROVED",
          "POLICE_VERIFICATION_SIMULATED",
          "PASSPORT_PRINTED_SIMULATED",
          "DISPATCHED_SIMULATED",
        ].includes(a.status)
      ).length,
      flaggedCases: apps.filter(
        (a) =>
          a.flags.hasNameMismatch ||
          a.flags.hasDobMismatch ||
          a.flags.requiresManualVerification
      ).length,
      activeConsents: apps.filter((a) => a.consent?.status === "ACTIVE").length,
      auditLogsCount: logs.length,
      auditChainIntact: integrity.isChainIntact,
      unreadNotifications: notifications.filter((n) => !n.read).length,
    };

    return NextResponse.json({ success: true, data: stats });
  }
);
