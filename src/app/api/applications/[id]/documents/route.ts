import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { ManualDocumentSchema } from "@/lib/validations";
import { sha256 } from "@/lib/utils/crypto";
import { withApiHandler } from "@/lib/api/handler";
import { assertApplicationAccess } from "@/lib/api/auth";
import { NotFoundError } from "@/lib/api/errors";
import { ApplicationDocument } from "@/types";

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/documents",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request, { params }) => {
    const { id } = params;
    const body = await request.json();
    const validated = ManualDocumentSchema.parse(body);

    const app = db.getApplication(id);
    if (!app) {
      throw new NotFoundError(`Application ${id} not found.`);
    }
    assertApplicationAccess(request, app);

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
      verificationNotes:
        validated.notes ||
        "Supplementary manual document uploaded by applicant; pending operator check.",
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
  }
);
