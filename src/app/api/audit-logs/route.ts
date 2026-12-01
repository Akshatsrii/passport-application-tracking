import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const applicationId = searchParams.get("applicationId") || undefined;

    const logs = db.getAuditLogs(applicationId);
    const integrity = db.verifyAuditChain(logs);

    return NextResponse.json({
      success: true,
      count: logs.length,
      integrity,
      data: [...logs].reverse(), // most recent first without mutating store
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
