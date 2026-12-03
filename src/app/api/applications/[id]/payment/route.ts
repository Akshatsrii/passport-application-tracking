import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { FeePaymentSchema } from "@/lib/validations";
import { calculatePassportFee } from "@/lib/domain/fee-calculator";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError } from "@/lib/api/errors";

export const GET = withApiHandler<{ params: { id: string } }>(
  { routeName: "GET /api/applications/[id]/payment" },
  async (_request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }

    const schedule = calculatePassportFee(app.serviceType, app.bookletType);
    return NextResponse.json({
      success: true,
      data: {
        schedule,
        payment: app.feePayment || null,
      },
    });
  }
);

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/payment",
    isMutation: true,
    supportIdempotency: true,
  },
  async (request, { params }) => {
    const body = await request.json();
    const validated = FeePaymentSchema.parse(body);

    const { payment, application } = db.recordFeePayment(
      params.id,
      validated.method
    );

    return NextResponse.json(
      {
        success: true,
        message: `Simulated fee payment of ₹${payment.totalAmountInr} recorded.`,
        data: { payment, application },
      },
      { status: 201 }
    );
  }
);
