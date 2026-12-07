import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { RegisterUserSchema } from "@/lib/validations";
import { buildSessionCookie, createSessionToken } from "@/lib/auth/session";
import { withApiHandler } from "@/lib/api/handler";

export const POST = withApiHandler(
  { routeName: "POST /api/auth/register", isMutation: true },
  async (request) => {
    const body = await request.json();
    const validated = RegisterUserSchema.parse(body);

    const user = db.registerUser(validated);
    const token = createSessionToken(user);

    const res = NextResponse.json({ success: true, user }, { status: 201 });
    res.headers.set("Set-Cookie", buildSessionCookie(token));
    return res;
  }
);
