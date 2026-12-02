import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { DigiLockerConsentSchema } from "@/lib/validations";
import { digiLockerAdapter } from "@/lib/digilocker/mock-adapter";
import { generateConsentSignature } from "@/lib/utils/crypto";
import { withApiHandler } from "@/lib/api/handler";
import {
  ConsentRequiredError,
  NotFoundError,
  UpstreamGatewayError,
} from "@/lib/api/errors";
import { ConsentArtifact } from "@/types";

export const POST = withApiHandler(
  {
    routeName: "POST /api/digilocker/consent",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request, _ctx, meta) => {
    const body = await request.json();
    const validated = DigiLockerConsentSchema.parse(body);

    const app = db.getApplication(validated.applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${validated.applicationId} not found.`);
    }

    if (validated.simulateError === "GATEWAY_TIMEOUT") {
      digiLockerAdapter.setSimulateDowntime(true);
      try {
        await digiLockerAdapter.initiateConsent({
          applicationId: app.id,
          citizenAadhaarMasked: validated.citizenAadhaarMasked,
          scopes: validated.scopes,
          purpose: validated.purpose,
          state: "sim-timeout",
          redirectUri: "/callback",
        });
      } catch (err: any) {
        digiLockerAdapter.setSimulateDowntime(false);
        db.appendAuditLog({
          applicationId: app.id,
          actorRole: "DIGILOCKER_MOCK",
          actorId: "digilocker_gateway",
          actorName: "DigiLocker Gateway",
          action: "DIGILOCKER_GATEWAY_TIMEOUT",
          details: { error: err.message, simulated: true, requestId: meta.requestId },
          ipAddress: meta.clientIp,
        });
        throw new UpstreamGatewayError(err.message);
      }
    }

    if (validated.simulateError === "CONSENT_DENIED") {
      db.appendAuditLog({
        applicationId: app.id,
        actorRole: "APPLICANT",
        actorId: app.applicantId,
        actorName: app.profile.fullName || "Applicant",
        action: "DIGILOCKER_CONSENT_DENIED",
        details: {
          reason: "Citizen cancelled or declined authorization in DigiLocker gateway",
          simulated: true,
          requestId: meta.requestId,
        },
        ipAddress: meta.clientIp,
      });
      throw new ConsentRequiredError(
        "DIGILOCKER_AUTH_DENIED: Citizen declined document sharing consent. No documents were fetched.",
        "DIGILOCKER_AUTH_DENIED"
      );
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + validated.validityMinutes * 60 * 1000);
    const grantedAtIso = now.toISOString();

    const signature = generateConsentSignature(
      app.id,
      validated.citizenAadhaarMasked,
      grantedAtIso,
      validated.scopes
    );

    const consent: ConsentArtifact = {
      id: `cst-${app.id}-${Date.now().toString().slice(-6)}`,
      applicationId: app.id,
      citizenAadhaarMasked: validated.citizenAadhaarMasked,
      purpose: validated.purpose,
      scopes: validated.scopes,
      validityMinutes: validated.validityMinutes,
      grantedAt: grantedAtIso,
      expiresAt: expiresAt.toISOString(),
      status: "ACTIVE",
      ipAddress: `${meta.clientIp} (Simulated Citizen Session)`,
      consentSignature: signature,
    };

    const updatedApp = db.setConsent(app.id, consent, app.profile.fullName || "Applicant");

    return NextResponse.json({
      success: true,
      data: {
        consent,
        application: updatedApp,
      },
    });
  }
);
