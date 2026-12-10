import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { BookAppointmentSchema } from "@/lib/validations";
import { getAvailablePskSlots } from "@/lib/domain/fee-calculator";
import { withApiHandler } from "@/lib/api/handler";
import { assertApplicationAccess } from "@/lib/api/auth";
import { NotFoundError } from "@/lib/api/errors";

export const GET = withApiHandler<{ params: { id: string } }>(
  { routeName: "GET /api/applications/[id]/appointment" },
  async (request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }
    assertApplicationAccess(request, app);

    const centers = getAvailablePskSlots(app.rpoLocation);
    return NextResponse.json({
      success: true,
      data: {
        currentAppointment: app.appointment || null,
        availableCenters: centers,
      },
    });
  }
);

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/appointment",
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
    const validated = BookAppointmentSchema.parse(body);

    const { appointment, application } = db.bookAppointment(
      params.id,
      validated.pskCenter,
      validated.slotDate,
      validated.slotTime
    );

    return NextResponse.json(
      {
        success: true,
        message: `PSK slot ${appointment.tokenNumber} confirmed at ${appointment.pskCenter}.`,
        data: { appointment, application },
      },
      { status: 201 }
    );
  }
);

export const DELETE = withApiHandler<{ params: { id: string } }>(
  { routeName: "DELETE /api/applications/[id]/appointment", isMutation: true },
  async (request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }
    assertApplicationAccess(request, app);

    const updated = db.cancelAppointment(params.id);
    return NextResponse.json({
      success: true,
      message: "PSK appointment cancelled.",
      data: { application: updated },
    });
  }
);
