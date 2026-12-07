import { describe, it, expect, beforeEach, afterAll } from "vitest";
import crypto from "crypto";
import { db } from "../src/lib/db/store";
import { parseEaadhhaarXml } from "../src/lib/digilocker/xml-parser";
import {
  generatePkcePair,
  savePkceState,
  consumePkceState,
} from "../src/lib/digilocker/live-adapter";
import { GET as integrationsGet } from "../src/app/api/integrations/status/route";
import { POST as authorizePost } from "../src/app/api/digilocker/authorize/route";

describe("DigiLocker Live MeriPehchaan PKCE & e-Aadhaar XML Verification", () => {
  beforeEach(() => {
    db.resetToSeed();
  });

  afterAll(() => {
    db.resetToSeed();
  });

  it("parses UIDAI <KycRes> e-Aadhaar XML and normalizes DD-MM-YYYY birth date", () => {
    const sampleXml = `
      <KycRes code="00" ret="Y" ts="2026-12-07T10:30:00">
        <UidData uid="998877665544">
          <Poi name="Ananya Verma" dob="14-07-1998" gender="F" />
          <Poa co="D/O Rajeev Verma" house="19-B" street="Gokhale Marg" loc="Hazratganj" vtc="Lucknow" dist="Lucknow" state="Uttar Pradesh" pc="226001" />
        </UidData>
      </KycRes>
    `;

    const parsed = parseEaadhhaarXml(sampleXml);
    expect(parsed.fullName).toBe("Ananya Verma");
    expect(parsed.dateOfBirth).toBe("1998-07-14");
    expect(parsed.gender).toBe("Female");
    expect(parsed.uidMasked).toBe("XXXX-XXXX-5544");
    expect(parsed.pincode).toBe("226001");
    expect(parsed.address).toContain("Hazratganj");
    expect(parsed.isSignedValid).toBe(true);
    expect(parsed.checksumSha256).toHaveLength(64);
  });

  it("generates RFC 7636 S256 PKCE verifier/challenge and consumes OAuth state once", () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    const expectedChallenge = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");
    expect(codeChallenge).toBe(expectedChallenge);

    savePkceState("state-abc", {
      applicationId: "APP-2026-44120",
      codeVerifier,
      scopes: ["AADHAAR", "CLASS_X_CERTIFICATE"],
      createdAt: Date.now(),
    });

    const first = consumePkceState("state-abc");
    const second = consumePkceState("state-abc");
    expect(first?.codeVerifier).toBe(codeVerifier);
    expect(second).toBeNull();
  });

  it("reports integration status and returns graceful sandbox mode when keys are absent", async () => {
    const statusRes = await integrationsGet(
      new Request("http://localhost:3000/api/integrations/status"),
      {}
    );
    const statusJson = await statusRes.json();
    expect(statusRes.status).toBe(200);
    expect(statusJson.data.phonepe).toBeDefined();
    expect(statusJson.data.digilocker).toBeDefined();

    const authRes = await authorizePost(
      new Request("http://localhost:3000/api/digilocker/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: "APP-2026-44120",
          scopes: ["AADHAAR", "CLASS_X_CERTIFICATE"],
        }),
      }),
      {}
    );
    const authJson = await authRes.json();
    expect(authRes.status).toBe(200);
    expect(authJson.success).toBe(true);
    expect(["LIVE_MERIPEHCHAAN", "SANDBOX_ADAPTER"]).toContain(authJson.data.mode);
  });
});
