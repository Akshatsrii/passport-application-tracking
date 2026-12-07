import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/stats" },
  async (request) => {
    const session = getSessionFromRequest(request);
    let apps = db.getApplications();
    const allLogs = db.getAuditLogs();
    const integrity = db.verifyAuditChain(allLogs);
    let notifications = db.getNotifications();
    let scopedLogs = allLogs;

    if (session && session.role === "APPLICANT") {
      apps = apps.filter((a) => a.applicantId === session.id);
      const ownAppIds = new Set(apps.map((a) => a.id));
      notifications = notifications.filter((n) => ownAppIds.has(n.applicationId));
      scopedLogs = allLogs.filter(
        (l) => (l.applicationId && ownAppIds.has(l.applicationId)) || l.actorId === session.id
      );
    }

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
      auditLogsCount: scopedLogs.length,
      auditChainIntact: integrity.isChainIntact,
      unreadNotifications: notifications.filter((n) => !n.read).length,
    };

    return NextResponse.json({ success: true, data: stats });
  }
);
