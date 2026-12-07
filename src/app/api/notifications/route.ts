import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";
import { ValidationError } from "@/lib/api/errors";

export const GET = withApiHandler(
  { routeName: "GET /api/notifications" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const applicationId = searchParams.get("applicationId") || undefined;
    const session = getSessionFromRequest(request);

    let notifs = db.getNotifications(applicationId);
    if (session && session.role === "APPLICANT") {
      const ownAppIds = new Set(
        db
          .getApplications()
          .filter((a) => a.applicantId === session.id)
          .map((a) => a.id)
      );
      notifs = notifs.filter((n) => ownAppIds.has(n.applicationId));
    }

    return NextResponse.json({ success: true, count: notifs.length, data: notifs });
  }
);

export const PATCH = withApiHandler(
  { routeName: "PATCH /api/notifications", isMutation: true },
  async (request) => {
    const body = await request.json();
    const { id, markAll } = body;

    if (markAll) {
      const updatedCount = db.markAllNotificationsRead();
      return NextResponse.json({
        success: true,
        message: `Marked ${updatedCount} notifications as read.`,
        updatedCount,
      });
    }

    if (!id) {
      throw new ValidationError("Notification id or markAll flag is required");
    }

    db.markNotificationRead(id);
    return NextResponse.json({
      success: true,
      message: `Notification ${id} marked as read.`,
    });
  }
);
