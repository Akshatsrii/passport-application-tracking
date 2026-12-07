import { NextResponse } from "next/server";
import { buildClearSessionCookie } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler(
  { routeName: "POST /api/auth/logout", isMutation: true },
  async () => {
    const res = NextResponse.json({ success: true, message: "Signed out" });
    res.headers.set("Set-Cookie", buildClearSessionCookie());
    return res;
  }
);
