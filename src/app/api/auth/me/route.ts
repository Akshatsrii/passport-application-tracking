import { NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/auth/me" },
  async (request) => {
    const user = getSessionFromRequest(request);
    return NextResponse.json({ success: true, user });
  }
);
