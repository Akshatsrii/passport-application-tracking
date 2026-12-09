import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getAllowedTransitions } from "@/lib/state-machine/transitions";
import { UpdateProfileSchema } from "@/lib/validations";
import { maskAadhaar } from "@/lib/utils/crypto";
import { withApiHandler } from "@/lib/api/handler";
import { assertApplicationAccess, extractActorContext } from "@/lib/api/auth";
import { IllegalTransitionError, NotFoundError } from "@/lib/api/errors";
import { ActorRole } from "@/types";

export const GET = withApiHandler<{ params: { id: string } }>(
  { routeName: "GET /api/applications/[id]" },
  async (request, { params }) => {
    const { id } = params;
    const { searchParams } = new URL(request.url);
    const role = (searchParams.get("role") as ActorRole) || "APPLICANT";

    const app = db.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    assertApplicationAccess(request, app);

    db.checkAndExpireConsent(id);
    const allowedTransitions = getAllowedTransitions(app, role);
    const auditLogs = db.getAuditLogs(id).reverse();

    return NextResponse.json({
      success: true,
      data: {
        ...app,
        allowedTransitions,
        auditLogs,
      },
    });
  }
);

export const PATCH = withApiHandler<{ params: { id: string } }>(
  { routeName: "PATCH /api/applications/[id]", isMutation: true },
  async (request, { params }) => {
    const { id } = params;
    const body = await request.json();
    const validated = UpdateProfileSchema.parse(body);

    const app = db.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    assertApplicationAccess(request, app);

    if (
      app.status !== "DRAFT" &&
      app.status !== "DOCUMENTS_PENDING" &&
      app.status !== "ADDITIONAL_INFO_REQUESTED"
    ) {
      throw new IllegalTransitionError(
        `Profile cannot be edited when application is in '${app.status}' status.`
      );
    }

    const incomingProfile = validated.profile || {};
    const maskedAadhaar = incomingProfile.aadhaarNumberMasked
      ? incomingProfile.aadhaarNumberMasked.startsWith("XXXX-XXXX-")
        ? incomingProfile.aadhaarNumberMasked
        : maskAadhaar(incomingProfile.aadhaarNumberMasked)
      : app.profile.aadhaarNumberMasked;

    const mergedProfile = {
      ...app.profile,
      ...incomingProfile,
      aadhaarNumberMasked: maskedAadhaar,
      permanentAddress: {
        ...app.profile.permanentAddress,
        ...(incomingProfile.permanentAddress || {}),
      },
      emergencyContact: {
        ...app.profile.emergencyContact,
        ...(incomingProfile.emergencyContact || {}),
      },
    };

    const updated = db.updateApplication(id, {
      ...(validated.serviceType ? { serviceType: validated.serviceType } : {}),
      ...(validated.bookletType ? { bookletType: validated.bookletType } : {}),
      ...(validated.rpoLocation ? { rpoLocation: validated.rpoLocation } : {}),
      profile: mergedProfile,
    });

    db.appendAuditLog({
      applicationId: id,
      actorRole: "APPLICANT",
      actorId: app.applicantId,
      actorName: mergedProfile.fullName,
      action: "PROFILE_UPDATED",
      details: { updatedFields: Object.keys(incomingProfile) },
      ipAddress: "127.0.0.1",
    });

    return NextResponse.json({ success: true, data: updated });
  }
);

export const DELETE = withApiHandler<{ params: { id: string } }>(
  { routeName: "DELETE /api/applications/[id]", isMutation: true },
  async (request, { params }) => {
    const { id } = params;
    const app = db.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    assertApplicationAccess(request, app);

    const actorCtx = extractActorContext(request, "APPLICANT");
    db.deleteDraftApplication(id, actorCtx.actorName, actorCtx.actorId);

    return NextResponse.json({
      success: true,
      message: `Unsubmitted application ${id} deleted.`,
    });
  }
);
