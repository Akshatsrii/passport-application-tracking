import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { POST as registerPost } from "../src/app/api/auth/register/route";
import { POST as appsPost } from "../src/app/api/applications/route";
import {
  GET as getAppById,
  PATCH as patchAppById,
  DELETE as deleteAppById,
} from "../src/app/api/applications/[id]/route";
import { POST as paymentPost } from "../src/app/api/applications/[id]/payment/route";

describe("Object-Level Security (BOLA) & Draft Withdrawal", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  async function registerAndGetCookie(fullName: string, email: string) {
    const res = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          phone: "+91 98100 00001",
          password: "Password@123",
        }),
      }),
      {}
    );
    return res.headers.get("Set-Cookie")!.split(";")[0];
  }

  it("blocks Citizen B from reading, modifying, paying, or deleting Citizen A's application", async () => {
    const cookieA = await registerAndGetCookie("Citizen One", "citizen1@example.com");
    const cookieB = await registerAndGetCookie("Citizen Two", "citizen2@example.com");

    const createRes = await appsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: cookieA },
        body: JSON.stringify({
          serviceType: "FRESH_NORMAL",
          bookletType: "36_PAGES",
          rpoLocation: "RPO Delhi (R.K. Puram)",
          profile: {
            fullName: "Citizen One",
            dateOfBirth: "1996-02-10",
            gender: "MALE",
            placeOfBirth: "Delhi",
            maritalStatus: "SINGLE",
            employmentType: "PRIVATE",
            email: "citizen1@example.com",
            phone: "+91 98100 00001",
            aadhaarNumberMasked: "XXXX-XXXX-1122",
            permanentAddress: {
              street: "Block C, Lajpat Nagar",
              city: "New Delhi",
              state: "Delhi",
              pincode: "110024",
              policeStation: "Lajpat Nagar PS",
            },
            emergencyContact: {
              name: "Parent One",
              relationship: "Father",
              phone: "+91 98100 00009",
            },
          },
        }),
      }),
      {}
    );
    const appId = (await createRes.json()).data.id;

    // Citizen B attempts GET -> 403
    const getB = await getAppById(
      new Request(`http://localhost:3000/api/applications/${appId}`, {
        headers: { cookie: cookieB },
      }),
      { params: { id: appId } }
    );
    expect(getB.status).toBe(403);

    // Citizen B attempts PATCH -> 403
    const patchB = await patchAppById(
      new Request(`http://localhost:3000/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", cookie: cookieB },
        body: JSON.stringify({ profile: { phone: "+91 99999 00000" } }),
      }),
      { params: { id: appId } }
    );
    expect(patchB.status).toBe(403);

    // Citizen B attempts Payment -> 403
    const payB = await paymentPost(
      new Request(`http://localhost:3000/api/applications/${appId}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: cookieB },
        body: JSON.stringify({ method: "UPI_SIMULATED" }),
      }),
      { params: { id: appId } }
    );
    expect(payB.status).toBe(403);

    // Citizen B attempts DELETE -> 403
    const delB = await deleteAppById(
      new Request(`http://localhost:3000/api/applications/${appId}`, {
        method: "DELETE",
        headers: { cookie: cookieB },
      }),
      { params: { id: appId } }
    );
    expect(delB.status).toBe(403);

    // Citizen A deletes own unsubmitted draft cleanly -> 200
    const delA = await deleteAppById(
      new Request(`http://localhost:3000/api/applications/${appId}`, {
        method: "DELETE",
        headers: { cookie: cookieA },
      }),
      { params: { id: appId } }
    );
    expect(delA.status).toBe(200);
    expect(db.getApplication(appId)).toBeNull();
    expect(db.verifyAuditChain().isChainIntact).toBe(true);
  });

  it("prevents deleting already submitted applications with 409 conflict", async () => {
    const res = await deleteAppById(
      new Request("http://localhost:3000/api/applications/APP-2026-88192", {
        method: "DELETE",
      }),
      { params: { id: "APP-2026-88192" } }
    );
    expect(res.status).toBe(409);
  });
});
