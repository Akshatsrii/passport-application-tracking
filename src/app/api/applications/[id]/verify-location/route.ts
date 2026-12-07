import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { GeoVerificationSchema } from "@/lib/validations";
import { extractActorContext } from "@/lib/api/auth";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler<{ params: { id: string } }>(
  { routeName: "POST /api/applications/[id]/verify-location", isMutation: true },
  async (request, { params }) => {
    const { id } = params;
    const body = await request.json();
    const validated = GeoVerificationSchema.parse(body);
    const ctx = extractActorContext(request, "APPLICANT");

    const updated = db.verifyApplicationLocation(id, validated, ctx.actorName);
    return NextResponse.json({
      success: true,
      message: `Location & Police Station (${validated.policeStationName}) verified.`,
      data: updated,
    });
  }
);
