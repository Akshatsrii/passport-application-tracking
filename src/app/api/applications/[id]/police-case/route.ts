import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { UpdatePoliceCaseSchema } from "@/lib/validations";
import { extractActorContext, assertRole } from "@/lib/api/auth";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/police-case",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request, { params }) => {
    const actorCtx = extractActorContext(request, "OPERATOR");
    assertRole(actorCtx, ["OPERATOR", "SYSTEM"]);

    const body = await request.json();
    const validated = UpdatePoliceCaseSchema.parse(body);

    const updated = db.updatePoliceCaseStatus(params.id, validated, {
      actorRole: actorCtx.role,
      actorId: actorCtx.actorId,
      actorName: actorCtx.actorName,
    });

    return NextResponse.json({
      success: true,
      message: `Police case ${updated.policeVerification?.caseId} updated to ${validated.status}.`,
      data: {
        policeVerification: updated.policeVerification,
        application: updated,
      },
    });
  }
);
