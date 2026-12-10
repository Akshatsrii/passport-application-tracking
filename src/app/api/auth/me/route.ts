import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { UpdateAccountSchema } from "@/lib/validations";
import {
  buildSessionCookie,
  createSessionToken,
  getSessionFromRequest,
} from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";
import { UnauthorizedRoleError } from "@/lib/api/errors";

export const GET = withApiHandler(
  { routeName: "GET /api/auth/me" },
  async (request) => {
    const user = getSessionFromRequest(request);
    return NextResponse.json({ success: true, user });
  }
);

export const PATCH = withApiHandler(
  { routeName: "PATCH /api/auth/me", isMutation: true },
  async (request) => {
    const session = getSessionFromRequest(request);
    if (!session) {
      throw new UnauthorizedRoleError("Sign in required to update account settings.");
    }

    const body = await request.json();
    const validated = UpdateAccountSchema.parse(body);

    const updated = db.updateUserAccount(session.id, validated);
    const token = createSessionToken(updated);

    const res = NextResponse.json({
      success: true,
      message: "Account profile updated.",
      user: updated,
    });
    res.headers.set("Set-Cookie", buildSessionCookie(token));
    return res;
  }
);
