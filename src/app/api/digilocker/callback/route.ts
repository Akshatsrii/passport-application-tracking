import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { getAppBaseUrl } from "@/lib/integrations/config";
import { liveMeriPehchaanAdapter } from "@/lib/digilocker/live-adapter";
import { runAiVerificationAgent } from "@/lib/ai/verification-agent";
import { generateConsentSignature } from "@/lib/utils/crypto";
import { ApplicationDocument, ConsentArtifact } from "@/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state") || "";
  const oauthError = searchParams.get("error");
  const appBaseUrl = getAppBaseUrl();
  const applicationId = state.split(".")[0] || "";

  if (oauthError) {
    if (applicationId && db.getApplication(applicationId)) {
      db.appendAuditLog({
        applicationId,
        actorRole: "APPLICANT",
        actorId: "digilocker_oauth",
        actorName: "MeriPehchaan OAuth",
        action: "DIGILOCKER_CONSENT_DENIED",
        details: { error: oauthError },
        ipAddress: "127.0.0.1",
      });
    }
    return NextResponse.redirect(
      `${appBaseUrl}/?digilockerStatus=denied&appId=${encodeURIComponent(applicationId)}`
    );
  }

  if (!code || !applicationId) {
    return NextResponse.redirect(`${appBaseUrl}/?digilockerStatus=invalid_callback`);
  }

  const app = db.getApplication(applicationId);
  if (!app) {
    return NextResponse.redirect(`${appBaseUrl}/?digilockerStatus=app_not_found`);
  }

  try {
    const tokenResp = await liveMeriPehchaanAdapter.exchangeToken(code, state);
    const issued = await liveMeriPehchaanAdapter.listIssuedDocuments(tokenResp.accessToken);
    const docs: ApplicationDocument[] = [];

    for (const item of issued) {
      const pull = await liveMeriPehchaanAdapter.pullDocument(tokenResp.accessToken, item.uri);
      docs.push({
        id: `doc-${app.id}-${item.documentType.toLowerCase()}`,
        applicationId: app.id,
        documentType: item.documentType,
        title: item.name,
        source: "DIGILOCKER",
        uri: item.uri,
        issuer: pull.issuer,
        issueDate: item.date,
        documentNumberMasked: pull.documentNumberMasked,
        verificationStatus: "VERIFIED",
        verificationNotes: `Verified directly via live MeriPehchaan OAuth (${pull.signatureAlgorithm}).`,
        verifiedAt: new Date().toISOString(),
        checksumSha256: pull.checksumSha256,
        metadata: {
          nameInDoc: pull.demographicData.fullName || tokenResp.citizenName,
          dobInDoc: pull.demographicData.dateOfBirth || app.profile.dateOfBirth,
          addressInDoc: pull.demographicData.address,
          isDigitallySigned: pull.isDigitallySigned,
          issuerCertThumbprint: pull.issuerCertThumbprint,
          rawXmlPreview: pull.rawXmlPreview,
        },
      });
    }

    const grantedAt = new Date().toISOString();
    const consent: ConsentArtifact = {
      id: `cst-live-${Date.now().toString().slice(-6)}`,
      applicationId: app.id,
      citizenAadhaarMasked: app.profile.aadhaarNumberMasked,
      purpose: "Live DigiLocker OAuth KYC Verification",
      scopes: docs.map((d) => d.documentType),
      validityMinutes: 1440,
      grantedAt,
      expiresAt: new Date(Date.now() + 1440 * 60 * 1000).toISOString(),
      status: "ACTIVE",
      ipAddress: "MeriPehchaan OAuth 2.0",
      consentSignature: generateConsentSignature(
        app.id,
        app.profile.aadhaarNumberMasked,
        grantedAt,
        docs.map((d) => d.documentType)
      ),
    };

    db.setConsent(app.id, consent, tokenResp.citizenName || app.profile.fullName);
    const withDocs = db.addDocuments(app.id, docs, tokenResp.citizenName || app.profile.fullName);
    const aiReport = runAiVerificationAgent(withDocs);
    db.saveAiVerification(app.id, aiReport);

    return NextResponse.redirect(
      `${appBaseUrl}/?digilockerStatus=verified&appId=${encodeURIComponent(app.id)}`
    );
  } catch (err: any) {
    return NextResponse.redirect(
      `${appBaseUrl}/?digilockerStatus=error&message=${encodeURIComponent(
        err.message || "OAuth failed"
      )}`
    );
  }
}
