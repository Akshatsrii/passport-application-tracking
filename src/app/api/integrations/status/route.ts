import { NextResponse } from "next/server";
import { getIntegrationStatus } from "@/lib/integrations/config";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/integrations/status" },
  async () => {
    const status = getIntegrationStatus();
    return NextResponse.json({
      success: true,
      data: status,
    });
  }
);
