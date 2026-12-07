import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { LoginUserSchema } from "@/lib/validations";
import { buildSessionCookie, createSessionToken } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler(
  { routeName: "POST /api/auth/login", isMutation: true },
  async (request) => {
    const body = await request.json();
    const validated = LoginUserSchema.parse(body);

    const user = db.authenticateUser(validated.email, validated.password);
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          code: "INVALID_CREDENTIALS",
          error: "Invalid email or password. Please check your credentials.",
        },
        { status: 401 }
      );
    }

    db.appendAuditLog({
      actorRole: user.role,
      actorId: user.id,
      actorName: user.fullName,
      action: "USER_SIGNED_IN",
      details: { email: user.email, role: user.role },
      ipAddress: "127.0.0.1",
    });

    const token = createSessionToken(user);
    const res = NextResponse.json({ success: true, user }, { status: 200 });
    res.headers.set("Set-Cookie", buildSessionCookie(token));
    return res;
  }
);
