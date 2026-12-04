import { NextResponse } from "next/server";
import { db } from "@/lib/db/store";
import { runAiVerificationAgent } from "@/lib/ai/verification-agent";
import { withApiHandler } from "@/lib/api/handler";
import { NotFoundError } from "@/lib/api/errors";

export const POST = withApiHandler<{ params: { id: string } }>(
  {
    routeName: "POST /api/applications/[id]/ai-verify",
    isMutation: true,
  },
  async (_request, { params }) => {
    const app = db.getApplication(params.id);
    if (!app) {
      throw new NotFoundError(`Application ${params.id} not found.`);
    }

    const report = runAiVerificationAgent(app);
    const updatedApp = db.saveAiVerification(app.id, report);

    return NextResponse.json({
      success: true,
      message: `AI Verification Agent completed (${report.overallVerdict}).`,
      data: {
        report,
        application: updatedApp,
      },
    });
  }
);
