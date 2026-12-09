import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { FeePaymentSchema } from "@/lib/validations";
import { calculatePassportFee } from "@/lib/domain/fee-calculator";
import { withApiHandler } from "@/lib/api/handler";
import { assertApplicationAccess } from "@/lib/api/auth";
import { NotFoundError } from "@/lib/api/errors";

export const GET = withApiHandler<{ params: { id: string } }>(
  { routeName: "GET /api/applications/[id]/payment" },
  async (request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }
    assertApplicationAccess(request, app);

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
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }
    assertApplicationAccess(request, app);

    const body = await request.json();
    const validated = FeePaymentSchema.parse(body);

    const { payment, application } = db.recordFeePayment(params.id, validated.method, {
      merchantTransactionId: validated.merchantTransactionId,
      providerTransactionId: validated.providerTransactionId,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Fee payment of ₹${payment.totalAmountInr} recorded (${payment.transactionRef}).`,
        data: { payment, application },
      },
      { status: 201 }
    );
  }
);
