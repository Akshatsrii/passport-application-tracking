import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { idempotencyStore } from "../src/lib/api/idempotency";
import { mutationRateLimiter, queryRateLimiter } from "../src/lib/api/rate-limiter";
import { GET as healthGet } from "../src/app/api/health/route";
import { POST as createAppPost } from "../src/app/api/applications/route";
import { POST as consentPost } from "../src/app/api/digilocker/consent/route";
import { POST as fetchDocsPost } from "../src/app/api/digilocker/fetch/route";
import { POST as reviewPost } from "../src/app/api/operator/review/route";
import { PATCH as notificationsPatch } from "../src/app/api/notifications/route";

describe("FAANG-Grade API Resilience, Idempotency, RBAC & Consent Expiry", () => {
  beforeEach(() => {
    db.resetToSeed();
    idempotencyStore.clear();
    mutationRateLimiter.reset();
    queryRateLimiter.reset();
  });

  afterAll(() => {
    db.resetToSeed();
    idempotencyStore.clear();
  });

  it("returns observability headers and healthy status from GET /api/health", async () => {
    const req = new Request("http://localhost:3000/api/health", { method: "GET" });
    const res = await healthGet(req, {});
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.status).toBe("HEALTHY");
    expect(json.services.auditLedger.isChainIntact).toBe(true);
    expect(res.headers.get("x-request-id")).toMatch(/^req_/);
    expect(res.headers.get("x-ratelimit-limit")).toBeDefined();
    expect(res.headers.get("x-response-time-ms")).toBeDefined();
  });

  it("enforces Idempotency-Key replay and masks raw Aadhaar on POST /api/applications", async () => {
    const payload = {
      serviceType: "FRESH_NORMAL",
      bookletType: "36_PAGES",
      rpoLocation: "RPO Delhi (R.K. Puram)",
      profile: {
        fullName: "Aarav Mehta",
        dateOfBirth: "1994-03-10",
        gender: "MALE",
        placeOfBirth: "Jaipur",
        maritalStatus: "SINGLE",
        employmentType: "PRIVATE",
        email: "aarav.mehta@example.com",
        phone: "+91 99887 76655",
        aadhaarNumberMasked: "432187659901", // raw 12 digits supplied
        permanentAddress: {
          street: "12 MI Road",
          city: "Jaipur",
          state: "Rajasthan",
          pincode: "302001",
          policeStation: "Vidhayakpuri PS",
        },
        emergencyContact: {
          name: "Sanjay Mehta",
          relationship: "Father",
          phone: "+91 99887 11223",
        },
      },
    };

    const req1 = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "idempotency-key": "idem-create-aarav-001",
      },
      body: JSON.stringify(payload),
    });

    const res1 = await createAppPost(req1, {});
    const json1 = await res1.json();

    expect(res1.status).toBe(201);
    expect(json1.data.profile.aadhaarNumberMasked).toBe("XXXX-XXXX-9901");
    expect(res1.headers.get("x-idempotent-replay")).toBeNull();

    // Retry with identical Idempotency-Key -> must replay same ARN without creating a duplicate
    const req2 = new Request("http://localhost:3000/api/applications", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "idempotency-key": "idem-create-aarav-001",
      },
      body: JSON.stringify(payload),
    });

    const res2 = await createAppPost(req2, {});
    const json2 = await res2.json();

    expect(res2.status).toBe(201);
    expect(res2.headers.get("x-idempotent-replay")).toBe("true");
    expect(json2.data.id).toBe(json1.data.id);
    expect(db.getApplications().length).toBe(3); // Seed had 2 + 1 newly created
  });

  it("blocks applicant role from calling operator review endpoint (RBAC 403) and keeps review state atomic", async () => {
    const req = new Request("http://localhost:3000/api/operator/review", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-actor-role": "APPLICANT",
      },
      body: JSON.stringify({
        applicationId: "APP-2026-88192",
        operatorId: "usr_rahul_991",
        operatorName: "Rahul Sharma",
        decision: "APPROVED",
        remarks: "Trying to self-approve via API",
      }),
    });

    const res = await reviewPost(req, {});
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.code).toBe("FORBIDDEN_ROLE");
    expect(db.getApplication("APP-2026-88192")?.status).toBe("SUBMITTED");
    expect(db.getApplication("APP-2026-88192")?.operatorReviews).toHaveLength(0);
  });

  it("automatically expires stale consent artifacts and returns 403 CONSENT_EXPIRED on fetch", async () => {
    const appId = "APP-2026-44120";
    db.setConsent(
      appId,
      {
        id: "cst-expired-1",
        applicationId: appId,
        citizenAadhaarMasked: "XXXX-XXXX-4412",
        purpose: "Passport KYC",
        scopes: ["AADHAAR"],
        validityMinutes: 1,
        grantedAt: "2026-01-01T00:00:00Z",
        expiresAt: "2026-01-01T00:01:00Z", // in the past
        status: "ACTIVE",
        ipAddress: "127.0.0.1",
        consentSignature: "0".repeat(64),
      },
      "Priya Patel"
    );

    const req = new Request("http://localhost:3000/api/digilocker/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId: appId, personaKey: "priya-patel" }),
    });

    const res = await fetchDocsPost(req, {});
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.code).toBe("CONSENT_EXPIRED");
    expect(db.getApplication(appId)?.consent?.status).toBe("EXPIRED");
  });

  it("maps DigiLocker fault-injection modes to 403 CONSENT_DENIED and 503 UPSTREAM_GATEWAY_UNAVAILABLE", async () => {
    const deniedReq = new Request("http://localhost:3000/api/digilocker/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: "APP-2026-44120",
        citizenAadhaarMasked: "XXXX-XXXX-4412",
        purpose: "Passport KYC",
        scopes: ["AADHAAR"],
        simulateError: "CONSENT_DENIED",
      }),
    });
    const deniedRes = await consentPost(deniedReq, {});
    const deniedJson = await deniedRes.json();
    expect(deniedRes.status).toBe(403);
    expect(deniedJson.code).toBe("DIGILOCKER_AUTH_DENIED");

    const timeoutReq = new Request("http://localhost:3000/api/digilocker/consent", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId: "APP-2026-44120",
        citizenAadhaarMasked: "XXXX-XXXX-4412",
        purpose: "Passport KYC",
        scopes: ["AADHAAR"],
        simulateError: "GATEWAY_TIMEOUT",
      }),
    });
    const timeoutRes = await consentPost(timeoutReq, {});
    const timeoutJson = await timeoutRes.json();
    expect(timeoutRes.status).toBe(503);
    expect(timeoutJson.code).toBe("UPSTREAM_GATEWAY_UNAVAILABLE");
  });

  it("marks all notifications read via PATCH /api/notifications", async () => {
    const req = new Request("http://localhost:3000/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    const res = await notificationsPatch(req, {});
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(db.getNotifications().every((n) => n.read)).toBe(true);
  });
});
