import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError, UnauthorizedRoleError, ValidationError } from "@/lib/api/errors";

function maskNameInitials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .map((part) => (part.length <= 1 ? part : `${part[0]}${"*".repeat(Math.min(4, part.length - 1))}`))
    .join(" ");
}

export const GET = withApiHandler(
  { routeName: "GET /api/applications/track" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const arn = searchParams.get("arn")?.trim().toUpperCase();
    const dob = searchParams.get("dob")?.trim();

    if (!arn) {
      throw new ValidationError("Application Reference Number (arn) is required.");
    }

    const app = db.getApplication(arn);
    if (!app) {
      throw new NotFoundError(`No application found for reference ${arn}.`);
    }

    const session = getSessionFromRequest(request);
    const isOwnerOrOperator =
      session && (session.role === "OPERATOR" || session.id === app.applicantId);

    if (!isOwnerOrOperator) {
      if (!dob || app.profile.dateOfBirth !== dob) {
        throw new UnauthorizedRoleError(
          "Date of Birth does not match this Application Reference Number."
        );
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        id: app.id,
        applicantMasked: maskNameInitials(app.profile.fullName),
        status: app.status,
        serviceType: app.serviceType,
        bookletType: app.bookletType,
        rpoLocation: app.rpoLocation,
        submittedAt: app.submittedAt || null,
        updatedAt: app.updatedAt,
        estimatedCompletionDate: app.estimatedCompletionDate || null,
        trackingNumber: app.trackingNumber || null,
        policeJurisdiction: {
          station: app.profile.permanentAddress.policeStation,
          mapVerified: Boolean(app.geoVerification?.verified),
          caseId: app.policeVerification?.caseId || null,
          caseStatus: app.policeVerification?.status || null,
        },
        appointmentSummary: app.appointment
          ? {
              pskCenter: app.appointment.pskCenter,
              slotDate: app.appointment.slotDate,
              slotTime: app.appointment.slotTime,
              status: app.appointment.status,
            }
          : null,
      },
    });
  }
);
