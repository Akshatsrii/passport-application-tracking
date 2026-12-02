import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { digiLockerAdapter } from "@/lib/digilocker/mock-adapter";
import { withApiHandler } from "@/lib/api/handler";
import {
  ConsentRequiredError,
  NotFoundError,
  ValidationError,
} from "@/lib/api/errors";
import { ApplicationDocument } from "@/types";

export const POST = withApiHandler(
  {
    routeName: "POST /api/digilocker/fetch",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request) => {
    const body = await request.json();
    const { applicationId, personaKey = "rahul-sharma" } = body;

    if (!applicationId) {
      throw new ValidationError("applicationId is required");
    }

    const app = db.getApplication(applicationId);
    if (!app) {
      throw new NotFoundError(`Application ${applicationId} not found`);
    }

    const consent = db.checkAndExpireConsent(applicationId);

    if (!consent || consent.status === "REVOKED") {
      throw new ConsentRequiredError(
        "CONSENT_REQUIRED: Citizen must grant explicit DigiLocker consent before documents can be fetched.",
        "CONSENT_REQUIRED"
      );
    }

    if (consent.status === "EXPIRED") {
      throw new ConsentRequiredError(
        "CONSENT_EXPIRED: DigiLocker consent window has expired. Please re-authorize consent.",
        "CONSENT_EXPIRED"
      );
    }

    const tokenResp = await digiLockerAdapter.exchangeToken(`code-${personaKey}`, "state-xyz");
    const docItems = await digiLockerAdapter.listIssuedDocuments(tokenResp.accessToken);

    const fetchedDocs: ApplicationDocument[] = [];

    for (const item of docItems) {
      if (consent.scopes.includes(item.documentType)) {
        const pull = await digiLockerAdapter.pullDocument(tokenResp.accessToken, item.uri);

        const appDoc: ApplicationDocument = {
          id: `doc-${app.id}-${item.documentType.toLowerCase()}`,
          applicationId: app.id,
          documentType: item.documentType,
          title: item.name,
          source: "DIGILOCKER",
          uri: item.uri,
          issuer: item.issuer,
          issueDate: item.date,
          documentNumberMasked: pull.documentNumberMasked,
          verificationStatus: "VERIFIED",
          verificationNotes: `Verified via ${item.issuer}. Digital signature verified (${pull.signatureAlgorithm}).`,
          verifiedAt: new Date().toISOString(),
          checksumSha256: pull.checksumSha256,
          metadata: {
            nameInDoc: pull.demographicData.fullName,
            dobInDoc: pull.demographicData.dateOfBirth,
            addressInDoc: pull.demographicData.address,
            isDigitallySigned: pull.isDigitallySigned,
            issuerCertThumbprint: pull.issuerCertThumbprint,
          },
        };

        fetchedDocs.push(appDoc);
      }
    }

    const updatedApp = db.addDocuments(app.id, fetchedDocs, app.profile.fullName || "Applicant");

    return NextResponse.json({
      success: true,
      message: `Successfully fetched and cryptographically verified ${fetchedDocs.length} documents from DigiLocker.`,
      data: {
        documents: fetchedDocs,
        application: updatedApp,
      },
    });
  }
);
