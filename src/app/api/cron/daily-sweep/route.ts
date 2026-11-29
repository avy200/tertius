import { NextResponse } from "next/server";
import { sweepProposalTimers } from "@/lib/tertius/proposals";
import { runTertiusMatching } from "@/lib/tertius/runner";
import { getEnv, hasLlmCredentials } from "@/lib/env";

export async function GET(req: Request) {
  const { cronSecret } = getEnv();
  const auth = req.headers.get("authorization") ?? "";
  if (cronSecret && auth !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const sweep = await sweepProposalTimers();
  let matching = null;
  if (hasLlmCredentials()) {
    matching = await runTertiusMatching({ trigger: "daily_cron", bypassDebounce: true });
  }

  return NextResponse.json({ ok: true, sweep, matching });
}
