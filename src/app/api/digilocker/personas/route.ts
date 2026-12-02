import { NextResponse } from "next/server";
import { digiLockerAdapter } from "@/lib/digilocker/mock-adapter";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/digilocker/personas" },
  async () => {
    const personas = digiLockerAdapter.getAvailableMockPersonas();
    return NextResponse.json({
      success: true,
      adapter: digiLockerAdapter.getAdapterName(),
      isMock: digiLockerAdapter.isMock(),
      data: personas,
    });
  }
);
