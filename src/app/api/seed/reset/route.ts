import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { withApiHandler } from "@/lib/api/handler";
import { idempotencyStore } from "@/lib/api/idempotency";

export const POST = withApiHandler(
  { routeName: "POST /api/seed/reset", isMutation: true },
  async () => {
    db.resetToSeed();
    idempotencyStore.clear();
    return NextResponse.json({
      success: true,
      message:
        "Database successfully reset to initial demo state with verified audit ledger.",
    });
  }
);
