import { NextResponse } from "next/server";
import { sweepProposalTimers } from "@/lib/agent/proposals";
import { sweepDefaultCafes } from "@/lib/agent/cafes";
import { runTertiusMatching, sweepAvailabilityNudges } from "@/lib/agent/runner";
import { getEnv, hasLlmCredentials } from "@/lib/env";

export async function GET(req: Request) {
  const { cronSecret } = getEnv();
  const auth = req.headers.get("authorization") ?? "";
  if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [proposalSweep, defaultedCafes, availabilityNudges] = await Promise.all([
    sweepProposalTimers(),
    sweepDefaultCafes(),
    sweepAvailabilityNudges(),
  ]);

  let matching = null;
  if (hasLlmCredentials()) {
    matching = await runTertiusMatching({ trigger: "daily_cron", bypassDebounce: true });
  }

  return NextResponse.json({
    ok: true,
    sweep: { ...proposalSweep, defaultedCafes, availabilityNudges },
    matching,
  });
}
