import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { ManualDocumentSchema } from "@/lib/validations";
import { sha256 } from "@/lib/utils/crypto";
import { ApplicationDocument } from "@/types";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await request.json();
    const validated = ManualDocumentSchema.parse(body);

    const app = db.getApplication(id);
    if (!app) {
      return NextResponse.json({ success: false, error: `Application ${id} not found.` }, { status: 404 });
    }

    const cleanNum = validated.documentNumber.trim();
    const maskedNum =
      cleanNum.length > 4
        ? `${"X".repeat(Math.max(4, cleanNum.length - 4))}${cleanNum.slice(-4)}`
        : "XXXX";

    const doc: ApplicationDocument = {
      id: `doc-manual-${app.id}-${Date.now().toString().slice(-5)}`,
      applicationId: app.id,
      documentType: validated.documentType,
      title: validated.title,
      source: "MANUAL_UPLOAD",
      issuer: validated.issuer,
      issueDate: validated.issueDate || new Date().toISOString().split("T")[0],
      documentNumberMasked: maskedNum,
      verificationStatus: "PENDING",
      verificationNotes: validated.notes || "Supplementary manual document uploaded by applicant; pending operator check.",
      checksumSha256: sha256(`${app.id}:${validated.documentType}:${cleanNum}:${Date.now()}`),
      metadata: {
        nameInDoc: app.profile.fullName,
        dobInDoc: app.profile.dateOfBirth,
        isDigitallySigned: false,
      },
    };

    const updated = db.addManualDocument(app.id, doc, app.profile.fullName);

    return NextResponse.json(
      {
        success: true,
        message: "Supplementary document attached and SHA-256 checksum recorded.",
        data: { document: doc, application: updated },
      },
      { status: 201 }
    );
  } catch (err: any) {
    const errorMsg = Array.isArray(err?.errors)
      ? err.errors.map((e: any) => `${e.path?.join(".")}: ${e.message}`).join("; ")
      : err.message || "Failed to attach document";
    return NextResponse.json({ success: false, error: errorMsg }, { status: 400 });
  }
}
