import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { idempotencyStore } from "../src/lib/api/idempotency";
import {
  computeNameSimilarity,
  runAiVerificationAgent,
} from "../src/lib/ai/verification-agent";
import { POST as createAppPost } from "../src/app/api/applications/route";
import { POST as consentPost } from "../src/app/api/digilocker/consent/route";
import { POST as fetchPost } from "../src/app/api/digilocker/fetch/route";
import { POST as aiVerifyPost } from "../src/app/api/applications/[id]/ai-verify/route";

describe("AI Verification Agent & Dynamic Citizen DigiLocker Flow", () => {
  beforeEach(() => {
    db.resetToSeed();
    idempotencyStore.clear();
  });

  afterAll(() => {
    db.resetToSeed();
    idempotencyStore.clear();
  });

  it("computes Indian customary middle-name expansion similarity accurately", () => {
    const exact = computeNameSimilarity("Rahul Sharma", "Rahul Sharma");
    expect(exact.score).toBe(100);
    expect(exact.isSubsetExpansion).toBe(false);

    const middleExp = computeNameSimilarity("Priya Patel", "Priya Kishorebhai Patel");
    expect(middleExp.isSubsetExpansion).toBe(true);
    expect(middleExp.score).toBeGreaterThanOrEqual(84);

    const mismatch = computeNameSimilarity("Rahul Sharma", "Vikram Singhania");
    expect(mismatch.isSubsetExpansion).toBe(false);
    expect(mismatch.score).toBeLessThan(50);
  });

  it("verifies a brand-new custom user dynamically via DigiLocker and runs AI Agent automatically", async () => {
    // 1. User creates their own application
    const createReq = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceType: "FRESH_NORMAL",
        bookletType: "36_PAGES",
        rpoLocation: "RPO Bengaluru (Koramangala)",
        profile: {
          fullName: "Akshat Srivastava",
          dateOfBirth: "1999-04-18",
          gender: "MALE",
          placeOfBirth: "Lucknow",
          maritalStatus: "SINGLE",
          employmentType: "PRIVATE",
          email: "akshat@example.com",
          phone: "+91 98123 45670",
          aadhaarNumberMasked: "776655443322",
          permanentAddress: {
            street: "22 Indiranagar 100ft Road",
            city: "Bengaluru",
            state: "Karnataka",
            pincode: "560038",
            policeStation: "Indiranagar Police Station",
          },
          emergencyContact: {
            name: "Rajesh Srivastava",
            relationship: "Father",
            phone: "+91 98123 00001",
          },
        },
      }),
    });
    const createRes = await createAppPost(createReq, {});
    const created = await createRes.json();
    expect(createRes.status).toBe(201);
    const appId = created.data.id;

    // 2. Grant DigiLocker Consent
    const consentRes = await consentPost(
      new Request("http://localhost:3000/api/digilocker/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: appId,
          citizenAadhaarMasked: created.data.profile.aadhaarNumberMasked,
          purpose: "Passport Verification KYC",
          scopes: ["AADHAAR", "CLASS_X_CERTIFICATE", "PAN_CARD", "ELECTRICITY_BILL"],
          personaKey: "current-applicant",
        }),
      }),
      {}
    );
    expect(consentRes.status).toBe(200);

    // 3. Fetch dynamic verified docs tailored to Akshat Srivastava + auto AI Agent
    const fetchRes = await fetchPost(
      new Request("http://localhost:3000/api/digilocker/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: appId,
          personaKey: "current-applicant",
        }),
      }),
      {}
    );
    const fetchJson = await fetchRes.json();

    expect(fetchRes.status).toBe(200);
    expect(fetchJson.data.documents).toHaveLength(4);
    expect(fetchJson.data.documents[0].metadata.nameInDoc).toBe("Akshat Srivastava");
    expect(fetchJson.data.aiReport.overallVerdict).toBe("AUTO_RECOMMEND_APPROVE");
    expect(fetchJson.data.aiReport.riskLevel).toBe("LOW");
    expect(fetchJson.data.aiReport.confidenceScore).toBeGreaterThanOrEqual(95);
    expect(db.verifyAuditChain().isChainIntact).toBe(true);
  });

  it("flags customary name variation as MEDIUM risk with RECOMMEND_MANUAL_CHECK via /ai-verify", async () => {
    const appId = "APP-2026-44120"; // Priya Patel
    await consentPost(
      new Request("http://localhost:3000/api/digilocker/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: appId,
          citizenAadhaarMasked: "XXXX-XXXX-4412",
          purpose: "Passport KYC",
          scopes: ["AADHAAR", "CLASS_X_CERTIFICATE"],
          personaKey: "priya-patel",
        }),
      }),
      {}
    );

    await fetchPost(
      new Request("http://localhost:3000/api/digilocker/fetch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: appId,
          personaKey: "priya-patel",
        }),
      }),
      {}
    );

    const aiRes = await aiVerifyPost(
      new Request(`http://localhost:3000/api/applications/${appId}/ai-verify`, {
        method: "POST",
      }),
      { params: { id: appId } }
    );
    const aiJson = await aiRes.json();
    expect(aiRes.status).toBe(200);
    expect(aiJson.data.report.overallVerdict).toBe("RECOMMEND_MANUAL_CHECK");
    expect(aiJson.data.report.riskLevel).toBe("MEDIUM");
    expect(aiJson.data.report.suggestedOperatorRemarks).toContain("Approved");
  });

  it("marks incomplete applications as INCOMPLETE_BUNDLE / HIGH risk", () => {
    const priya = db.getApplication("APP-2026-44120")!;
    const report = runAiVerificationAgent(priya);
    expect(report.overallVerdict).toBe("INCOMPLETE_BUNDLE");
    expect(report.riskLevel).toBe("HIGH");
  });
});
