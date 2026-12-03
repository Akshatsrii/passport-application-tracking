import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import {
  calculatePassportFee,
  evaluateApplicationReadiness,
} from "@/lib/domain/fee-calculator";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError } from "@/lib/api/errors";

export const GET = withApiHandler<{ params: { id: string } }>(
  { routeName: "GET /api/applications/[id]/readiness" },
  async (_request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }

    const readiness = evaluateApplicationReadiness(app);
    const feeSchedule = calculatePassportFee(app.serviceType, app.bookletType);

    return NextResponse.json({
      success: true,
      data: {
        applicationId: app.id,
        readiness,
        feeSchedule,
      },
    });
  }
);
