import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { OperatorReviewSchema } from "@/lib/validations";
import { withApiHandler } from "@/lib/api/handler";
import { extractActorContext, assertRole } from "@/lib/api/auth";

export const POST = withApiHandler(
  {
    routeName: "POST /api/operator/review",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request) => {
    const body = await request.json();
    const validated = OperatorReviewSchema.parse(body);

    if (request.headers.get("x-actor-role")) {
      const actorCtx = extractActorContext(request, "OPERATOR");
      assertRole(actorCtx, ["OPERATOR"]);
    }

    const updated = db.submitOperatorReview({
      applicationId: validated.applicationId,
      operatorId: validated.operatorId,
      operatorName: validated.operatorName,
      decision: validated.decision,
      remarks: validated.remarks,
      checkedDocumentIds: validated.checkedDocumentIds,
    });

    return NextResponse.json({
      success: true,
      message: `Operator decision '${validated.decision}' applied atomically.`,
      data: updated,
    });
  }
);
