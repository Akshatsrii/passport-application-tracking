import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/audit-logs" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const applicationId = searchParams.get("applicationId") || undefined;
    const session = getSessionFromRequest(request);

    const allLogs = db.getAuditLogs();
    const integrity = db.verifyAuditChain(allLogs);

    let logs = applicationId
      ? allLogs.filter((l) => l.applicationId === applicationId)
      : allLogs;

    if (session && session.role === "APPLICANT") {
      const ownAppIds = new Set(
        db
          .getApplications()
          .filter((a) => a.applicantId === session.id)
          .map((a) => a.id)
      );
      logs = logs.filter(
        (l) => (l.applicationId && ownAppIds.has(l.applicationId)) || l.actorId === session.id
      );
    }

    return NextResponse.json({
      success: true,
      count: logs.length,
      integrity,
      data: [...logs].reverse(),
    });
  }
);
