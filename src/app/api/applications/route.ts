import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { CreateApplicationSchema } from "@/lib/validations";
import { maskAadhaar, sha256 } from "@/lib/utils/crypto";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";
import { PassportApplication } from "@/types";

export const GET = withApiHandler(
  { routeName: "GET /api/applications" },
  async (request) => {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const applicantId = searchParams.get("applicantId");
    const q = searchParams.get("q")?.toLowerCase().trim();
    const session = getSessionFromRequest(request);

    let apps = db.getApplications();

    // Authenticated citizens strictly see only their own applications
    if (session && session.role === "APPLICANT") {
      apps = apps.filter((a) => a.applicantId === session.id);
    }

    if (status && status !== "ALL") {
      if (status === "FLAGGED") {
        apps = apps.filter(
          (a) =>
            a.flags.hasNameMismatch ||
            a.flags.hasDobMismatch ||
            a.flags.requiresManualVerification
        );
      } else {
        apps = apps.filter((a) => a.status === status);
      }
    }
    if (applicantId) {
      apps = apps.filter((a) => a.applicantId === applicantId);
    }
    if (q) {
      apps = apps.filter(
        (a) =>
          a.id.toLowerCase().includes(q) ||
          a.profile.fullName.toLowerCase().includes(q) ||
          a.rpoLocation.toLowerCase().includes(q)
      );
    }

    apps.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    return NextResponse.json({ success: true, count: apps.length, data: apps });
  }
);

export const POST = withApiHandler(
  { routeName: "POST /api/applications", isMutation: true, supportIdempotency: true },
  async (request) => {
    const body = await request.json();
    const validated = CreateApplicationSchema.parse(body);
    const session = getSessionFromRequest(request);

    const now = new Date().toISOString();
    const appNumber = Math.floor(10000 + Math.random() * 90000);
    const id = `APP-2026-${appNumber}`;
    const resolvedApplicantId = session ? session.id : validated.applicantId;

    const nameParts = validated.profile.fullName.trim().split(/\s+/);
    const givenName = validated.profile.givenName || nameParts[0] || "";
    const surname = validated.profile.surname || nameParts.slice(1).join(" ") || "";

    const rawAadhaar = validated.profile.aadhaarNumberMasked;
    const maskedAadhaar = rawAadhaar.startsWith("XXXX-XXXX-")
      ? rawAadhaar
      : maskAadhaar(rawAadhaar);

    const geoInput = validated.geoVerification;
    const geoVerification = geoInput
      ? {
          verified: true,
          applicantLat: geoInput.applicantLat,
          applicantLng: geoInput.applicantLng,
          formattedAddress: geoInput.formattedAddress,
          city: geoInput.city,
          state: geoInput.state,
          pincode: geoInput.pincode,
          policeStationName: geoInput.policeStationName,
          policeStationAddress: geoInput.policeStationAddress || geoInput.city,
          policeStationLat: geoInput.policeStationLat,
          policeStationLng: geoInput.policeStationLng,
          distanceKm: geoInput.distanceKm,
          source: geoInput.source,
          verifiedAt: now,
          verificationChecksum: sha256(
            `${id}:${geoInput.applicantLat.toFixed(5)}:${geoInput.applicantLng.toFixed(5)}:${geoInput.policeStationName}:${geoInput.policeStationLat.toFixed(5)}:${geoInput.policeStationLng.toFixed(5)}`
          ),
        }
      : undefined;

    const newApp: PassportApplication = {
      id,
      applicantId: resolvedApplicantId,
      serviceType: validated.serviceType,
      bookletType: validated.bookletType,
      rpoLocation: validated.rpoLocation,
      status: "DRAFT",
      createdAt: now,
      updatedAt: now,
      profile: {
        ...validated.profile,
        givenName,
        surname,
        aadhaarNumberMasked: maskedAadhaar,
      },
      ...(geoVerification ? { geoVerification } : {}),
      documents: [],
      operatorReviews: [],
      flags: {
        hasNameMismatch: false,
        hasDobMismatch: false,
        hasAddressMismatch: false,
        requiresManualVerification: false,
      },
    };

    let saved = db.createApplication(newApp);

    if (geoVerification) {
      db.appendAuditLog({
        applicationId: saved.id,
        actorRole: "APPLICANT",
        actorId: saved.applicantId,
        actorName: saved.profile.fullName,
        action: "LOCATION_GEO_VERIFIED",
        details: {
          applicantCoords: [geoVerification.applicantLat, geoVerification.applicantLng],
          policeStation: geoVerification.policeStationName,
          distanceKm: geoVerification.distanceKm,
          checksum: geoVerification.verificationChecksum.slice(0, 16),
        },
        ipAddress: "127.0.0.1",
      });
    }

    if (validated.submitToDocumentsPending) {
      saved = db.transitionStatus(
        saved.id,
        "DOCUMENTS_PENDING",
        "APPLICANT",
        saved.applicantId,
        saved.profile.fullName,
        "Demographics verified; proceeding to document checklist"
      );
      db.createNotification({
        applicationId: saved.id,
        channel: "IN_APP",
        recipient: saved.profile.email,
        title: "Application Created — Link DigiLocker",
        message: `Your passport application ${saved.id} is ready. Connect DigiLocker to auto-verify your Aadhaar & Date of Birth proofs.`,
      });
    }

    return NextResponse.json({ success: true, data: saved }, { status: 201 });
  }
);
