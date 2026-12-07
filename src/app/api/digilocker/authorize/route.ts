import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getDigiLockerConfig } from "@/lib/integrations/config";
import { liveMeriPehchaanAdapter } from "@/lib/digilocker/live-adapter";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError, ValidationError } from "@/lib/api/errors";
import { DocumentType } from "@/types";

export const POST = withApiHandler(
  { routeName: "POST /api/digilocker/authorize", isMutation: true },
  async (request) => {
    const body = await request.json();
    const applicationId = body?.applicationId as string | undefined;
    const scopes = (body?.scopes as DocumentType[] | undefined) || [
      "AADHAAR",
      "CLASS_X_CERTIFICATE",
      "PAN_CARD",
    ];

    if (!applicationId) {
      throw new ValidationError("applicationId is required");
    }

    const app = db.getApplication(applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${applicationId} not found.`);
    }

    const cfg = getDigiLockerConfig();
    if (!cfg.isConfigured) {
      return NextResponse.json({
        success: true,
        data: {
          mode: "SANDBOX_ADAPTER",
          authorizeUrl: null,
          message:
            "DIGILOCKER_CLIENT_ID and DIGILOCKER_CLIENT_SECRET are not set in .env.local. Proceeding via consent sandbox adapter.",
        },
      });
    }

    const state = `${app.id}.${crypto.randomBytes(12).toString("hex")}`;
    const result = await liveMeriPehchaanAdapter.initiateConsent({
      applicationId: app.id,
      citizenAadhaarMasked: app.profile.aadhaarNumberMasked,
      scopes,
      purpose: "Passport Application Identity & Eligibility KYC",
      state,
      redirectUri: cfg.redirectUri,
    });

    return NextResponse.json({
      success: true,
      data: {
        mode: "LIVE_MERIPEHCHAAN",
        authorizeUrl: result.consentUrl,
        state: result.state,
      },
    });
  }
);
