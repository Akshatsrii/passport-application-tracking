import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { digiLockerAdapter } from "@/lib/digilocker/mock-adapter";
import { withApiHandler } from "@/lib/api/handler";

export const GET = withApiHandler(
  { routeName: "GET /api/health" },
  async (_request, _ctx, meta) => {
    const apps = db.getApplications();
    const auditCheck = db.verifyAuditChain();
    const storageBackend = process.env.DATABASE_URL
      ? "postgresql-configured"
      : process.env.VERCEL
      ? "serverless-tmp-json"
      : "local-json-store";

    return NextResponse.json({
      success: true,
      status: auditCheck.isChainIntact ? "HEALTHY" : "DEGRADED",
      timestamp: new Date().toISOString(),
      requestId: meta.requestId,
      uptimeSeconds: Math.floor(process.uptime()),
      services: {
        storage: {
          mode: storageBackend,
          applicationsCount: apps.length,
          status: "UP",
        },
        digilockerAdapter: {
          name: digiLockerAdapter.getAdapterName(),
          isMock: digiLockerAdapter.isMock(),
          status: "UP",
        },
        auditLedger: {
          isChainIntact: auditCheck.isChainIntact,
          recordsVerified: auditCheck.verifiedRecordsCount,
          algorithm: auditCheck.algorithm,
        },
      },
    });
  }
);
