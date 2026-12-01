import { NextResponse } from "next/server";
import { constantTimeEqual } from "@/lib/auth";
import { sweepProposalTimers } from "@/lib/agent/proposals";
import { runTertiusMatching, sweepAvailabilityNudges } from "@/lib/agent/runner";
import { getEnv, hasLlmCredentials } from "@/lib/env";

export const maxDuration = 300;

export async function GET(req: Request) {
  const { cronSecret, appUrl } = getEnv();
  const auth = req.headers.get("authorization") ?? "";

  if (!cronSecret) {
    if (!appUrl.startsWith("http://localhost")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  } else if (!constantTimeEqual(auth, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [proposalSweep, availabilityNudges] = await Promise.all([
    sweepProposalTimers(),
    sweepAvailabilityNudges(),
  ]);

  let matching = null;
  if (hasLlmCredentials()) {
    matching = await runTertiusMatching({ trigger: "daily_cron", bypassDebounce: true });
  }

  return NextResponse.json({
    ok: true,
    sweep: { ...proposalSweep, availabilityNudges },
    matching,
  });
}
