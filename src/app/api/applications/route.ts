import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { CreateApplicationSchema } from "@/lib/validations";
import { maskAadhaar } from "@/lib/utils/crypto";
import { PassportApplication } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const applicantId = searchParams.get("applicantId");
    const q = searchParams.get("q")?.toLowerCase().trim();

    let apps = db.getApplications();

    if (status && status !== "ALL") {
      if (status === "FLAGGED") {
        apps = apps.filter((a) => a.flags.hasNameMismatch || a.flags.hasDobMismatch || a.flags.requiresManualVerification);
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
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const validated = CreateApplicationSchema.parse(body);

    const now = new Date().toISOString();
    const appNumber = Math.floor(10000 + Math.random() * 90000);
    const id = `APP-2026-${appNumber}`;

    const nameParts = validated.profile.fullName.trim().split(/\s+/);
    const givenName = validated.profile.givenName || nameParts[0] || "";
    const surname = validated.profile.surname || nameParts.slice(1).join(" ") || "";

    // Always mask Aadhaar before storing so raw 12-digit numbers are never persisted
    const rawAadhaar = validated.profile.aadhaarNumberMasked;
    const maskedAadhaar = rawAadhaar.startsWith("XXXX-XXXX-")
      ? rawAadhaar
      : maskAadhaar(rawAadhaar);

    const newApp: PassportApplication = {
      id,
      applicantId: validated.applicantId,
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
  } catch (err: any) {
    const errorMsg = Array.isArray(err?.errors)
      ? err.errors.map((e: any) => `${e.path?.join(".")}: ${e.message}`).join("; ")
      : err.message || "Validation failed";
    return NextResponse.json({ success: false, error: errorMsg }, { status: 400 });
  }
}
