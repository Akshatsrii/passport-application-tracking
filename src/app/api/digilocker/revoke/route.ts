import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { digiLockerAdapter } from "@/lib/digilocker/mock-adapter";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError, ValidationError } from "@/lib/api/errors";

export const POST = withApiHandler(
  {
    routeName: "POST /api/digilocker/revoke",
    isMutation: true,
  },
  async (request) => {
    const body = await request.json();
    const { applicationId } = body;

    if (!applicationId) {
      throw new ValidationError("applicationId is required");
    }

    const app = db.getApplication(applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${applicationId} not found`);
    }

    await digiLockerAdapter.revokeConsent("token", app.applicantId);
    const updated = db.revokeConsent(applicationId, app.profile.fullName || "Applicant");

    return NextResponse.json({
      success: true,
      message: "DigiLocker consent has been successfully revoked and logged in the immutable audit trail.",
      data: updated,
    });
  }
);
