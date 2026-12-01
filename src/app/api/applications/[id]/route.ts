import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getAllowedTransitions } from "@/lib/state-machine/transitions";
import { UpdateProfileSchema } from "@/lib/validations";
import { maskAadhaar } from "@/lib/utils/crypto";
import { ActorRole } from "@/types";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const { searchParams } = new URL(request.url);
    const role = (searchParams.get("role") as ActorRole) || "APPLICANT";

    const app = db.getApplication(id);
    if (!app) {
      return NextResponse.json({ success: false, error: `Application ${id} not found.` }, { status: 404 });
    }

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
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();
    const validated = UpdateProfileSchema.parse(body);

    const app = db.getApplication(id);
    if (!app) {
      return NextResponse.json({ success: false, error: `Application ${id} not found.` }, { status: 404 });
    }

    if (
      app.status !== "DRAFT" &&
      app.status !== "DOCUMENTS_PENDING" &&
      app.status !== "ADDITIONAL_INFO_REQUESTED"
    ) {
      return NextResponse.json(
        { success: false, error: `Profile cannot be edited when application is in '${app.status}' status.` },
        { status: 400 }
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
  } catch (err: any) {
    const errorMsg = Array.isArray(err?.errors)
      ? err.errors.map((e: any) => `${e.path?.join(".")}: ${e.message}`).join("; ")
      : err.message || "Profile update failed";
    return NextResponse.json({ success: false, error: errorMsg }, { status: 400 });
  }
}
