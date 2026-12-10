import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { POST as registerPost } from "../src/app/api/auth/register/route";
import { POST as loginPost } from "../src/app/api/auth/login/route";
import { PATCH as updateMePatch } from "../src/app/api/auth/me/route";
import { GET as trackArnGet } from "../src/app/api/applications/track/route";
import {
  POST as bookSlotPost,
  DELETE as cancelSlotDelete,
} from "../src/app/api/applications/[id]/appointment/route";
import { POST as policeCasePost } from "../src/app/api/applications/[id]/police-case/route";

describe("Account Settings, PII-Safe ARN Tracking, PSK Cancel & Police Case Progression", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("updates citizen profile and rotates password only with valid current password", async () => {
    const regRes = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Arjun Nair",
          email: "arjun.nair@example.com",
          phone: "+91 98450 12345",
          password: "InitialPassword1!",
        }),
      }),
      {}
    );
    const cookie = regRes.headers.get("Set-Cookie")!.split(";")[0];

    // Wrong currentPassword rejected (403)
    const badRotate = await updateMePatch(
      new Request("http://localhost:3000/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          currentPassword: "WrongPassword",
          newPassword: "UpdatedPassword2!",
        }),
      }),
      {}
    );
    expect(badRotate.status).toBe(403);

    // Valid name update + password rotation
    const goodUpdate = await updateMePatch(
      new Request("http://localhost:3000/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          fullName: "Arjun K Nair",
          currentPassword: "InitialPassword1!",
          newPassword: "UpdatedPassword2!",
        }),
      }),
      {}
    );
    expect(goodUpdate.status).toBe(200);
    const updatedJson = await goodUpdate.json();
    expect(updatedJson.user.fullName).toBe("Arjun K Nair");

    // Login succeeds with rotated password
    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "arjun.nair@example.com",
          password: "UpdatedPassword2!",
        }),
      }),
      {}
    );
    expect(loginRes.status).toBe(200);
  });

  it("serves PII-safe status snapshot on /api/applications/track when ARN + DOB match", async () => {
    // Mismatched DOB denied (403)
    const badDob = await trackArnGet(
      new Request(
        "http://localhost:3000/api/applications/track?arn=APP-2026-88192&dob=1990-01-01"
      ),
      {}
    );
    expect(badDob.status).toBe(403);

    // Matching ARN + DOB returns status snapshot with masked name and zero raw PII
    const ok = await trackArnGet(
      new Request(
        "http://localhost:3000/api/applications/track?arn=APP-2026-88192&dob=1995-08-15"
      ),
      {}
    );
    const json = await ok.json();
    expect(ok.status).toBe(200);
    expect(json.data.id).toBe("APP-2026-88192");
    expect(json.data.applicantMasked).toBe("R**** S****");
    expect(json.data.aadhaarNumberMasked).toBeUndefined();
    expect(json.data.profile).toBeUndefined();
  });

  it("cancels active PSK appointment via DELETE and advances police case status with RBAC", async () => {
    const appId = "APP-2026-88192";

    // Cancel existing seeded appointment
    const cancelRes = await cancelSlotDelete(
      new Request(`http://localhost:3000/api/applications/${appId}/appointment`, {
        method: "DELETE",
      }),
      { params: { id: appId } }
    );
    const cancelJson = await cancelRes.json();
    expect(cancelRes.status).toBe(200);
    expect(cancelJson.data.application.appointment.status).toBe("CANCELLED");

    // Re-book works cleanly
    const bookRes = await bookSlotPost(
      new Request(`http://localhost:3000/api/applications/${appId}/appointment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pskCenter: "PSK Herald House, ITO, New Delhi",
          slotDate: "2026-12-18",
          slotTime: "11:30 AM - 12:00 PM",
        }),
      }),
      { params: { id: appId } }
    );
    expect(bookRes.status).toBe(201);

    // Move app cleanly to POLICE_VERIFICATION_SIMULATED
    db.transitionStatus(appId, "UNDER_OPERATOR_REVIEW", "OPERATOR", "op_402", "Vikram", "Opening");
    db.transitionStatus(appId, "APPROVED", "OPERATOR", "op_402", "Vikram", "Approved for dispatch");
    db.transitionStatus(
      appId,
      "POLICE_VERIFICATION_SIMULATED",
      "OPERATOR",
      "op_402",
      "Vikram",
      "Triggered local PS check"
    );

    // Applicant blocked from updating Police Case (403)
    const forbidden = await policeCasePost(
      new Request(`http://localhost:3000/api/applications/${appId}/police-case`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-actor-role": "APPLICANT" },
        body: JSON.stringify({ status: "CLEAR_SIMULATED" }),
      }),
      { params: { id: appId } }
    );
    expect(forbidden.status).toBe(403);

    // Operator clears Police Verification Case cleanly (200)
    const cleared = await policeCasePost(
      new Request(`http://localhost:3000/api/applications/${appId}/police-case`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-actor-role": "OPERATOR" },
        body: JSON.stringify({ status: "CLEAR_SIMULATED", notes: "Address verified cleanly" }),
      }),
      { params: { id: appId } }
    );
    const clearedJson = await cleared.json();
    expect(cleared.status).toBe(200);
    expect(clearedJson.data.policeVerification.status).toBe("CLEAR_SIMULATED");
    expect(db.verifyAuditChain().isChainIntact).toBe(true);
  });
});
