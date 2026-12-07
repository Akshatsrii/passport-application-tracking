import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "../src/lib/db/store";
import { calculateDistanceKm } from "../src/lib/geo/service";
import { POST as registerPost } from "../src/app/api/auth/register/route";
import { POST as loginPost } from "../src/app/api/auth/login/route";
import { GET as meGet } from "../src/app/api/auth/me/route";
import { GET as appsGet, POST as appsPost } from "../src/app/api/applications/route";
import { POST as verifyLocationPost } from "../src/app/api/applications/[id]/verify-location/route";

describe("Authentication, Session Isolation & Map Police Station Geo-Verification", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("registers a new citizen, sets signed HTTP-only cookie, and isolates them from seed applications", async () => {
    const regReq = new Request("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Rohan Kulkarni",
        email: "rohan.k@example.com",
        phone: "+91 98220 11223",
        password: "Password@123",
      }),
    });

    const regRes = await registerPost(regReq, {});
    const regJson = await regRes.json();

    expect(regRes.status).toBe(201);
    expect(regJson.success).toBe(true);
    expect(regJson.user.role).toBe("APPLICANT");

    const setCookie = regRes.headers.get("Set-Cookie");
    expect(setCookie).toContain("pp_session=");
    const cookiePair = setCookie!.split(";")[0];

    // Confirm /api/auth/me reads signed session cookie
    const meRes = await meGet(
      new Request("http://localhost:3000/api/auth/me", {
        headers: { cookie: cookiePair },
      }),
      {}
    );
    const meJson = await meRes.json();
    expect(meJson.user.email).toBe("rohan.k@example.com");

    // Signed-in citizen sees ZERO seed applications (no Priya Patel / Rahul Sharma leakage)
    const appsRes = await appsGet(
      new Request("http://localhost:3000/api/applications", {
        headers: { cookie: cookiePair },
      }),
      {}
    );
    const appsJson = await appsRes.json();
    expect(appsJson.success).toBe(true);
    expect(appsJson.data).toHaveLength(0);

    // Reject wrong password on login
    const badLoginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "rohan.k@example.com", password: "wrong-password" }),
      }),
      {}
    );
    expect(badLoginRes.status).toBe(401);
  });

  it("computes Haversine distance accurately and verifies map-pinned residence & police station", async () => {
    // 1. Distance between Connaught Place (28.6315, 77.2167) and Parliament Street PS (~28.6258, 77.2141)
    const km = calculateDistanceKm(28.6315, 77.2167, 28.6258, 77.2141);
    expect(km).toBeGreaterThan(0.5);
    expect(km).toBeLessThan(1.5);

    // 2. Register citizen and create app under their session
    const regRes = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Neha Gupta",
          email: "neha.gupta@example.com",
          phone: "+91 98111 22334",
          password: "SecurePass@99",
        }),
      }),
      {}
    );
    const cookiePair = regRes.headers.get("Set-Cookie")!.split(";")[0];

    const createRes = await appsPost(
      new Request("http://localhost:3000/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: cookiePair },
        body: JSON.stringify({
          serviceType: "FRESH_NORMAL",
          bookletType: "36_PAGES",
          rpoLocation: "RPO Lucknow (Gomti Nagar)",
          profile: {
            fullName: "Neha Gupta",
            dateOfBirth: "1997-06-21",
            gender: "FEMALE",
            placeOfBirth: "Lucknow",
            maritalStatus: "SINGLE",
            employmentType: "PRIVATE",
            email: "neha.gupta@example.com",
            phone: "+91 98111 22334",
            aadhaarNumberMasked: "554433221100",
            permanentAddress: {
              street: "Vibhuti Khand, Gomti Nagar",
              city: "Lucknow",
              state: "Uttar Pradesh",
              pincode: "226010",
              policeStation: "Vibhuti Khand Police Station",
            },
            emergencyContact: {
              name: "Ramesh Gupta",
              relationship: "Father",
              phone: "+91 98111 00000",
            },
          },
        }),
      }),
      {}
    );
    const created = await createRes.json();
    expect(createRes.status).toBe(201);
    const appId = created.data.id;

    // 3. Verify home & police station coordinates via /verify-location
    const geoRes = await verifyLocationPost(
      new Request(`http://localhost:3000/api/applications/${appId}/verify-location`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: cookiePair },
        body: JSON.stringify({
          applicantLat: 26.8606,
          applicantLng: 81.0025,
          formattedAddress: "Vibhuti Khand, Gomti Nagar, Lucknow, Uttar Pradesh 226010",
          street: "Vibhuti Khand",
          city: "Lucknow",
          state: "Uttar Pradesh",
          pincode: "226010",
          policeStationName: "Vibhuti Khand Police Station",
          policeStationAddress: "Gomti Nagar, Lucknow",
          policeStationLat: 26.8651,
          policeStationLng: 81.0072,
          distanceKm: 0.68,
          source: "MAP_PIN",
        }),
      }),
      { params: { id: appId } }
    );
    const geoJson = await geoRes.json();
    expect(geoRes.status).toBe(200);
    expect(geoJson.data.geoVerification.verified).toBe(true);
    expect(geoJson.data.geoVerification.policeStationName).toBe("Vibhuti Khand Police Station");
    expect(db.verifyAuditChain().isChainIntact).toBe(true);
  });
});
