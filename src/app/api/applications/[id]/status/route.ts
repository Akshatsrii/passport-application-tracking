import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { StatusTransitionSchema } from "@/lib/validations";
import { withApiHandler } from "@/lib/api/handler";
import { extractActorContext, assertRole } from "@/lib/api/auth";

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/status",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request, { params }) => {
    const { id } = params;
    const body = await request.json();
    const validated = StatusTransitionSchema.parse(body);

    // Enforce header-level RBAC when explicitly provided by caller
    if (request.headers.get("x-actor-role")) {
      const actorCtx = extractActorContext(request, validated.actorRole);
      assertRole(actorCtx, [validated.actorRole]);
    }

    const updated = db.transitionStatus(
      id,
      validated.toStatus,
      validated.actorRole,
      validated.actorId,
      validated.actorName,
      validated.notes,
      validated.additionalData
    );

    return NextResponse.json({ success: true, data: updated });
  }
);
